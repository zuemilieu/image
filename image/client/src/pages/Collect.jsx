import { useRef, useState } from 'react';
import api from '../api';

export default function Collect() {
  const [urls, setUrls] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const csvRef = useRef();
  const htmlRef = useRef();

  async function importUrls() {
    setBusy(true); setResult(null);
    const list = urls.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    try {
      const r = await api.post('/import-urls', { urls: list });
      setResult(r.data);
    } finally { setBusy(false); }
  }

  async function importCsv(file) {
    if (!file) return;
    setBusy(true); setResult(null);
    const fd = new FormData(); fd.append('csv', file);
    try {
      const r = await api.post('/import-csv', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(r.data);
    } finally { setBusy(false); }
  }

  async function importHtml(file) {
    if (!file) return;
    setBusy(true); setResult(null);
    const fd = new FormData(); fd.append('html', file);
    try {
      const r = await api.post('/import-html', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(r.data);
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Collect Images</h1>
      <p className="text-sm text-slate-500">
        Note: this tool only downloads publicly accessible image URLs. It does not bypass authentication,
        paywalls, or robots.txt, and does not crawl websites.
      </p>

      <section className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="font-semibold mb-2">Import from URL list</h2>
        <textarea
          value={urls} onChange={e => setUrls(e.target.value)}
          placeholder={"https://example.com/a.jpg\nhttps://example.com/b.jpg"}
          className="w-full h-32 border border-slate-300 rounded-md p-2 text-sm font-mono"
        />
        <div className="mt-3">
          <button onClick={importUrls} disabled={busy}
            className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm disabled:opacity-50">
            Download &amp; Import
          </button>
        </div>
      </section>

      <section className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="font-semibold mb-2">Import from CSV</h2>
        <p className="text-sm text-slate-500 mb-2">CSV must contain an <code>image_url</code> column.</p>
        <input ref={csvRef} type="file" accept=".csv" />
        <div className="mt-3">
          <button onClick={() => importCsv(csvRef.current.files[0])} disabled={busy}
            className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm disabled:opacity-50">
            Import CSV
          </button>
        </div>
      </section>

      <section className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="font-semibold mb-2">Import from HTML file</h2>
        <p className="text-sm text-slate-500 mb-2">All <code>&lt;img src="..."&gt;</code> URLs will be downloaded.</p>
        <input ref={htmlRef} type="file" accept=".html,.htm" />
        <div className="mt-3">
          <button onClick={() => importHtml(htmlRef.current.files[0])} disabled={busy}
            className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm disabled:opacity-50">
            Import HTML
          </button>
        </div>
      </section>

      {busy && <div className="text-slate-600">Working…</div>}
      {result && (
        <pre className="bg-slate-900 text-emerald-300 rounded-md p-4 text-xs overflow-auto max-h-80">
{JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}
