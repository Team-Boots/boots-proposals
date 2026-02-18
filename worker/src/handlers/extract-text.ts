import { getSupabase } from '../db';
import { logger } from '../logger';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';

export async function handleExtractText(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const storagePath = job.payload.storage_path as string;
  const filename = job.payload.filename as string;

  if (!storagePath) {
    throw new Error('Missing storage_path in job payload');
  }
  if (!filename) {
    throw new Error('Missing filename in job payload');
  }

  log.info('Starting text extraction', { storage_path: storagePath, filename });

  // Download file from Supabase Storage
  const supabase = getSupabase();
  const { data: fileData, error: downloadError } = await supabase.storage
    .from('documents')
    .download(storagePath);

  if (downloadError || !fileData) {
    throw new Error(`Failed to download file from storage: ${downloadError?.message ?? 'no data'}`);
  }

  const arrayBuffer = await fileData.arrayBuffer();
  const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
  if (arrayBuffer.byteLength > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File too large (${(arrayBuffer.byteLength / 1024 / 1024).toFixed(1)} MB). Maximum is 10 MB.`,
    );
  }

  const name = filename.toLowerCase();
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
    throw new Error('Legacy .doc files are not supported. Please convert to .docx or .pdf first.');
  } else {
    // .txt, .md, or any other text file
    text = Buffer.from(arrayBuffer).toString('utf-8');
  }

  if (!text.trim()) {
    throw new Error('No text content found in file');
  }

  log.info('Text extraction complete', { chars: text.length });

  return {
    data: {
      text: text.trim(),
      filename,
      storage_path: storagePath,
    },
  };
}
