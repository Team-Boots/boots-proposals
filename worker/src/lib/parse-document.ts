// Document parsing for the Upload Docs flow. Multiplexes by extension:
//   pdf  -> unpdf (lazy import; same engine as extract-text.ts)
//   docx -> mammoth (lazy import; same engine as extract-text.ts)
//   txt | md | rtf | vtt | html -> UTF-8 decode + light cleanup
//
// Why lazy imports: unpdf and mammoth are heavy. extract-text.ts already does
// this and the worker container starts faster when we don't load them upfront.
//
// Size limit is 25 MB to match the presign cap in lib/upload-docs/types.ts.
// extract-text.ts caps at 10 MB for its narrower use case; we deliberately
// diverge here because Upload Docs accepts larger meeting transcripts.

export const MAX_PARSE_BYTES = 25 * 1024 * 1024;

export interface ParseInput {
  filename: string;
  bytes: ArrayBuffer;
}

export interface ParseResult {
  filename: string;
  text: string;
}

function extOf(filename: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(filename);
  return m ? m[1].toLowerCase() : '';
}

function stripHtml(html: string): string {
  // Strip script/style blocks first so their contents don't bleed into text.
  const noScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  return noScripts.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function stripVtt(vtt: string): string {
  // Remove WEBVTT header, cue timing lines, and cue identifiers; keep speech.
  return vtt
    .split(/\r?\n/)
    .filter((line) => {
      if (!line.trim()) return false;
      if (/^WEBVTT/i.test(line)) return false;
      if (/^\d+$/.test(line.trim())) return false;
      if (/-->/.test(line)) return false;
      return true;
    })
    .join('\n')
    .trim();
}

function stripRtfBraces(rtf: string): string {
  // Crude RTF -> text: drop control words, drop braces. Good enough for Deal
  // Brief extraction; the LLM is robust to mild noise.
  return rtf
    .replace(/\\[a-z]+-?\d*\s?/gi, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function parseDocument(input: ParseInput): Promise<ParseResult> {
  if (input.bytes.byteLength > MAX_PARSE_BYTES) {
    throw new Error(
      `File too large (${(input.bytes.byteLength / 1024 / 1024).toFixed(1)} MB). Maximum is 25 MB.`,
    );
  }

  const ext = extOf(input.filename);
  let text = '';

  if (ext === 'pdf') {
    const { extractText } = await import('unpdf');
    const result = await extractText(new Uint8Array(input.bytes));
    text = Array.isArray(result.text) ? result.text.join('\n') : String(result.text);
  } else if (ext === 'docx') {
    // Mammoth ships as CJS. Under different Node versions / module loaders,
    // dynamic import returns either { default: { extractRawText, ... } } or
    // a flattened namespace where extractRawText is a top-level key. Try
    // both before throwing so the handler does not fail with the misleading
    // "extractRawText is not a function" TypeError.
    const mod = await import('mammoth');
    type MammothShape = { extractRawText: (input: { buffer: Buffer }) => Promise<{ value: string }> };
    const mammoth = (mod as unknown as MammothShape & { default?: MammothShape });
    const extractRawText =
      typeof mammoth.extractRawText === 'function'
        ? mammoth.extractRawText.bind(mammoth)
        : mammoth.default?.extractRawText?.bind(mammoth.default);
    if (!extractRawText) {
      throw new Error('mammoth.extractRawText not available — check mammoth installation');
    }
    const buffer = Buffer.from(input.bytes);
    const result = await extractRawText({ buffer });
    text = result.value;
  } else if (ext === 'doc') {
    throw new Error('Legacy .doc files are not supported. Convert to .docx or .pdf first.');
  } else if (ext === 'html') {
    text = stripHtml(Buffer.from(input.bytes).toString('utf-8'));
  } else if (ext === 'vtt') {
    text = stripVtt(Buffer.from(input.bytes).toString('utf-8'));
  } else if (ext === 'rtf') {
    text = stripRtfBraces(Buffer.from(input.bytes).toString('utf-8'));
  } else {
    // txt, md, or unknown — decode as UTF-8.
    text = Buffer.from(input.bytes).toString('utf-8');
  }

  text = text.trim();
  if (!text) {
    throw new Error(`No text content extracted from ${input.filename}`);
  }
  return { filename: input.filename, text };
}
