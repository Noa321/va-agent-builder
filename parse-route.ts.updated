import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pdfParse = require('pdf-parse');
      const data = await pdfParse(buffer);
      return NextResponse.json({ text: data.text, pages: data.numpages });
    } catch (parseError: unknown) {
      // If pdf-parse fails, try basic text extraction as fallback
      console.error('pdf-parse failed:', parseError);

      // Attempt basic text extraction from PDF buffer
      const text = extractTextFromBuffer(buffer);
      if (text && text.length > 50) {
        return NextResponse.json({ text, pages: 0 });
      }

      const message = parseError instanceof Error ? parseError.message : 'PDF parsing failed';
      return NextResponse.json({ error: `PDF parsing failed: ${message}. Try uploading a .txt file instead.` }, { status: 500 });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to process upload';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// Basic text extraction from PDF buffer - looks for text strings between parentheses
function extractTextFromBuffer(buffer: Buffer): string {
  const str = buffer.toString('latin1');
  const textParts: string[] = [];

  // Look for text between BT and ET markers (PDF text objects)
  const regex = /\(([^)]+)\)/g;
  let match;
  while ((match = regex.exec(str)) !== null) {
    const text = match[1];
    // Filter out binary garbage - only keep mostly printable strings
    if (text.length > 2 && /^[\x20-\x7E\s]+$/.test(text)) {
      textParts.push(text);
    }
  }

  return textParts.join(' ').replace(/\s+/g, ' ').trim();
}
