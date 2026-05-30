import { describe, test, expect, vi } from 'vitest';

vi.mock('unpdf', () => ({
  extractText: vi.fn().mockResolvedValue({ text: ['PDF page 1', 'PDF page 2'] }),
}));

vi.mock('mammoth', () => ({
  default: { extractRawText: vi.fn().mockResolvedValue({ value: 'DOCX content' }) },
  extractRawText: vi.fn().mockResolvedValue({ value: 'DOCX content' }),
}));

import { parseDocument, MAX_PARSE_BYTES } from '../../../src/lib/parse-document';

function bytesOf(content: string): ArrayBuffer {
  return new TextEncoder().encode(content).buffer.slice(0) as ArrayBuffer;
}

describe('parseDocument', () => {
  test('parses .txt as utf-8', async () => {
    const result = await parseDocument({ filename: 'notes.txt', bytes: bytesOf('Hello world') });
    expect(result.text).toBe('Hello world');
    expect(result.filename).toBe('notes.txt');
  });

  test('parses .md as utf-8', async () => {
    const result = await parseDocument({
      filename: 'README.md',
      bytes: bytesOf('# Heading\n\nBody'),
    });
    expect(result.text).toBe('# Heading\n\nBody');
  });

  test('parses .pdf via unpdf', async () => {
    const result = await parseDocument({
      filename: 'doc.pdf',
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]).buffer.slice(0) as ArrayBuffer,
    });
    expect(result.text).toBe('PDF page 1\nPDF page 2');
  });

  test('parses .docx via mammoth', async () => {
    const result = await parseDocument({
      filename: 'doc.docx',
      bytes: new Uint8Array([0x50, 0x4b]).buffer.slice(0) as ArrayBuffer,
    });
    expect(result.text).toBe('DOCX content');
  });

  test('rejects legacy .doc', async () => {
    await expect(
      parseDocument({ filename: 'old.doc', bytes: bytesOf('legacy') }),
    ).rejects.toThrow('Legacy .doc files are not supported');
  });

  test('strips html tags', async () => {
    const result = await parseDocument({
      filename: 'page.html',
      bytes: bytesOf('<html><body><p>Hello <b>world</b></p><script>alert(1)</script></body></html>'),
    });
    expect(result.text).toBe('Hello world');
  });

  test('strips vtt headers and timing lines', async () => {
    const vtt = `WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\nHello there\n\n2\n00:00:04.000 --> 00:00:06.000\nGeneral Kenobi`;
    const result = await parseDocument({ filename: 'transcript.vtt', bytes: bytesOf(vtt) });
    expect(result.text).toContain('Hello there');
    expect(result.text).toContain('General Kenobi');
    expect(result.text).not.toContain('WEBVTT');
    expect(result.text).not.toContain('-->');
  });

  test('strips rtf control words and braces', async () => {
    const rtf = `{\\rtf1\\ansi\\ansicpg1252 Hello \\b world\\b0 today}`;
    const result = await parseDocument({ filename: 'memo.rtf', bytes: bytesOf(rtf) });
    expect(result.text).toContain('Hello');
    expect(result.text).toContain('world');
    expect(result.text).not.toContain('\\rtf1');
    expect(result.text).not.toContain('{');
  });

  test('throws when content is empty after parsing', async () => {
    await expect(parseDocument({ filename: 'empty.txt', bytes: bytesOf('   ') })).rejects.toThrow(
      'No text content extracted',
    );
  });

  test('rejects oversize files', async () => {
    const oversize = new ArrayBuffer(MAX_PARSE_BYTES + 1);
    await expect(
      parseDocument({ filename: 'huge.pdf', bytes: oversize }),
    ).rejects.toThrow(/too large/i);
  });
});
