import JSZip from 'jszip';

const MAX_ZIP_ENTRIES = 1000;
const MAX_ZIP_RATIO = 100;

export async function assertSafeOfficeArchive(buffer, requiredEntryPath, maxUncompressedBytes) {
  if (
    buffer.length < 4 ||
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b ||
    buffer[2] !== 0x03 ||
    buffer[3] !== 0x04
  ) {
    throw new Error('Malformed ZIP/Office archive signature');
  }

  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files);
  if (entries.length === 0 || entries.length > MAX_ZIP_ENTRIES) {
    throw new Error('Archive entry count exceeds safety limit');
  }

  let totalUncompressed = 0;
  for (const entry of entries) {
    if (entry.name.includes('..') || entry.name.startsWith('/') || entry.name.startsWith('\\')) {
      throw new Error('Archive contains unsafe path traversal entries');
    }
    if (entry.dir) continue;

    const reported = entry._data?.uncompressedSize;
    if (typeof reported === 'number' && reported >= 0) {
      totalUncompressed += reported;
    } else {
      const content = await entry.async('uint8array');
      totalUncompressed += content.byteLength;
    }

    if (totalUncompressed > maxUncompressedBytes) {
      throw new Error('Archive uncompressed size exceeds safety threshold');
    }
  }

  const ratio = buffer.length > 0 ? totalUncompressed / buffer.length : 0;
  if (ratio > MAX_ZIP_RATIO) {
    throw new Error('Archive compression ratio exceeds safety threshold');
  }

  if (requiredEntryPath && !zip.file(requiredEntryPath)) {
    throw new Error(`Invalid archive structure: missing ${requiredEntryPath}`);
  }
}
