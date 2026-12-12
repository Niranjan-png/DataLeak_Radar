export async function parseTxtBuffer(buffer, { maxChars }) {
  if (buffer.includes(0x00)) {
    throw new Error('Binary NUL bytes are not allowed in TXT files');
  }

  const decoded = new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/\r\n?/g, '\n');
  const lines = decoded.split('\n');

  const segments = [];
  let charCount = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) continue;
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
    format: 'txt',
    lineCount: lines.length,
    charCount,
    segments,
  };
}
