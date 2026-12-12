import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

export async function parsePdfBuffer(buffer, { maxChars }) {
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('Invalid PDF signature');
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const segments = [];
  let charCount = 0;
  let lineCount = 0;

  try {
    for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
      const page = await pdfDoc.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => (typeof item.str === 'string' ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (pageText.length === 0) {
        continue;
      }

      const remaining = maxChars - charCount;
      if (remaining <= 0) {
        break;
      }

      const bounded = pageText.slice(0, remaining);
      charCount += bounded.length;
      lineCount += 1;
      segments.push({
        location: `page:${pageNumber}`,
        lineNumber: pageNumber,
        text: bounded,
      });
    }
  } finally {
    await pdfDoc.destroy();
  }

  return {
    format: 'pdf',
    pageCount: pdfDoc.numPages,
    lineCount,
    charCount,
    segments,
  };
}
