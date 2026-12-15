export const FIELDS = [
  { id: 'contractNo', label: 'Contract no.', aliases: ['contract no', 'contract number', 'contract no.', 'contract'] },
  { id: 'date', label: 'Date', aliases: ['date', 'contract date'] },
  { id: 'sellerName', label: "Seller's name", aliases: ['seller', 'seller name', "seller's name", 'supplier', 'supplier name'] },
  { id: 'buyerName', label: "Buyer's name", aliases: ['buyer', 'buyer name', "buyer's name", 'purchaser', 'customer'] },
  { id: 'broker', label: 'Broker', aliases: ['broker', 'agent', 'broker name'] },
  { id: 'quality', label: 'Quality', aliases: ['quality', 'fabric quality', 'description'] },
  { id: 'quantity', label: 'Quantity', aliases: ['quantity', 'qty', 'meters', 'metres'] },
  { id: 'rate', label: 'Rate', aliases: ['rate', 'price', 'unit rate'] },
  { id: 'saudaCondition', label: 'Sauda condition', aliases: ['sauda condition', 'sauda', 'condition'] },
  { id: 'paymentTerms', label: 'Payment terms', aliases: ['payment terms', 'payment term', 'terms of payment'] },
  { id: 'deliveryPeriod', label: 'Delivery period', aliases: ['delivery period', 'delivery time'] },
  { id: 'deliveryAt', label: 'Delivery at', aliases: ['delivery at', 'delivery location', 'destination'] },
  { id: 'transportName', label: 'Transport name', aliases: ['transport name', 'transporter', 'transport'] },
];

export const EMPTY_CONTRACT = Object.fromEntries(FIELDS.map(({ id }) => [id, '']));

export function normalizeHeader(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function autoMapColumns(headers) {
  const normalizedHeaders = headers.map(normalizeHeader);
  return Object.fromEntries(FIELDS.map((field) => {
    const aliases = new Set([field.id, field.label, ...field.aliases].map(normalizeHeader));
    const index = normalizedHeaders.findIndex((header) => aliases.has(header));
    return [field.id, index >= 0 ? String(index) : ''];
  }));
}

export function mapSheetRows(headers, rows, mapping) {
  return rows.map((row, rowIndex) => {
    const cells = Array.isArray(row) ? row : row.values;
    const values = Object.fromEntries(FIELDS.map(({ id }) => {
      const columnIndex = mapping[id];
      const value = columnIndex === '' || columnIndex == null ? '' : cells[Number(columnIndex)];
      return [id, value == null ? '' : String(value).trim()];
    }));
    return { ...values, _rowNumber: Array.isArray(row) ? rowIndex + 2 : row.sourceNumber };
  });
}

export function getMissingFieldLabels(contract) {
  return FIELDS.filter(({ id }) => !String(contract[id] ?? '').trim()).map(({ label }) => label);
}

export function getSelectedRows(rows, selectedRowNumbers) {
  return rows.filter(({ _rowNumber }) => selectedRowNumbers.has(_rowNumber));
}

export function createPdfFilename(contract) {
  const toSafeSegment = (value) => String(value ?? '')
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9.-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_\-.]+|[_\-.]+$/g, '')
    .slice(0, 60);
  const contractNumber = toSafeSegment(contract.contractNo) || 'unknown';
  const seller = toSafeSegment(contract.sellerName) || 'unknown';
  return `${contractNumber}_${seller}.pdf`;
}
