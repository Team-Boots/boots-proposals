import { NextRequest, NextResponse } from 'next/server';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';

// POST /api/extract-text — Extract text from uploaded PDF, DOCX, or TXT files
export async function POST(request: NextRequest) {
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
      const data = new Uint8Array(arrayBuffer);
      const parser = new PDFParse({ data, verbosity: 0 });
      const result = await parser.getText();
      text = result.text;
    } else if (name.endsWith('.docx')) {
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

    return NextResponse.json({ text: text.trim(), filename: file.name });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to parse file';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
