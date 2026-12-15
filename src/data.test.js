import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { readSheet } from 'read-excel-file/node';
import { autoMapColumns, createPdfFilename, FIELDS, getMissingFieldLabels, getSelectedRows, mapSheetRows, normalizeHeader } from './data.js';
import { createContractPdf } from './pdf.js';
import { createContractWorkbook } from './xlsx.js';

const headers = ['Contract No.', 'DATE', "Seller's Name", "BUYER'S NAME", 'Broker', 'Quality', 'Quantity', 'Rate', 'Sauda Condition', 'Payment Terms', 'Delivery Period', 'Delivery At', 'Transport Name'];

test('normalizes punctuation and apostrophe variants in spreadsheet headers', () => {
  assert.equal(normalizeHeader("Seller’s Name"), 'sellersname');
});

test('maps the template headers to each contract field', () => {
  const mapping = autoMapColumns(headers);
  assert.deepEqual(Object.values(mapping), headers.map((_, index) => String(index)));
});

test('maps spreadsheet rows to named contract values and trims whitespace', () => {
  const mapping = autoMapColumns(headers);
  const [contract] = mapSheetRows(headers, [[' 100 ', '15-12-2026', 'Acme', 'Sunrise', '', '', '50000', '22.8']], mapping);
  assert.equal(contract.contractNo, '100');
  assert.equal(contract.sellerName, 'Acme');
  assert.equal(contract.quantity, '50000');
  assert.equal(contract.rate, '22.8');
});

test('reports blank fields without enforcing them as required', () => {
  assert.deepEqual(getMissingFieldLabels({ contractNo: '100' }).slice(0, 2), ['Date', "Seller's name"]);
});

test('creates safe, deterministic PDF filenames', () => {
  assert.equal(createPdfFilename({ contractNo: '100/2', sellerName: 'Acme Fabrics' }), '100_2_Acme_Fabrics.pdf');
  assert.equal(createPdfFilename({ contractNo: '', sellerName: '' }), 'unknown_unknown.pdf');
});

test('filters batch rows to only selected Excel row numbers', () => {
  const rows = [
    { _rowNumber: 2, contractNo: '100' },
    { _rowNumber: 3, contractNo: '101' },
    { _rowNumber: 4, contractNo: '102' },
  ];
  assert.deepEqual(getSelectedRows(rows, new Set([2, 4])), [rows[0], rows[2]]);
  assert.deepEqual(getSelectedRows(rows, new Set()), []);
});

test('generates exactly one A4 landscape PDF page', async () => {
  const bytes = await createContractPdf({ contractNo: '100', sellerName: 'Acme Fabrics' });
  const document = await PDFDocument.load(bytes);
  assert.equal(document.getPageCount(), 1);
  assert.ok(document.getPage(0).getWidth() > document.getPage(0).getHeight());
  assert.ok(Math.abs(document.getPage(0).getWidth() - 841.89) < 0.1);
});

test('creates a blank Excel template with all 13 contract headers', async () => {
  const rows = await readSheet(createContractWorkbook());
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], FIELDS.map(({ label }) => label));
});

test('creates a sample Excel workbook with the example contract row', async () => {
  const rows = await readSheet(createContractWorkbook(true));
  assert.equal(rows.length, 2);
  assert.equal(rows[1][0], '100');
  assert.equal(rows[1][2], 'BUSHRA FABRICS');
  assert.equal(rows[1][3], 'SUUNRISE TEXTILE MILLS LLP');
  assert.equal(rows[1][7], '22.8');
});
