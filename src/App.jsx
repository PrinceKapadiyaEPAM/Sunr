import { useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  FileSpreadsheet,
  FileText,
  Info,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { autoMapColumns, createPdfFilename, EMPTY_CONTRACT, FIELDS, getMissingFieldLabels, getSelectedRows, mapSheetRows } from './data.js';

const HEADER_COPY = [
  { title: 'SUUNRISE TEXTILE MILLS LLP', className: 'paper-title' },
  { title: 'KRISHNA INDUSTRIAL ZONE,', className: '' },
  { title: 'RABARIKA ROAD,', className: '' },
  { title: 'NAVAGADH (JETPUR)', className: '' },
  { title: 'PHONE NO:- 98255 89521', className: '' },
];

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function ContractPreview({ values }) {
  return (
    <article className="paper" aria-label="Contract document preview">
      <header className="paper-header">
        {HEADER_COPY.map((line) => <div key={line.title} className={line.className}>{line.title}</div>)}
      </header>
      <div className="paper-table" role="table" aria-label="Contract fields">
        {FIELDS.map((field, index) => (
          <div className="paper-row" role="row" key={field.id}>
            <span className="paper-number" role="cell">{index + 1}</span>
            <span className="paper-label" role="cell">{field.label.toUpperCase()}</span>
            <span className={`paper-value${values[field.id] ? '' : ' is-empty'}`} role="cell">{values[field.id] || ' '}</span>
          </div>
        ))}
        <div className="paper-row paper-empty-row" aria-hidden="true"><span /><span /><span /></div>
      </div>
      <section className="paper-remarks">
        <div className="remarks-title">REMARKS</div>
        <div>1) Any type of deduction shortage is not acceptable without our permission</div>
        <div>2) Brokerage deduction will not be accepted in bill payment</div>
      </section>
      <p className="paper-confirm">So please confirm us by duly signed and stamped by you for our records</p>
      <footer className="paper-signatures"><span>BUYER'S SIGN</span><span>AGENT SIGN</span><span>SALER'S SIGN</span></footer>
    </article>
  );
}

