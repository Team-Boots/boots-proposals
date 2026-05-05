'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, ScanSearch } from 'lucide-react';
import { Dropzone } from '@/components/upload/Dropzone';
import { FileList, type StagedFile } from '@/components/upload/FileList';
import {
  SampleFilesModal,
  type SampleBundle,
} from '@/components/upload/SampleFilesModal';
import { StepIndicator } from '@/components/upload/StepIndicator';
import {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  type PersistResponse,
  type PresignResponse,
} from '@/lib/upload-docs/types';

type Step = 1 | 2 | 3 | 4;

interface StagedItem extends StagedFile {
  file: File;
}

function extOf(filename: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(filename);
  return m ? m[1].toLowerCase() : '';
}

function kindBadge(filename: string): string {
  const e = extOf(filename) || 'FILE';
  return e.toUpperCase().slice(0, 4);
}

function validateFile(
  file: File,
): { ok: true } | { ok: false; message: string } {
  if (file.size <= 0) {
    return { ok: false, message: 'Empty file' };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { ok: false, message: `Too large — max ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB` };
  }
  const ext = extOf(file.name);
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      ok: false,
      message: `Unsupported type — accepted: ${ALLOWED_EXTENSIONS.join(', ')}`,
    };
  }
  // Browsers don't always set MIME for .md/.vtt/.rtf — fall back to extension
  // when the reported mime is empty. Reject only if the reported mime is set
  // AND not in the allowlist.
  if (file.type && !(ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, message: 'Unsupported file type' };
  }
  return { ok: true };
}

function inferMimeType(file: File): string {
  if (file.type && (ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
    return file.type;
  }
  const ext = extOf(file.name);
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'txt':
      return 'text/plain';
    case 'md':
      return 'text/markdown';
    case 'rtf':
      return 'application/rtf';
    case 'vtt':
      return 'text/vtt';
    case 'html':
      return 'text/html';
    default:
      return 'application/octet-stream';
  }
}

