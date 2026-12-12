import mammoth from 'mammoth';
import { assertSafeOfficeArchive } from './archive-guard.js';

export async function parseDocxBuffer(buffer, { maxUncompressedBytes, maxChars }) {
  await assertSafeOfficeArchive(buffer, 'word/document.xml', maxUncompressedBytes);

  const result = await mammoth.extractRawText({ buffer });
  const normalized = String(result.value ?? '').replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');

  const segments = [];
  let charCount = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const remaining = maxChars - charCount;
    if (remaining <= 0) break;

    const bounded = line.slice(0, remaining);
    charCount += bounded.length;
    segments.push({
      location: `line:${i + 1}`,
      lineNumber: i + 1,
      text: bounded,
    });
  }

  return {
    format: 'docx',
    lineCount: lines.length,
    charCount,
    segments,
  };
}
