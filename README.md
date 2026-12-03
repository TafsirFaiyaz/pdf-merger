<div align="center">
  <img src="client/public/favicon.svg" width="68" height="68" alt="PDF Merger logo" />
  <h1>PDF Merger</h1>
  <p><strong>Merge PDF and Word documents in exactly the order you want.</strong></p>
  <p>
    <a href="https://github.com/TafsirFaiyaz/pdf-merger/actions/workflows/ci.yml">
      <img src="https://github.com/TafsirFaiyaz/pdf-merger/actions/workflows/ci.yml/badge.svg" alt="CI status" />
    </a>
    <img src="https://img.shields.io/badge/node-20%2B-3c873a" alt="Node 20+" />
    <img src="https://img.shields.io/badge/license-MIT-ff5d6c" alt="MIT license" />
    <img src="https://img.shields.io/badge/PRs-welcome-bb6cff" alt="PRs welcome" />
  </p>
</div>

![PDF Merger interface](docs/screenshot.png)

PDF Merger is a local-first web app for combining PDFs and Word documents. Drop your files,
drag them into the sequence you want, optionally pick page ranges, and download one clean PDF.
No accounts, no cloud storage, no uploading your documents to a third-party service.

### Why this one?

- **Word files are first-class.** Upload `.docx` (and `.doc` with LibreOffice) without converting them yourself first.
- **You control the order.** Drag rows or use the arrow buttons; the merged PDF follows the list exactly.
- **Fine-grained page selection.** Merge only the pages you need, per document, with ranges like `1-3, 7, 10-`.
- **Private by default.** Everything runs on your machine. Temporary files are deleted automatically after two hours.
- **Actually pleasant to use.** Keyboard-friendly controls, light/dark themes, responsive layout and a proper success state.

## Features

- Drag-and-drop upload for PDF, DOCX and DOC files
- Multi-file queue with drag-to-reorder and accessible move-up/move-down buttons
- Optional per-document page ranges
- Optional blank page between documents
- Custom output filename
- Word → PDF conversion using LibreOffice or headless Chromium
- Automatic cleanup of uploaded and converted files
- Responsive dark/light UI built with React and TypeScript
- Upload validation, magic-byte checks and HTML sanitisation for Word content
- Unit and API tests with Vitest and Supertest
- Docker image with Chromium included

## Quick start

**Requirements:** Node.js 20 or newer. For Word files, you also need one of:

