function flattenJsonLeaves(node, currentPath, out, maxChars, state) {
  if (state.charCount >= maxChars) return;

  if (node === null || node === undefined) {
    return;
  }

  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i += 1) {
      flattenJsonLeaves(node[i], `${currentPath}[${i}]`, out, maxChars, state);
      if (state.charCount >= maxChars) break;
    }
    return;
  }

  if (typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const nextPath = currentPath ? `${currentPath}.${key}` : key;
      flattenJsonLeaves(value, nextPath, out, maxChars, state);
      if (state.charCount >= maxChars) break;
    }
    return;
  }

  const line = `${currentPath || 'root'}: ${String(node)}`;
  const remaining = maxChars - state.charCount;
  if (remaining <= 0) return;

  const bounded = line.slice(0, remaining);
  state.charCount += bounded.length;
  out.push({
    location: `json:${currentPath || 'root'}`,
    lineNumber: out.length + 1,
    text: bounded,
  });
}

export async function parseJsonBuffer(buffer, { maxChars }) {
  if (buffer.includes(0x00)) {
    throw new Error('Binary NUL bytes are not allowed in JSON files');
  }

  const decoded = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  const parsed = JSON.parse(decoded);

  const segments = [];
  const state = { charCount: 0 };
  flattenJsonLeaves(parsed, '', segments, maxChars, state);

  return {
    format: 'json',
    lineCount: decoded.split(/\r\n?|\n/).length,
    charCount: state.charCount,
    segments,
  };
}
