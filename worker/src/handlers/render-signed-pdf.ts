import PDFDocument from 'pdfkit';
import { getSupabase } from '../db';
import { isJobCancelled } from '../kill-switch';
import { logger } from '../logger';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';

const SIGNATURES_BUCKET = 'client-assets';
const SIGNED_PDFS_BUCKET = 'signed-pdfs';

// Minimum data the PDF needs from the proposal row. Kept narrow so a
// schema change to unrelated columns doesn't accidentally break renders.
type ProposalForRender = {
  id: string;
  org_id: string;
  project_name: string;
  prepared_for: string;
  client_name: string | null;
  client_id: string | null;
  signature_path: string | null;
  signed_at: string | null;
  total_amount_cents: number | null;
  deposit_amount_cents: number | null;
  deposit_paid_at: string | null;
};

type OrgForRender = {
  id: string;
  name: string;
  branding: unknown;
};

type ClientForRender = {
  id: string;
  name: string;
  company: string | null;
};

function formatCents(cents: number | null): string {
  if (cents == null) return '—';
  const dollars = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(dollars);
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function readBrandingCompanyName(branding: unknown): string | null {
  if (branding && typeof branding === 'object' && 'companyName' in branding) {
    const v = (branding as Record<string, unknown>).companyName;
    return typeof v === 'string' && v.trim().length > 0 ? v : null;
  }
  return null;
}

function renderPdfToBuffer(args: {
  proposal: ProposalForRender;
  org: OrgForRender;
  client: ClientForRender | null;
  signerName: string;
  signatureImage: Buffer | null;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 60 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const sellerName = readBrandingCompanyName(args.org.branding) ?? args.org.name;
    const buyerCompany =
      args.client?.company ?? args.proposal.client_name ?? args.proposal.prepared_for;

    doc.fillColor('#0F172A').fontSize(22).font('Helvetica-Bold').text('Signed Proposal');
    doc.moveDown(0.3);
    doc.fontSize(14).fillColor('#475569').font('Helvetica').text(args.proposal.project_name);
    doc.moveDown(1);

    doc.strokeColor('#E2E8F0').lineWidth(1).moveTo(60, doc.y).lineTo(552, doc.y).stroke();
    doc.moveDown(0.8);

    doc.fontSize(10).fillColor('#64748B').font('Helvetica').text('PREPARED BY');
    doc.fontSize(12).fillColor('#0F172A').font('Helvetica-Bold').text(sellerName);
    doc.moveDown(0.6);

    doc.fontSize(10).fillColor('#64748B').font('Helvetica').text('PREPARED FOR');
    doc.fontSize(12).fillColor('#0F172A').font('Helvetica-Bold').text(buyerCompany);
    doc.moveDown(1.2);

    doc.fontSize(11).fillColor('#0F172A').font('Helvetica-Bold').text('Investment summary');
    doc.moveDown(0.4);
    doc.fontSize(11).font('Helvetica').fillColor('#0F172A');
    doc.text(`Total: ${formatCents(args.proposal.total_amount_cents)}`);
    doc.text(`Deposit due at signature: ${formatCents(args.proposal.deposit_amount_cents)}`);
    if (args.proposal.deposit_paid_at) {
      doc
        .fillColor('#0F766E')
        .text(`Deposit paid: ${formatDate(args.proposal.deposit_paid_at)}`);
      doc.fillColor('#0F172A');
    }
    doc.moveDown(1.2);

    doc.strokeColor('#E2E8F0').lineWidth(1).moveTo(60, doc.y).lineTo(552, doc.y).stroke();
    doc.moveDown(0.8);

    doc.fontSize(11).fillColor('#0F172A').font('Helvetica-Bold').text('Signature');
    doc.moveDown(0.5);

    doc.fontSize(11).font('Helvetica').fillColor('#0F172A');
    doc.text(`Signed by: ${args.signerName}`);
    doc.text(`Date: ${formatDate(args.proposal.signed_at)}`);
    doc.moveDown(0.6);

    if (args.signatureImage) {
      // PDFKit's doc.image() does NOT advance doc.y the way doc.text() does,
      // and `fit:` cursor side-effects are unreliable. Pin the image with
      // explicit (x, y), reserve a fixed box, then jump the cursor past it.
      const SIG_BOX_WIDTH = 220;
      const SIG_BOX_HEIGHT = 90;
      const PAGE_LEFT_MARGIN = 60;
      const SIG_BOTTOM_PADDING = 24;
      const sigTopY = doc.y;
      try {
        doc.image(args.signatureImage, PAGE_LEFT_MARGIN, sigTopY, {
          fit: [SIG_BOX_WIDTH, SIG_BOX_HEIGHT],
        });
      } catch (err) {
        // Bad PNG buffer is non-fatal; we still emit a textual signature record.
        logger.warn('Could not embed signature image', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
      doc.y = sigTopY + SIG_BOX_HEIGHT + SIG_BOTTOM_PADDING;
    } else {
      doc.moveDown(1.5);
    }
    doc
      .fontSize(9)
      .fillColor('#94A3B8')
      .font('Helvetica')
      .text(
        `This document is the binding record of the signed agreement between ${sellerName} and ${buyerCompany}. Generated automatically at signature time.`,
        { align: 'left' },
      );

    doc.end();
  });
}

export async function handleRenderSignedPdf(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);

  const proposalId = job.payload.proposal_id;
  const signerName = job.payload.signer_name;

  if (typeof proposalId !== 'string' || proposalId.length === 0) {
    throw new Error('Missing proposal_id in job payload');
  }
  if (typeof signerName !== 'string' || signerName.length === 0) {
    throw new Error('Missing signer_name in job payload');
  }

  if (await isJobCancelled(job.id)) {
    throw new Error('Job cancelled before processing');
  }

  const supabase = getSupabase();

  const { data: proposal, error: proposalErr } = await supabase
    .from('proposals')
    .select(
      'id, org_id, project_name, prepared_for, client_name, client_id, signature_path, signed_at, total_amount_cents, deposit_amount_cents, deposit_paid_at',
    )
    .eq('id', proposalId)
    .maybeSingle<ProposalForRender>();

  if (proposalErr || !proposal) {
    throw new Error(`Proposal ${proposalId} not found`);
  }
  if (proposal.org_id !== job.org_id) {
    throw new Error('Proposal org mismatch');
  }
  if (!proposal.signed_at) {
    throw new Error('Proposal is not signed; refusing to render');
  }

  const { data: org, error: orgErr } = await supabase
    .from('organizations')
    .select('id, name, branding')
    .eq('id', proposal.org_id)
    .maybeSingle<OrgForRender>();

  if (orgErr || !org) {
    throw new Error(`Organization ${proposal.org_id} not found`);
  }

  let client: ClientForRender | null = null;
  if (proposal.client_id) {
    const { data: clientRow } = await supabase
      .from('clients')
      .select('id, name, company')
      .eq('id', proposal.client_id)
      .maybeSingle<ClientForRender>();
    client = clientRow ?? null;
  }

  let signatureImage: Buffer | null = null;
  if (proposal.signature_path) {
    const { data: sigBlob, error: sigErr } = await supabase.storage
      .from(SIGNATURES_BUCKET)
      .download(proposal.signature_path);
    if (sigErr || !sigBlob) {
      log.warn('Could not download signature image; rendering without it', {
        path: proposal.signature_path,
        error: sigErr?.message,
      });
    } else {
      signatureImage = Buffer.from(await sigBlob.arrayBuffer());
    }
  }

  log.info('Rendering signed PDF', {
    proposal_id: proposal.id,
    has_signature_image: signatureImage !== null,
  });

  const pdfBuffer = await renderPdfToBuffer({
    proposal,
    org,
    client,
    signerName,
    signatureImage,
  });

  const storageKey = `${proposal.org_id}/${proposal.id}.pdf`;
  const { error: uploadErr } = await supabase.storage
    .from(SIGNED_PDFS_BUCKET)
    .upload(storageKey, pdfBuffer, {
      contentType: 'application/pdf',
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(`Could not upload signed PDF: ${uploadErr.message}`);
  }

  const { error: updateErr } = await supabase
    .from('proposals')
    .update({ signed_pdf_storage_key: storageKey })
    .eq('id', proposal.id);

  if (updateErr) {
    await supabase.storage.from(SIGNED_PDFS_BUCKET).remove([storageKey]);
    throw new Error(`Could not record signed_pdf_storage_key: ${updateErr.message}`);
  }

  log.info('Signed PDF rendered and stored', {
    storage_key: storageKey,
    bytes: pdfBuffer.length,
  });

  return {
    data: {
      storage_key: storageKey,
      bytes: pdfBuffer.length,
    },
  };
}
