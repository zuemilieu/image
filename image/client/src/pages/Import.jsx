import { useRef, useState } from 'react';
import api from '../api';

export default function Import() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const filesRef = useRef();
  const folderRef = useRef();
  const zipRef = useRef();

  async function uploadFiles(files) {
    if (!files || !files.length) return;
    setBusy(true); setResult(null);
    const fd = new FormData();
    for (const f of files) fd.append('images', f);
    try {
      const r = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(r.data);
    } finally { setBusy(false); }
  }

  async function uploadZip(file) {
    if (!file) return;
    setBusy(true); setResult(null);
    const fd = new FormData();
    fd.append('zip', file);
    try {
      const r = await api.post('/upload-zip', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(r.data);
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Import Images</h1>

      <section className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="font-semibold mb-2">Multiple Image Upload</h2>
        <p className="text-sm text-slate-500 mb-3">Accepted: jpg, jpeg, png, webp.</p>
        <input ref={filesRef} type="file" multiple accept=".jpg,.jpeg,.png,.webp" />
        <div className="mt-3">
          <button onClick={() => uploadFiles(filesRef.current.files)} disabled={busy}
            className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm disabled:opacity-50">
            Upload Files
          </button>
        </div>
      </section>

      <section className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="font-semibold mb-2">Folder Upload</h2>
        <p className="text-sm text-slate-500 mb-3">Pick a local folder; all images inside will be uploaded.</p>
        <input ref={folderRef} type="file" webkitdirectory="" directory="" multiple />
        <div className="mt-3">
          <button onClick={() => uploadFiles(folderRef.current.files)} disabled={busy}
            className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm disabled:opacity-50">
            Upload Folder
          </button>
        </div>
      </section>

      <section className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="font-semibold mb-2">ZIP Upload</h2>
        <input ref={zipRef} type="file" accept=".zip" />
        <div className="mt-3">
          <button onClick={() => uploadZip(zipRef.current.files[0])} disabled={busy}
            className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm disabled:opacity-50">
            Upload ZIP
          </button>
        </div>
      </section>

      {busy && <div className="text-slate-600">Uploading…</div>}
      {result && (
        <pre className="bg-slate-900 text-emerald-300 rounded-md p-4 text-xs overflow-auto max-h-80">
{JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}