export function UploadClient() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [items, setItems] = useState<StagedItem[]>([]);
  const [showSamples, setShowSamples] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const sessionIdRef = useRef<string>(crypto.randomUUID());

  function addFiles(rawFiles: File[]) {
    setExtractError(null);
    const next: StagedItem[] = rawFiles.map((file) => {
      const v = validateFile(file);
      const id = crypto.randomUUID();
      return v.ok
        ? {
            id,
            name: file.name,
            size: file.size,
            kind: kindBadge(file.name),
            status: 'staged' as const,
            file,
          }
        : {
            id,
            name: file.name,
            size: file.size,
            kind: kindBadge(file.name),
            status: 'error' as const,
            errorMessage: v.message,
            file,
          };
    });
    setItems((prev) => [...prev, ...next]);
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  async function pickSample(bundle: SampleBundle) {
    setShowSamples(false);
    setExtractError(null);
    try {
      const fetched = await Promise.all(
        bundle.files.map(async (sf) => {
          const res = await fetch(sf.url);
          if (!res.ok) throw new Error(`Failed to load sample ${sf.name}`);
          const blob = await res.blob();
          return new File([blob], sf.name, { type: sf.mimeType });
        }),
      );
      addFiles(fetched);
    } catch (err) {
      console.error('[UploadClient] sample bundle fetch failed:', err);
      setExtractError('Could not load sample files. Try again or drop your own files.');
    }
  }

  const uploadable = items.filter((it) => it.status === 'staged' || it.status === 'uploaded');
  const canExtract = uploadable.length > 0 && !extracting;

  const uploadOne = useCallback(async (item: StagedItem): Promise<void> => {
    const mimeType = inferMimeType(item.file);
    const presignRes = await fetch('/api/proposals/uploads/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uploadSessionId: sessionIdRef.current,
        filename: item.file.name,
        mimeType,
        byteSize: item.file.size,
      }),
    });
    if (!presignRes.ok) {
      const j = (await presignRes.json().catch(() => null)) as { error?: string } | null;
      throw new Error(j?.error || 'Failed to presign upload');
    }
    const { signedUrl, storageKey } = (await presignRes.json()) as PresignResponse;

    const putRes = await fetch(signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': mimeType },
      body: item.file,
    });
    if (!putRes.ok) {
      throw new Error(`Storage upload failed (${putRes.status})`);
    }

    const persistRes = await fetch('/api/proposals/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uploadSessionId: sessionIdRef.current,
        storageKey,
        filename: item.file.name,
        mimeType,
        byteSize: item.file.size,
      }),
    });
    if (!persistRes.ok) {
      const j = (await persistRes.json().catch(() => null)) as { error?: string } | null;
      throw new Error(j?.error || 'Failed to record upload');
    }
    await persistRes.json() as PersistResponse;
  }, []);

  async function startExtract() {
    if (!canExtract) return;
    setExtracting(true);
    setExtractError(null);
    setItems((prev) =>
      prev.map((it) => (it.status === 'staged' ? { ...it, status: 'uploading' } : it)),
    );

    const toUpload = items.filter((it) => it.status === 'staged');
    let firstError: string | null = null;
    await Promise.all(
      toUpload.map(async (it) => {
        try {
          await uploadOne(it);
          setItems((prev) =>
            prev.map((p) => (p.id === it.id ? { ...p, status: 'uploaded' } : p)),
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Upload failed';
          if (!firstError) firstError = message;
          setItems((prev) =>
            prev.map((p) =>
              p.id === it.id ? { ...p, status: 'error', errorMessage: message } : p,
            ),
          );
        }
      }),
    );

    setExtracting(false);
    if (firstError) {
      setExtractError(firstError);
      return;
    }
    setStep(2);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => router.push('/proposals/new')}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--gray-500)] transition-colors hover:text-[var(--navy)]"
      >
        <ArrowLeft size={14} aria-hidden="true" /> Back to selector
      </button>

      <div className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--gray-400)]">
        Upload Docs
      </div>

      <StepIndicator step={step} />

      <div className="rounded-2xl border border-[var(--gray-200)] bg-white p-9 shadow-sm">
        {step === 1 && (
          <Step1
            items={items}
            extracting={extracting}
            extractError={extractError}
            canExtract={canExtract}
            onAdd={addFiles}
            onRemove={removeItem}
            onExtract={startExtract}
            onOpenSamples={() => setShowSamples(true)}
          />
        )}
        {step === 2 && <Step2Mocked onAdvance={() => setStep(3)} fileCount={uploadable.length} />}
        {step === 3 && (
          <Step3Mocked
            onApprove={() => setStep(4)}
            onBack={() => setStep(1)}
          />
        )}
        {step === 4 && <Step4Mocked onRestart={() => setStep(1)} />}
      </div>

      <SampleFilesModal
        open={showSamples}
        onClose={() => setShowSamples(false)}
        onPick={pickSample}
      />
    </>
  );
}

interface Step1Props {
  items: StagedItem[];
  extracting: boolean;
  extractError: string | null;
  canExtract: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onExtract: () => void;
  onOpenSamples: () => void;
}

function Step1({
  items,
  extracting,
  extractError,
  canExtract,
  onAdd,
  onRemove,
  onExtract,
  onOpenSamples,
}: Step1Props) {
  return (
    <div className="animate-fade-in-up">
      <div className="mb-5">
        <h1 className="mb-2 text-[26px] font-extrabold leading-tight tracking-tight text-[var(--navy)]">
          Upload client materials
        </h1>
        <p className="max-w-[540px] text-sm leading-relaxed text-[var(--gray-500)]">
          I&apos;ll extract the key details — client name, goals, pain points, deliverables, and
          anything missing.
        </p>
      </div>

      <Dropzone onFiles={onAdd} disabled={extracting} />
      <FileList files={items} onRemove={onRemove} />

      {extractError && (
        <div
          role="alert"
          className="mt-4 rounded-[10px] border border-[rgba(255,107,107,0.3)] bg-[rgba(255,107,107,0.06)] px-4 py-3 text-[13px] text-[var(--coral)]"
        >
          {extractError}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3.5">
        <button
          type="button"
          onClick={onExtract}
          aria-disabled={!canExtract}
          disabled={!canExtract}
          data-testid="upload-extract-cta"
          className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--gold)] px-5 py-2.5 text-sm font-bold text-[var(--navy)] shadow-sm transition-all hover:bg-[var(--gold-dark)] disabled:cursor-not-allowed disabled:bg-[rgba(247,184,68,0.4)] disabled:text-[rgba(21,33,52,0.5)] disabled:shadow-none"
        >
          <ScanSearch size={16} aria-hidden="true" />
          {extracting ? 'Uploading…' : 'Extract with Boots'}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onOpenSamples}
          className="border-0 bg-transparent text-[13px] font-medium text-[var(--gray-500)] transition-colors hover:text-[var(--navy)]"
        >
          Use sample files for demo ↑
        </button>
      </div>
    </div>
  );
}

