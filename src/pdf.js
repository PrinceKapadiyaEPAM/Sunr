import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { FIELDS } from './data.js';

const PAGE_WIDTH = 841.89;
const PAGE_HEIGHT = 595.28;
const TABLE_X = 40;
const TABLE_TOP = 426;
const ROW_HEIGHT = 20;
const COLUMN_WIDTHS = [105, 247, 410];
const BLACK = rgb(0.06, 0.06, 0.06);

function drawCentered(page, text, y, font, size) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: (PAGE_WIDTH - width) / 2, y, size, font, color: BLACK });
}

function fitText(text, font, startSize, maxWidth) {
  let size = startSize;
  while (size > 7 && font.widthOfTextAtSize(text, size) > maxWidth) size -= 0.5;
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return { text, size };
  let clipped = text;
  while (clipped.length > 1 && font.widthOfTextAtSize(`${clipped}…`, size) > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return { text: `${clipped}…`, size };
}

function drawCell(page, x, y, width, height, text, font, size, padding = 5, align = 'left') {
  page.drawRectangle({ x, y, width, height, borderColor: BLACK, borderWidth: 0.8 });
  const fitted = fitText(String(text ?? ''), font, size, width - padding * 2);
  const textWidth = font.widthOfTextAtSize(fitted.text, fitted.size);
  const textX = align === 'center' ? x + (width - textWidth) / 2 : x + padding;
  page.drawText(fitted.text, {
    x: textX,
    y: y + (height - fitted.size) / 2 + 2,
    size: fitted.size,
    font,
    color: BLACK,
  });
}

export async function createContractPdf(contract) {
  const document = await PDFDocument.create();
  document.setTitle(`Contract ${contract.contractNo || ''}`.trim());
  document.setAuthor('Sunrise Textile Mills LLP');
  const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);

  drawCentered(page, 'SUUNRISE TEXTILE MILLS LLP', 548, bold, 21);
  drawCentered(page, 'KRISHNA INDUSTRIAL ZONE,', 521, regular, 13);
  drawCentered(page, 'RABARIKA ROAD,', 498, regular, 13);
  drawCentered(page, 'NAVAGADH (JETPUR)', 475, regular, 13);
  drawCentered(page, 'PHONE NO:- 98255 89521', 452, regular, 13);

  const tableRows = [
    ...FIELDS.map((field, index) => ({ number: String(index + 1), label: field.label.toUpperCase(), value: contract[field.id] ?? '' })),
    { number: '', label: '', value: '' },
  ];
  const tableBottom = TABLE_TOP - ROW_HEIGHT * tableRows.length;
  let y = TABLE_TOP - ROW_HEIGHT;
  tableRows.forEach((row) => {
    let x = TABLE_X;
    drawCell(page, x, y, COLUMN_WIDTHS[0], ROW_HEIGHT, row.number, regular, 11, 5, 'center');
    x += COLUMN_WIDTHS[0];
    drawCell(page, x, y, COLUMN_WIDTHS[1], ROW_HEIGHT, row.label, regular, 11, 5);
    x += COLUMN_WIDTHS[1];
    drawCell(page, x, y, COLUMN_WIDTHS[2], ROW_HEIGHT, row.value, regular, 11, 5);
    y -= ROW_HEIGHT;
  });

  const remarksTop = tableBottom - 17;
  page.drawText('REMARKS', { x: 43, y: remarksTop, size: 11, font: regular, color: BLACK });
  page.drawText('1) Any type of deduction shortage is not acceptable without our permission', {
    x: 43, y: remarksTop - 18, size: 10.5, font: regular, color: BLACK,
  });
  page.drawText('2) Brokerage deduction will not be accepted in bill payment', {
    x: 43, y: remarksTop - 36, size: 10.5, font: regular, color: BLACK,
  });
  page.drawText('So please confirm us by duly signed and stamped by you for our records', {
    x: 43, y: remarksTop - 74, size: 10.5, font: regular, color: BLACK,
  });
  const signatureY = remarksTop - 104;
  page.drawText("BUYER'S SIGN", { x: 46, y: signatureY, size: 10.5, font: regular, color: BLACK });
  page.drawText('AGENT SIGN', { x: 220, y: signatureY, size: 10.5, font: regular, color: BLACK });
  page.drawText("SALER'S SIGN", { x: 390, y: signatureY, size: 10.5, font: regular, color: BLACK });

  return document.save();
}
