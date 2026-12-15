# Sunrise Contract Desk

A browser-only React SPA for creating one-page Sunrise Textile Mills LLP contract PDFs from a manual form or an Excel workbook. Uploaded workbook data and form values are processed locally in the active browser session; the app has no backend or persistence layer.

## Run locally

- `npm install`
- `npm run dev`
- `npm test`
- `npm run build`

## Deploy to GitHub Pages

The repository includes a GitHub Actions workflow that builds and deploys the site whenever changes are pushed to `main` (or when manually triggered from the Actions tab).

1. Push the repository to GitHub.
2. In the repository, open **Settings → Pages** and set the publishing source to **GitHub Actions**.
3. Open **Actions** and wait for the **Deploy to GitHub Pages** workflow to complete.
4. Visit `https://princekapadiyaepam.github.io/Sunr/`.

The Pages build uses the `/Sunr/` base path; local development keeps the `/` base path.

Batch spreadsheets should be modern `.xlsx` files with a header row; legacy `.xls` files are not supported by the browser parser. The app attempts to match the contract fields automatically and lets you adjust column mappings before generating documents. Each valid row produces an individual PDF download.