- [LibreOffice](https://www.libreoffice.org/) (best fidelity; also supports legacy `.doc`)
- Google Chrome, Microsoft Edge, Chromium or Brave (used headlessly for `.docx`)
- A Playwright-managed Chromium install

PDF-only merging works without any of them.

```bash
git clone https://github.com/TafsirFaiyaz/pdf-merger.git
cd pdf-merger
npm install
npm run dev
```

Open **http://localhost:5173**. The Vite dev server proxies API requests to Express on port 3000.

### Production mode

```bash
npm run build
npm start
```

Open **http://localhost:3000**. Express serves the built React app and the API from the same origin.

## How to use it

1. **Add documents.** Drop files onto the upload area or click to browse. Each file is uploaded and, if it is a Word document, converted to PDF server-side.
2. **Put them in order.** Drag the numbered handle on the left of a row, or use the up/down arrow buttons. The merge follows the visible order, top to bottom.
3. **Choose pages (optional).** Leave the page field blank for the whole document, or enter a range such as `1-3, 5, 8-`.
4. **Merge.** Optionally add blank pages between documents, set an output name, and click **Merge documents**. The PDF downloads automatically and a summary dialog lets you download it again.

### Page range syntax

| Input | Pages included |
| --- | --- |
| *(blank)* or `all` | Every page |
| `3` | Page 3 |
| `2-5` | Pages 2, 3, 4 and 5 |
| `4-` | Page 4 through the last page |
| `-3` | Pages 1, 2 and 3 |
| `1-3, 7, 10-` | Pages 1–3, 7, and 10 through the end |

Ranges are validated against each document, de-duplicated, and applied in the order written. An invalid range returns a clear error naming the file.

## Word conversion

The server picks the best available converter automatically:

1. **LibreOffice** — used when `soffice` is installed. Highest fidelity and supports `.doc`.
2. **Headless Chromium** — used for `.docx` when Chrome, Edge, Chromium, Brave or a Playwright browser is available. The DOCX is converted to sanitized HTML with Mammoth, then printed to PDF by the browser.
3. **Unavailable** — PDFs still merge normally, and the UI shows a notice.

You can force a binary with `CHROME_PATH` or `SOFFICE_PATH`, or point data storage elsewhere with `PDF_MERGER_DATA_DIR`.

```bash
# macOS / Linux example
CHROME_PATH=/usr/bin/chromium npm start

# Windows PowerShell example
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"; npm start
```

Copy [`.env.example`](.env.example) to `.env` to keep these settings in one place.

> **Legacy `.doc` files:** Mammoth only understands `.docx`. Install LibreOffice to convert `.doc`, or re-save the document as `.docx`.

## Docker

The included image installs Chromium, so Word conversion works out of the box.

```bash
docker compose up --build
```

Open **http://localhost:3000**.

Or build and run directly:

```bash
docker build -t pdf-merger .
docker run --rm -p 3000:3000 pdf-merger
```

To use LibreOffice inside the container, extend the image or run the app on a host that has LibreOffice installed.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Express server port |
| `CHROME_PATH` | auto-detected | Browser binary for Word → PDF rendering |
| `SOFFICE_PATH` | auto-detected | LibreOffice binary (takes priority when present) |
| `PDF_MERGER_DATA_DIR` | `./.data` | Temporary upload/conversion storage |

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status, upload limits and detected Word engine |
| `POST` | `/api/files` | Multipart upload with a single `file` field; returns file metadata |
| `DELETE` | `/api/files/:id` | Delete an uploaded document immediately |
| `POST` | `/api/merge` | Merge ordered documents and return the PDF |

`POST /api/merge` request body:

```json
{
  "files": [
    { "id": "c6b6…", "pages": "1-3" },
    { "id": "8f2a…", "pages": "" }
  ],
  "outputName": "combined-report.pdf",
  "blankPageBetween": false
}
```

The response includes `X-Merged-Files`, `X-Merged-Pages` and `X-Merge-Time` headers, plus a
`Content-Disposition` filename. Uploads are held in memory as metadata and on disk as files;
they expire after **2 hours**.

## Project structure

```text
pdf-merger/
├── client/
│   ├── public/favicon.svg
│   └── src/
│       ├── components/       # Header, dropzone, file rows, merge panel, dialogs
│       ├── hooks/useTheme.ts # Persisted light/dark theme
│       ├── lib/files.ts      # Formatting, file helpers, download helper
│       ├── api.ts            # Upload, merge and delete API client
│       ├── App.tsx           # Queue state and merge workflow
│       ├── styles.css        # Design tokens and responsive UI
│       └── types.ts
├── server/
│   ├── app.js                # Express app, routes and error handling
│   ├── index.js              # Startup and cleanup timer
│   └── lib/
│       ├── browser.js        # Chrome/Edge/LibreOffice discovery
│       ├── cleanup.js        # Orphaned-file sweeper
│       ├── filenames.js      # Safe names and magic-byte checks
│       ├── pageRanges.js     # Page selection parser
│       ├── pdf.js            # pdf-lib merge engine
│       ├── store.js          # In-memory upload index
│       ├── upload.js         # Multer configuration
│       └── wordConverter.js  # Word → PDF pipeline
├── tests/                    # Vitest unit + Supertest API tests
├── docs/                     # Screenshots
├── Dockerfile
├── docker-compose.yml
└── vite.config.ts
```

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Run Express and Vite together with hot reload |
| `npm run dev:server` | Run only the API with `node --watch` |
| `npm run dev:client` | Run only the Vite client |
| `npm run build` | Type-check the client and build to `dist/` |
| `npm start` | Serve the built app and API on port 3000 |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run tests in watch mode |

The test suite covers page-range parsing, filename sanitisation, PDF merging (including page order and blank pages), Word HTML sanitisation, and the upload/merge API.

```text
Test Files  5 passed (5)
Tests       27 passed (27)
```

## Limits and privacy

- Up to **20 documents** per merge
- Up to **60 MB** per file
- Uploads, conversions and merged output stay on the machine running the server
- Word conversion happens locally; no document content is sent to a third party
- Temporary files are deleted after **2 hours**, with a cleanup sweep every 15 minutes and on startup

This project is designed to run locally or on a trusted network. If you expose it publicly, add authentication, rate limiting and HTTPS first.

## Tech stack

**Client:** React 19, TypeScript, Vite, Lucide icons, self-hosted Inter and Space Grotesk fonts  
**Server:** Node.js, Express 5, Multer, `pdf-lib`, Mammoth, `sanitize-html`  
**Conversion:** LibreOffice or headless Chromium  
**Testing:** Vitest, Supertest  
**Deployment:** Docker with Chromium

## Contributing

Issues and pull requests are welcome. Fork the repo, create a branch, make your change, run
`npm run build && npm test`, and open a PR. Please keep the existing code style and add tests for
behaviour changes.

## License

[MIT](LICENSE) © 2026 [Tafsir Ahmed Faiyaz](https://github.com/TafsirFaiyaz)