function App() {
  const [activeMode, setActiveMode] = useState('single');
  const [contract, setContract] = useState(EMPTY_CONTRACT);
  const [workbook, setWorkbook] = useState(null);
  const [sheetName, setSheetName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [sheetRows, setSheetRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [selectedRows, setSelectedRows] = useState(() => new Set());
  const [batchFiles, setBatchFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fileInput = useRef(null);

  const mappedRows = useMemo(() => mapSheetRows(headers, sheetRows, mapping), [headers, sheetRows, mapping]);
  const blankCount = useMemo(() => getMissingFieldLabels(contract).length, [contract]);
  const mappedFieldCount = useMemo(() => FIELDS.filter(({ id }) => mapping[id] !== '' && mapping[id] != null).length, [mapping]);

  function updateField(id, value) {
    setContract((previous) => ({ ...previous, [id]: value }));
  }

  function resetForm() {
    setContract(EMPTY_CONTRACT);
    setError('');
    setNotice('Form cleared. No data has been saved.');
  }

  function readWorksheet(book, selectedSheet) {
    const worksheet = book.find(({ sheet }) => sheet === selectedSheet);
    const matrix = (worksheet?.data ?? []).map((row, rowIndex) => ({
      sourceNumber: rowIndex + 1,
      values: row.map((cell) => {
        const value = cell;
        if (value instanceof Date) {
          const day = String(value.getUTCDate()).padStart(2, '0');
          const month = String(value.getUTCMonth() + 1).padStart(2, '0');
          return `${day}-${month}-${value.getUTCFullYear()}`;
        }
        return value ?? '';
      }),
    }));
    const headerRowIndex = matrix.findIndex(({ values }) => values.some((cell) => String(cell ?? '').trim() !== ''));
    if (headerRowIndex < 0) {
      setError('That worksheet is empty. Choose another sheet or upload a different workbook.');
      setHeaders([]);
      setSheetRows([]);
      return;
    }
    const nextHeaders = matrix[headerRowIndex].values.map((cell, index) => String(cell || `Column ${index + 1}`).trim());
    const rows = matrix.slice(headerRowIndex + 1).filter(({ values }) => values.some((cell) => String(cell ?? '').trim() !== ''));
    setSheetName(selectedSheet);
    setHeaders(nextHeaders);
    setSheetRows(rows);
    setMapping(autoMapColumns(nextHeaders));
    setSelectedRows(new Set(rows.map(({ sourceNumber }) => sourceNumber)));
    setBatchFiles([]);
    setError('');
    setNotice(`Loaded ${rows.length} ${rows.length === 1 ? 'row' : 'rows'} from “${selectedSheet}”.`);
  }

  async function handleWorkbook(file) {
    setError('');
    setNotice('');
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) {
      setError('Please choose a modern Excel workbook (.xlsx). Legacy .xls files are not supported.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('This workbook is larger than 20 MB. Please upload a smaller file.');
      return;
    }
    setBusy(true);
    try {
      const { default: readXlsxFile } = await import('read-excel-file/browser');
      const sheets = await readXlsxFile(file);
      if (!sheets.length) throw new Error('No worksheets were found in this workbook.');
      setWorkbook({ sheets, fileName: file.name });
      readWorksheet(sheets, sheets[0].sheet);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The workbook could not be read.');
      setWorkbook(null);
    } finally {
      setBusy(false);
    }
  }

  function removeWorkbook() {
    setWorkbook(null);
    setSheetName('');
    setHeaders([]);
    setSheetRows([]);
    setMapping({});
    setSelectedRows(new Set());
    setBatchFiles([]);
    setError('');
    setNotice('Workbook removed from this session.');
    if (fileInput.current) fileInput.current.value = '';
  }

  async function generateSingle() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { createContractPdf } = await import('./pdf.js');
      const bytes = await createContractPdf(contract);
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), createPdfFilename(contract));
      setNotice('Your one-page contract PDF is ready and downloading.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The PDF could not be created.');
    } finally {
      setBusy(false);
    }
  }

  async function generateBatch() {
    const rowsToGenerate = getSelectedRows(mappedRows, selectedRows);
    if (!rowsToGenerate.length) {
      setError('Select at least one spreadsheet row to generate PDFs.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const files = [];
      const { createContractPdf } = await import('./pdf.js');
      for (let index = 0; index < rowsToGenerate.length; index += 1) {
        const row = rowsToGenerate[index];
        const bytes = await createContractPdf(row);
        files.push({
          name: createPdfFilename(row),
          blob: new Blob([bytes], { type: 'application/pdf' }),
          contract: row,
          rowNumber: row._rowNumber,
        });
      }
      setBatchFiles(files);
      setNotice(`Created ${files.length} individual PDF ${files.length === 1 ? 'file' : 'files'}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'One or more PDFs could not be created.');
    } finally {
      setBusy(false);
    }
  }

  function downloadAll() {
    batchFiles.forEach((file, index) => {
      window.setTimeout(() => downloadBlob(file.blob, file.name), index * 250);
    });
  }

  function toggleRow(rowNumber) {
    setSelectedRows((previous) => {
      const next = new Set(previous);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
    setBatchFiles([]);
  }

  function selectAllRows(shouldSelect) {
    setSelectedRows(shouldSelect ? new Set(mappedRows.map(({ _rowNumber }) => _rowNumber)) : new Set());
    setBatchFiles([]);
  }

  async function downloadWorkbook(includeSample) {
    try {
      const { createContractWorkbook } = await import('./xlsx.js');
      const bytes = createContractWorkbook(includeSample);
      const filename = includeSample ? 'sunrise-contract-sample.xlsx' : 'sunrise-contract-template.xlsx';
      const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      downloadBlob(new Blob([bytes], { type: mimeType }), filename);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The Excel workbook could not be created.');
    }
  }

  const hasWorkbook = workbook && headers.length > 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Sunrise Contract Desk home">
          <span className="brand-mark"><span /></span>
          <span className="brand-name">sunrise<span> / </span>contracts</span>
        </a>
        <div className="privacy-pill"><ShieldCheck size={15} strokeWidth={2.2} /><span>Private by design</span></div>
      </header>

      <main id="top" className="workspace">
       
        <section className="workspace-grid" aria-label="Contract document generator">
          <div className="editor-panel">
            <div className="mode-switch" role="tablist" aria-label="Choose an input method">
              <button className={`mode-tab${activeMode === 'single' ? ' active' : ''}`} role="tab" aria-selected={activeMode === 'single'} onClick={() => { setActiveMode('single'); setError(''); setNotice(''); }}>
                <FileText size={17} /> Single contract
              </button>
              <button className={`mode-tab${activeMode === 'batch' ? ' active' : ''}`} role="tab" aria-selected={activeMode === 'batch'} onClick={() => { setActiveMode('batch'); setError(''); setNotice(''); }}>
                <FileSpreadsheet size={17} /> Excel batch
              </button>
            </div>

            {activeMode === 'single' ? (
              <div className="editor-content">
                <div className="section-heading">
                  <div><div className="step-label">01 <span>·</span> CONTRACT DETAILS</div><h2>Fill in the details</h2></div>
                  <button className="text-button" type="button" onClick={resetForm}><RefreshCw size={14} /> Clear form</button>
                </div>
                <div className="fields-grid">
                  {FIELDS.map((field, index) => (
                    <label className={`field${index === 8 || index === 9 || index === 11 ? ' field-wide' : ''}`} key={field.id}>
                      <span>{field.label}<span className="optional">Optional</span></span>
                      <input
                        value={contract[field.id]}
                        onChange={(event) => updateField(field.id, event.target.value)}
                        placeholder={field.id === 'date' ? 'DD-MM-YYYY' : `Enter ${field.label.toLowerCase()}`}
                        autoComplete="off"
                      />
                    </label>
                  ))}
                </div>
                {blankCount > 0 && <div className="soft-warning"><Info size={15} /><span>{blankCount} {blankCount === 1 ? 'field is' : 'fields are'} blank. You can still create the PDF.</span></div>}
                <div className="form-actions">
                  <button className="primary-button" type="button" disabled={busy} onClick={generateSingle}>
                    {busy ? <LoaderCircle className="spin" size={17} /> : <ArrowDownToLine size={17} />}
                    {busy ? 'Preparing PDF…' : 'Generate contract PDF'}
                    {!busy && <ArrowRight size={16} />}
                  </button>
                  <span className="action-caption">One page · A4 landscape · PDF</span>
                </div>
              </div>
            ) : (
              <div className="editor-content batch-content">
                {!hasWorkbook ? (
                  <>
                    <div className="section-heading">
                      <div><div className="step-label">01 <span>·</span> SPREADSHEET</div><h2>Bring your contracts in</h2></div>
                    </div>
                    <p className="section-description">Upload an Excel sheet with one contract per row. We’ll match your column headers and let you review everything before creating PDFs.</p>
                    <button className="upload-zone" type="button" onClick={() => fileInput.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); handleWorkbook(event.dataTransfer.files?.[0]); }}>
                      <span className="upload-icon">{busy ? <LoaderCircle className="spin" size={22} /> : <Upload size={22} />}</span>
                      <strong>{busy ? 'Reading spreadsheet…' : 'Choose an Excel file'}</strong>
                      <span>or drop it here · .xlsx · max 20 MB</span>
                      <span className="upload-browse">Browse files <ArrowRight size={14} /></span>
                    </button>
                    <input ref={fileInput} className="visually-hidden" type="file" accept=".xlsx" onChange={(event) => handleWorkbook(event.target.files?.[0])} aria-label="Upload an Excel workbook" />
                    <div className="template-row">
                      <span>Need a starting point?</span>
                      <div className="template-actions">
                        <button type="button" className="text-button" onClick={() => downloadWorkbook(false)}>Blank Excel template <ArrowDownToLine size={14} /></button>
                        <button type="button" className="text-button" onClick={() => downloadWorkbook(true)}>Sample Excel with example row <ArrowDownToLine size={14} /></button>
                      </div>
                    </div>
                    <div className="batch-privacy"><ShieldCheck size={16} /><span>The workbook is read locally and never leaves this device.</span></div>
                  </>
                ) : (
                  <>
                    <div className="section-heading">
                      <div><div className="step-label">01 <span>·</span> WORKBOOK READY</div><h2>Review your spreadsheet</h2></div>
                      <button className="icon-button" type="button" aria-label="Remove workbook" onClick={removeWorkbook}><X size={17} /></button>
                    </div>
                    <div className="workbook-card">
                      <div className="workbook-icon"><FileSpreadsheet size={20} /></div>
                      <div className="workbook-meta"><strong>{workbook.fileName}</strong><span>{mappedRows.length} data {mappedRows.length === 1 ? 'row' : 'rows'} · {headers.length} columns</span></div>
                      <CheckCircle2 className="success-icon" size={19} />
                    </div>
                      {workbook.sheets.length > 1 && <label className="field sheet-select"><span>Worksheet</span><span className="select-wrap"><select value={sheetName} onChange={(event) => readWorksheet(workbook.sheets, event.target.value)}>{workbook.sheets.map(({ sheet }) => <option key={sheet}>{sheet}</option>)}</select><ChevronDown size={16} /></span></label>}
                    <details className="mapping-disclosure">
                      <summary className="mapping-summary">
                        <span>
                          <span className="step-label">02 <span>·</span> COLUMN MAPPING</span>
                          <span className="mapping-title">Match your columns</span>
                        </span>
                        <span className="mapping-summary-meta">
                          {mappedFieldCount === FIELDS.length
                            ? <span className="auto-match"><Check size={13} /> Auto-matched</span>
                            : <span className="mapping-count">{mappedFieldCount} of {FIELDS.length} mapped</span>}
                          <ChevronDown className="mapping-chevron" size={17} />
                        </span>
                      </summary>
                      <div className="mapping-list">
                        {FIELDS.map((field) => (
                          <label className="mapping-row" key={field.id}>
                            <span>{field.label}</span>
                            <span className="select-wrap"><select value={mapping[field.id] ?? ''} onChange={(event) => { setMapping((previous) => ({ ...previous, [field.id]: event.target.value })); setBatchFiles([]); }}>
                              <option value="">Not mapped</option>
                              {headers.map((header, index) => <option value={String(index)} key={`${index}-${header}`}>{header}</option>)}
                            </select><ChevronDown size={15} /></span>
                          </label>
                        ))}
                      </div>
                    </details>
                    <div className="preview-heading"><div><div className="step-label">03 <span>·</span> SELECT CONTRACTS</div><h3>Choose rows to generate</h3></div></div>
                    <div className="selection-toolbar">
                      <span>{selectedRows.size} of {mappedRows.length} rows selected</span>
                      <div>
                        <button type="button" className="text-button" onClick={() => selectAllRows(true)}>Select all</button>
                        <button type="button" className="text-button" onClick={() => selectAllRows(false)}>Clear</button>
                      </div>
                    </div>
                    <div className="table-wrap selection-table-wrap"><table><thead><tr><th><span className="visually-hidden">Select</span></th><th>Row</th><th>Contract no.</th><th>Seller</th><th>Buyer</th><th>Rate</th></tr></thead><tbody>
                      {mappedRows.map((row) => <tr key={row._rowNumber} className={selectedRows.has(row._rowNumber) ? 'selected-row' : ''}>
                        <td><input className="row-checkbox" type="checkbox" checked={selectedRows.has(row._rowNumber)} onChange={() => toggleRow(row._rowNumber)} aria-label={`Select Excel row ${row._rowNumber}`} /></td>
                        <td>{row._rowNumber}</td><td>{row.contractNo || <span className="empty-value">—</span>}</td><td>{row.sellerName || <span className="empty-value">—</span>}</td><td>{row.buyerName || <span className="empty-value">—</span>}</td><td>{row.rate || <span className="empty-value">—</span>}</td>
                      </tr>)}
                    </tbody></table></div>
                    <div className="soft-warning batch-warning"><Info size={15} /><span>Blank values are allowed. Only selected rows will generate PDFs.</span></div>
                    <div className="form-actions batch-actions">
                      <button className="primary-button" type="button" disabled={busy || selectedRows.size === 0} onClick={generateBatch}>
                        {busy ? <LoaderCircle className="spin" size={17} /> : <FileText size={17} />}
                        {busy ? 'Creating PDFs…' : `Create ${selectedRows.size} PDF${selectedRows.size === 1 ? '' : 's'}`}
                        {!busy && <ArrowRight size={16} />}
                      </button>
                      <span className="action-caption">One separate PDF per row</span>
                    </div>
                    {batchFiles.length > 0 && <section className="generated-list" aria-label="Generated contract PDFs">
                      <div className="generated-header"><div><h3><CheckCircle2 size={17} /> Your PDFs are ready</h3><p>{batchFiles.length} file{batchFiles.length === 1 ? '' : 's'} created in this session.</p></div><button className="small-download" type="button" onClick={downloadAll}><ArrowDownToLine size={14} /> Download all</button></div>
                      <div className="file-list">{batchFiles.map((file) => <div className="file-row" key={file.name}><FileText size={16} /><span>{file.name}</span><button type="button" aria-label={`Download ${file.name}`} onClick={() => downloadBlob(file.blob, file.name)}><ArrowDownToLine size={15} /></button></div>)}</div>
                      <p className="download-hint"><Info size={13} /> Your browser may ask to allow multiple downloads.</p>
                    </section>}
                  </>
                )}
              </div>
            )}

            {(error || notice) && <div className={`status-message ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>
              {error ? <Info size={16} /> : <CheckCircle2 size={16} />}<span>{error || notice}</span>{error && <button type="button" aria-label="Dismiss message" onClick={() => setError('')}><X size={15} /></button>}
            </div>}
          </div>

          <aside className="preview-panel">
            <div className="preview-topline"><div><div className="step-label">LIVE PREVIEW</div><h2>Your document</h2></div><span className="page-chip"><span /> PAGE 1 OF 1</span></div>
            <div className="preview-canvas"><ContractPreview values={activeMode === 'single' ? contract : (mappedRows[0] || EMPTY_CONTRACT)} /></div>
            <div className="preview-footnote"><ShieldCheck size={16} /><span>Designed to match your Sunrise contract sheet.</span></div>
          </aside>
        </section>
        <footer className="page-footer"><span>© Sunrise Textile Mills LLP</span><span><CloudOff size={14} /> Browser-only processing · No data stored</span></footer>
      </main>
    </div>
  );
}

export default App;