// Step 2 placeholder — PR 2 will replace with real worker-driven narration.
const STEP2_MOCK_DURATION_MS = 4000;

function Step2Mocked({
  onAdvance,
  fileCount,
}: {
  onAdvance: () => void;
  fileCount: number;
}) {
  useEffect(() => {
    const t = setTimeout(onAdvance, STEP2_MOCK_DURATION_MS);
    return () => clearTimeout(t);
  }, [onAdvance]);

  return (
    <div className="animate-fade-in-up rounded-2xl bg-[var(--navy)] p-7 text-white">
      <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--gold)]">
        <span className="h-1.5 w-1.5 animate-pulse-gold rounded-full bg-[var(--gold)]" />
        Extracting
      </div>
      <h2 className="mb-1 mt-2 text-lg font-bold tracking-tight">
        Boots is reading your files
      </h2>
      <p className="mb-4 font-mono text-xs text-white/55">
        {fileCount} file{fileCount === 1 ? '' : 's'} uploaded · placeholder narration · PR 2 wires
        real progress events
      </p>
      <p className="text-sm leading-relaxed text-white/85">
        This step is a 4-second placeholder in PR 1. PR 2 will replace it with live agent
        narration driven by the proposal worker&apos;s extract_deal_brief job.
      </p>
    </div>
  );
}

function Step3Mocked({
  onApprove,
  onBack,
}: {
  onApprove: () => void;
  onBack: () => void;
}) {
  return (
    <div className="animate-fade-in-up">
      <div className="mb-5">
        <h2 className="mb-2 text-[22px] font-extrabold tracking-tight text-[var(--navy)]">
          Review the Deal Brief
        </h2>
        <p className="text-sm text-[var(--gray-500)]">
          Step 3 placeholder — PR 2 renders the real Deal Brief grid with FOUND / INFERRED /
          MISSING badges per field. Approving here advances to the mocked draft step.
        </p>
      </div>
      <div className="rounded-xl border border-dashed border-[var(--gray-300)] bg-[var(--gray-50)] p-6 text-sm text-[var(--gray-600)]">
        <strong className="text-[var(--navy)]">Mocked Deal Brief</strong>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Client: Acme Dental (FOUND)</li>
          <li>Pain points: 3 detected</li>
          <li>Timeline: missing</li>
          <li>Pricing model: missing</li>
        </ul>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3.5">
        <button
          type="button"
          onClick={onApprove}
          className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--gold)] px-5 py-2.5 text-sm font-bold text-[var(--navy)] shadow-sm transition-all hover:bg-[var(--gold-dark)]"
        >
          Approve &amp; draft proposal
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onBack}
          className="rounded-[10px] border border-[var(--gray-200)] bg-white px-5 py-2.5 text-sm font-bold text-[var(--navy)] transition-colors hover:border-[var(--gold)] hover:text-[var(--gold-dark)]"
        >
          ← Re-upload files
        </button>
      </div>
    </div>
  );
}

function Step4Mocked({ onRestart }: { onRestart: () => void }) {
  return (
    <div className="animate-fade-in-up">
      <h2 className="mb-2 text-[22px] font-extrabold tracking-tight text-[var(--navy)]">
        Draft state — coming next
      </h2>
      <p className="text-sm text-[var(--gray-500)]">
        Step 4 is a placeholder in PR 1. PR 3 will create a real proposals row, enqueue
        generate_proposal, and navigate to /proposals/[id] when the draft is ready.
      </p>
      <div className="mt-6">
        <button
          type="button"
          onClick={onRestart}
          className="rounded-[10px] border border-[var(--gray-200)] bg-white px-5 py-2.5 text-sm font-bold text-[var(--navy)] transition-colors hover:border-[var(--gold)] hover:text-[var(--gold-dark)]"
        >
          ← Start a new upload
        </button>
      </div>
    </div>
  );
}
