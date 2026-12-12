import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parseDocumentBuffer } from '../parsers/index.js';

function createMinimalValidPdf(text) {
  const escaped = text.replace(/([()\\])/g, '\\$1');
  const streamContent = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'ascii')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}

async function createMinimalDocx(paragraphText) {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${paragraphText}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function createMinimalXlsx(rows) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Credentials');
  for (const row of rows) {
    sheet.addRow(row);
  }
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

describe('@dataleak/worker document parsers', () => {
  it('parses TXT and CSV documents with line numbers', async () => {
    const txtRes = await parseDocumentBuffer({
      buffer: Buffer.from('line one\n\nline two\n', 'utf8'),
      extension: '.txt',
    });
    expect(txtRes.format).toBe('txt');
    expect(txtRes.segments).toHaveLength(2);
    expect(txtRes.segments[1]).toEqual({
      location: 'line:3',
      lineNumber: 3,
      text: 'line two',
    });

    const csvRes = await parseDocumentBuffer({
      buffer: Buffer.from('user,email\nalice,alice@example.com\n', 'utf8'),
      extension: '.csv',
    });
    expect(csvRes.format).toBe('csv');
    expect(csvRes.segments).toHaveLength(2);
    expect(csvRes.segments[1].text).toContain('alice@example.com');
  });

  it('parses JSON documents into flattened key-path segments', async () => {
    const jsonBuffer = Buffer.from(
      JSON.stringify({ service: { endpoint: 'https://api.example.com', env: 'staging' } }),
      'utf8',
    );
    const jsonRes = await parseDocumentBuffer({ buffer: jsonBuffer, extension: '.json' });
    expect(jsonRes.format).toBe('json');
    expect(jsonRes.segments.some((s) => s.location === 'json:service.endpoint')).toBe(true);
  });

  it('parses valid PDF, DOCX, and XLSX documents', async () => {
    const pdfRes = await parseDocumentBuffer({
      buffer: createMinimalValidPdf('Synthetic PDF Payload'),
      extension: '.pdf',
    });
    expect(pdfRes.format).toBe('pdf');
    expect(pdfRes.pageCount).toBe(1);
    expect(pdfRes.segments[0].text).toContain('Synthetic PDF Payload');

    const docxRes = await parseDocumentBuffer({
      buffer: await createMinimalDocx('Synthetic DOCX Line'),
      extension: '.docx',
    });
    expect(docxRes.format).toBe('docx');
    expect(docxRes.segments[0].text).toContain('Synthetic DOCX Line');

    const xlsxRes = await parseDocumentBuffer({
      buffer: await createMinimalXlsx([
        ['Environment', 'Owner'],
        ['Production', 'secops@example.com'],
      ]),
      extension: '.xlsx',
    });
    expect(xlsxRes.format).toBe('xlsx');
    expect(xlsxRes.segments.some((s) => s.text.includes('secops@example.com'))).toBe(true);
  });

  it('rejects malformed payloads, binary NUL bytes, path traversal zips, and oversized archives', async () => {
    await expect(
      parseDocumentBuffer({ buffer: Buffer.from('not-pdf'), extension: '.pdf' }),
    ).rejects.toThrow(/Invalid PDF/);

    await expect(
      parseDocumentBuffer({ buffer: Buffer.from('bad\x00binary'), extension: '.txt' }),
    ).rejects.toThrow(/NUL bytes/);

    await expect(
      parseDocumentBuffer({ buffer: Buffer.from('{bad-json'), extension: '.json' }),
    ).rejects.toThrow();

    const traversalZip = new JSZip();
    traversalZip.file('../evil.xml', '<evil/>');
    const traversalBuf = await traversalZip.generateAsync({ type: 'nodebuffer' });
    await expect(parseDocumentBuffer({ buffer: traversalBuf, extension: '.docx' })).rejects.toThrow(
      /path traversal/i,
    );

    const largeDocx = await createMinimalDocx('A'.repeat(20000));
    await expect(
      parseDocumentBuffer({
        buffer: largeDocx,
        extension: '.docx',
        options: { maxUncompressedBytes: 512 },
      }),
    ).rejects.toThrow(/safety threshold/i);
  });
});
