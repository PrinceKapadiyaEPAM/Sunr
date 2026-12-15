# Sunrise Contract Desk

A browser-only React SPA for creating one-page Sunrise Textile Mills LLP contract PDFs from a manual form or an Excel workbook. Uploaded workbook data and form values are processed locally in the active browser session; the app has no backend or persistence layer.

## Run locally

- `npm install`
- `npm run dev`
- `npm test`
- `npm run build`

Batch spreadsheets should be modern `.xlsx` files with a header row; legacy `.xls` files are not supported by the browser parser. The app attempts to match the contract fields automatically and lets you adjust column mappings before generating documents. Each valid row produces an individual PDF download.
