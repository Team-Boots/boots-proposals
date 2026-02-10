import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

// POST /api/extract-text — Extract text from uploaded PDF, DOCX, or TXT files
// PDFs use pdf-parse for text extraction (no API call needed).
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
      const { extractText } = await import('unpdf');
      const result = await extractText(new Uint8Array(arrayBuffer));
      text = Array.isArray(result.text) ? result.text.join('\n') : String(result.text);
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
