import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { supabaseAdmin } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

const client = new Anthropic();

// POST /api/extract-text — Extract text from uploaded PDF, DOCX, or TXT files
// PDFs use Claude native PDF support for text extraction.
// Also stores the file in Supabase Storage (documents bucket)
export async function POST(request: NextRequest) {
  const authCheck = await requireSession();
  if (authCheck instanceof Response) return authCheck;

  const formData = await request.formData();
  const file = formData.get('file') as File | null;

  if (!file) {
    return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
  }

  const name = file.name.toLowerCase();
  const arrayBuffer = await file.arrayBuffer();

  try {
    let text = '';

    if (name.endsWith('.pdf')) {
      // Use Claude native PDF support for text extraction
      const pdfBase64 = Buffer.from(arrayBuffer).toString('base64');
      const message = await client.messages.create({
        model: 'claude-sonnet-4-5',
        max_tokens: 8192,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'document',
                source: {
                  type: 'base64',
                  media_type: 'application/pdf',
                  data: pdfBase64,
                },
              },
              {
                type: 'text',
                text: 'Extract all text content from this PDF document. Return only the raw text, preserving structure like headings, lists, and paragraphs. Do not add commentary or formatting — just the document text.',
              },
            ],
          },
        ],
        system: [
          {
            type: 'text',
            text: 'You are a document text extractor. Return only the raw text content of the document, preserving its structure. No commentary, no markdown fences, no explanations.',
            cache_control: { type: 'ephemeral' },
          },
        ],
      });
      const textBlock = message.content.find((c) => c.type === 'text');
      text = textBlock && textBlock.type === 'text' ? textBlock.text : '';
    } else if (name.endsWith('.docx')) {
      const mammoth = await import('mammoth');
      const buffer = Buffer.from(arrayBuffer);
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else if (name.endsWith('.doc')) {
      return NextResponse.json({ error: 'Legacy .doc files are not supported. Please convert to .docx or .pdf first.' }, { status: 400 });
    } else {
      // .txt, .md, or any other text file
      text = Buffer.from(arrayBuffer).toString('utf-8');
    }

    if (!text.trim()) {
      return NextResponse.json({ error: 'No text content found in file' }, { status: 400 });
    }

    // Store file in Supabase Storage
    let document_url: string | null = null;
    try {
      const admin = supabaseAdmin();
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `uploads/${timestamp}_${safeName}`;
      const buffer = Buffer.from(arrayBuffer);

      const { error: uploadError } = await admin.storage
        .from('documents')
        .upload(path, buffer, {
          contentType: file.type || 'application/octet-stream',
          upsert: false,
        });

      if (!uploadError) {
        document_url = path;
      } else {
        console.error('Storage upload error:', uploadError.message);
      }
    } catch (storageErr) {
      // Don't fail the whole request if storage fails
      console.error('Storage error (non-fatal):', storageErr);
    }

    return NextResponse.json({
      text: text.trim(),
      filename: file.name,
      document_url,
    });
  } catch (err) {
    console.error('extract-text error:', err);
    const msg = err instanceof Error ? err.message : 'Failed to parse file';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
