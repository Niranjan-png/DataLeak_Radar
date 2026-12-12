import ExcelJS from 'exceljs';
import { assertSafeOfficeArchive } from './archive-guard.js';

function cellValueToString(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text ?? '').join('');
    }
    if (value.text !== undefined) {
      return String(value.text);
    }
    if (value.result !== undefined) {
      return String(value.result);
    }
    if (value instanceof Date) {
      return value.toISOString();
    }
    return JSON.stringify(value);
  }
  return String(value);
}

export async function parseXlsxBuffer(buffer, { maxUncompressedBytes, maxChars }) {
  await assertSafeOfficeArchive(buffer, 'xl/workbook.xml', maxUncompressedBytes);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const segments = [];
  let charCount = 0;
  let lineCount = 0;

  for (const worksheet of workbook.worksheets) {
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (charCount >= maxChars) return;
      const values = [];
      row.eachCell({ includeEmpty: false }, (cell) => {
        const text = cellValueToString(cell.value).trim();
        if (text) values.push(text);
      });
      if (values.length === 0) return;

      const rowLine = values.join(' | ');
      const bounded = rowLine.slice(0, maxChars - charCount);
      charCount += bounded.length;
      lineCount += 1;
      segments.push({
        location: `sheet:${worksheet.name}:row:${rowNumber}`,
        lineNumber: rowNumber,
        text: bounded,
      });
    });
  }

  return {
    format: 'xlsx',
    sheetCount: workbook.worksheets.length,
    lineCount,
    charCount,
    segments,
  };
}
