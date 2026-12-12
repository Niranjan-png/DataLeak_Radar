import { parse } from 'csv-parse/sync';

export async function parseCsvBuffer(buffer, { maxChars }) {
  if (buffer.includes(0x00)) {
    throw new Error('Binary NUL bytes are not allowed in CSV files');
  }

  const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  const records = parse(text, {
    relax_column_count: true,
    skip_empty_lines: false,
    bom: true,
  });

  const segments = [];
  let charCount = 0;

  for (let i = 0; i < records.length; i += 1) {
    const row = Array.isArray(records[i]) ? records[i] : [];
    const rowText = row
      .map((cell) => String(cell ?? '').trim())
      .filter(Boolean)
      .join(' , ');
    if (!rowText) continue;

    const remaining = maxChars - charCount;
    if (remaining <= 0) break;

    const bounded = rowText.slice(0, remaining);
    charCount += bounded.length;
    segments.push({
      location: `row:${i + 1}`,
      lineNumber: i + 1,
      text: bounded,
    });
  }

  return {
    format: 'csv',
    lineCount: records.length,
    charCount,
    segments,
  };
}
