import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { Job } from '../../../src/jobs';

// Mock the db module
const mockDownload = vi.fn();
vi.mock('../../../src/db', () => ({
  getSupabase: () => ({
    storage: {
      from: () => ({
        download: mockDownload,
      }),
    },
  }),
}));

// Mock logger
vi.mock('../../../src/logger', () => ({
  logger: {
    forJob: () => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    }),
  },
}));

// Mock unpdf (PDF extraction) — hoisted to top so vitest emits no warning.
vi.mock('unpdf', () => ({
  extractText: vi.fn().mockResolvedValue({ text: ['Page 1 text', 'Page 2 text'] }),
}));

// Mock mammoth (DOCX extraction) — hoisted to top so vitest emits no warning.
vi.mock('mammoth', () => ({
  default: {
    extractRawText: vi.fn().mockResolvedValue({ value: 'Extracted DOCX text' }),
  },
  extractRawText: vi.fn().mockResolvedValue({ value: 'Extracted DOCX text' }),
}));

import { handleExtractText } from '../../../src/handlers/extract-text';

function makeJob(payload: Record<string, unknown>): Job {
  return {
    id: 'job-123',
    org_id: 'org-456',
    created_by: 'user-789',
    job_type: 'extract_text',
    status: 'running',
    payload,
    result: null,
    error: null,
    created_at: new Date().toISOString(),
  };
}

function makeBlob(content: string): Blob {
  return new Blob([content], { type: 'text/plain' });
}

describe('handleExtractText', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('throws when storage_path is missing', async () => {
    const job = makeJob({ filename: 'test.txt' });
    await expect(handleExtractText(job)).rejects.toThrow('Missing storage_path');
  });

  test('throws when filename is missing', async () => {
    const job = makeJob({ storage_path: 'org/test.txt' });
    await expect(handleExtractText(job)).rejects.toThrow('Missing filename');
  });

  test('throws on download error', async () => {
    mockDownload.mockResolvedValue({ data: null, error: { message: 'Not found' } });
    const job = makeJob({ storage_path: 'org/test.txt', filename: 'test.txt' });
    await expect(handleExtractText(job)).rejects.toThrow('Failed to download file from storage');
  });

  test('throws when download returns no data', async () => {
    mockDownload.mockResolvedValue({ data: null, error: null });
    const job = makeJob({ storage_path: 'org/test.txt', filename: 'test.txt' });
    await expect(handleExtractText(job)).rejects.toThrow('Failed to download file from storage');
  });

  test('extracts text from .txt file', async () => {
    mockDownload.mockResolvedValue({ data: makeBlob('Hello world'), error: null });
    const job = makeJob({ storage_path: 'org/test.txt', filename: 'test.txt' });
    const result = await handleExtractText(job);
    expect(result.data).toEqual({
      text: 'Hello world',
      filename: 'test.txt',
      storage_path: 'org/test.txt',
    });
  });

  test('extracts text from .md file', async () => {
    mockDownload.mockResolvedValue({ data: makeBlob('# Heading\n\nContent'), error: null });
    const job = makeJob({ storage_path: 'org/readme.md', filename: 'README.md' });
    const result = await handleExtractText(job);
    expect(result.data.text).toBe('# Heading\n\nContent');
    expect(result.data.filename).toBe('README.md');
  });

  test('throws on empty content', async () => {
    mockDownload.mockResolvedValue({ data: makeBlob('   '), error: null });
    const job = makeJob({ storage_path: 'org/empty.txt', filename: 'empty.txt' });
    await expect(handleExtractText(job)).rejects.toThrow('No text content found in file');
  });

  test('throws on legacy .doc files', async () => {
    mockDownload.mockResolvedValue({ data: makeBlob('content'), error: null });
    const job = makeJob({ storage_path: 'org/old.doc', filename: 'old.doc' });
    await expect(handleExtractText(job)).rejects.toThrow('Legacy .doc files are not supported');
  });

  test('extracts text from .pdf file via unpdf', async () => {
    const pdfContent = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // %PDF header
    const pdfBlob = new Blob([pdfContent], { type: 'application/pdf' });
    mockDownload.mockResolvedValue({ data: pdfBlob, error: null });

    const job = makeJob({ storage_path: 'org/doc.pdf', filename: 'document.pdf' });
    const result = await handleExtractText(job);
    expect(result.data.text).toBe('Page 1 text\nPage 2 text');
    expect(result.data.filename).toBe('document.pdf');
  });

  test('extracts text from .docx file via mammoth', async () => {
    const docxContent = new Uint8Array([0x50, 0x4b]); // PK header
    const docxBlob = new Blob([docxContent], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    mockDownload.mockResolvedValue({ data: docxBlob, error: null });

    const job = makeJob({ storage_path: 'org/doc.docx', filename: 'document.docx' });
    const result = await handleExtractText(job);
    expect(result.data.text).toBe('Extracted DOCX text');
    expect(result.data.filename).toBe('document.docx');
  });

  test('result has correct shape', async () => {
    mockDownload.mockResolvedValue({ data: makeBlob('content here'), error: null });
    const job = makeJob({ storage_path: 'org/file.txt', filename: 'file.txt' });
    const result = await handleExtractText(job);
    expect(result).toHaveProperty('data');
    expect(result.data).toHaveProperty('text');
    expect(result.data).toHaveProperty('filename');
    expect(result.data).toHaveProperty('storage_path');
    expect(Object.keys(result.data)).toHaveLength(3);
  });
});
