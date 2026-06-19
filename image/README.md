# Image Dataset Cleaner & Review Tool

A local web app for importing, reviewing, deduplicating, and exporting image datasets.

## Stack
- **Frontend:** React + Vite + Tailwind CSS + React Router
- **Backend:** Node.js + Express
- **Database:** SQLite (`better-sqlite3`)
- **Image processing:** Multer (uploads), Sharp (metadata + perceptual hash), Node `crypto` (SHA-256)
- **Export:** CSV, JSON, ZIP (`archiver`)

## Features
- Import images: multi-file upload, folder upload, ZIP upload
- Collect images: paste URL list, CSV with `image_url` column, HTML file (`<img src>` extraction)
- Gallery review with preview, filename, type, size, source URL, status, duplicate badge
- Per-image: status dropdown (`keep` / `reject` / `needs_review`), tags, notes — auto-saved
- Exact duplicate detection via SHA-256
- Near-duplicate via 8x8 average perceptual hash (stored as `perceptual_hash`)
- Filters: by status, duplicates-only, free-text search on filename/tags/notes
- Batch actions: select many, mark all keep/reject/needs_review
- Activity logs for every action (imports, status/notes/tags changes, exports)
- Exports: JSON, CSV, ZIP of `keep` images (with `metadata.json` inside)
- SQLite persistence — survives restarts

## Installation

```bash
cd image-cleaner
npm install        # installs root + client + server
```

## Running

```bash
npm run dev
```

This starts:
- Backend on `http://localhost:5174`
- Frontend on `http://localhost:5173` (proxies `/api` and `/uploads` to the backend)

Open `http://localhost:5173` in your browser.

### Run separately
```bash
npm run dev --prefix server
npm run dev --prefix client
```

## Database setup
No manual setup. On first run, SQLite creates `server/data/app.db` and the
`images` and `logs` tables automatically.

## Folder structure
```
image-cleaner/
├── package.json          # root: concurrently scripts
├── README.md
├── sample.csv            # sample CSV with image_url column
├── sample-export.json    # sample exported dataset
├── server/
│   ├── package.json
│   ├── index.js          # Express app + all API routes
│   ├── db.js             # SQLite setup + log helper
│   ├── data/             # app.db (auto-created)
│   └── uploads/          # uploaded images (auto-created)
└── client/
    ├── package.json
    ├── vite.config.js    # dev proxy to backend
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── api.js
        ├── index.css
        └── pages/
            ├── Dashboard.jsx
            ├── Import.jsx
            ├── Collect.jsx
            ├── Gallery.jsx
            └── Logs.jsx
```

## API
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/upload` | Multi-file upload (field `images`) |
| POST | `/api/upload-zip` | ZIP upload (field `zip`) |
| POST | `/api/import-urls` | JSON `{ urls: [] }` |
| POST | `/api/import-csv` | CSV upload (field `csv`), column `image_url` |
| POST | `/api/import-html` | HTML upload (field `html`), parses `<img>` |
| GET | `/api/images` | Filters: `?status=`, `?duplicate=1`, `?q=` |
| GET | `/api/images/:id` | One image |
| PUT | `/api/images/:id` | Update `status` / `tags` / `notes` |
| POST | `/api/batch` | `{ ids: [], status }` |
| GET | `/api/export/json` | Download JSON |
| GET | `/api/export/csv` | Download CSV |
| GET | `/api/export/zip` | Download ZIP of `keep` images + metadata.json |
| GET | `/api/logs` | Activity log |
| GET | `/api/stats` | Dashboard counts |

## Sample input
See `sample.csv`:
```
image_url
https://picsum.photos/id/237/400/400
https://picsum.photos/id/238/400/400
```

Sample HTML:
```html
<html><body>
  <img src="https://picsum.photos/id/10/400/400" />
  <img src="https://picsum.photos/id/11/400/400" />
</body></html>
```

## Sample output
See `sample-export.json` for the JSON export shape. CSV export contains the same columns flat.

## Known limitations
- Near-duplicate detection uses an 8x8 average hash; it catches obvious resizes/recompressions but is not as accurate as pHash/dHash.
- Folder upload uses the browser's `webkitdirectory` attribute — supported in Chromium and Firefox.
- URL/HTML import downloads only publicly accessible images. It does NOT bypass authentication, paywalls, or `robots.txt` and does NOT crawl sites.
- Single-process SQLite — fine for local single-user use; not designed for concurrent multi-user write loads.
- Max upload sizes: 50 MB per file, 200 MB per ZIP (configurable in `server/index.js`).
- `sharp` ships native binaries; on first install Node needs network access to fetch the correct prebuild for your platform.
