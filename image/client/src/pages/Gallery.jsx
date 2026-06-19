import { useEffect, useState, useCallback } from 'react';
import api from '../api';

const STATUSES = ['needs_review', 'keep', 'reject'];

function StatusBadge({ status }) {
  const cls = status === 'keep'
    ? 'bg-emerald-100 text-emerald-700'
    : status === 'reject'
    ? 'bg-rose-100 text-rose-700'
    : 'bg-amber-100 text-amber-700';
  return <span className={`text-xs px-2 py-0.5 rounded ${cls}`}>{status}</span>;
}

function ImageCard({ img, selected, onToggle, onUpdate }) {
  const [local, setLocal] = useState({ status: img.status, notes: img.notes || '', tags: img.tags || '' });

  function save(patch) {
    const next = { ...local, ...patch };
    setLocal(next);
    onUpdate(img.id, next);
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
      <div className="relative bg-slate-100 aspect-square">
        <img src={img.file_path} alt={img.filename} className="object-cover w-full h-full" />
        <input
          type="checkbox" checked={selected} onChange={onToggle}
          className="absolute top-2 left-2 w-5 h-5"
        />
        {img.duplicate ? (
          <span className="absolute top-2 right-2 bg-violet-600 text-white text-xs px-2 py-0.5 rounded">DUPLICATE</span>
        ) : null}
      </div>
      <div className="p-3 space-y-2 text-sm">
        <div className="font-medium truncate" title={img.filename}>{img.filename}</div>
        <div className="text-xs text-slate-500">
          {img.file_type?.toUpperCase()} · {Math.round((img.file_size || 0) / 1024)} KB
        </div>
        {img.source_url && (
          <a href={img.source_url} target="_blank" rel="noreferrer"
            className="text-xs text-blue-600 truncate block">{img.source_url}</a>
        )}
        <div className="flex items-center gap-2">
          <StatusBadge status={local.status} />
          <select
            value={local.status}
            onChange={e => save({ status: e.target.value })}
            className="ml-auto text-xs border border-slate-300 rounded px-1 py-0.5"
          >
            {STATUSES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <input
          value={local.tags}
          onChange={e => setLocal({ ...local, tags: e.target.value })}
          onBlur={e => save({ tags: e.target.value })}
          placeholder="tags (comma separated)"
          className="w-full text-xs border border-slate-300 rounded px-2 py-1"
        />
        <textarea
          value={local.notes}
          onChange={e => setLocal({ ...local, notes: e.target.value })}
          onBlur={e => save({ notes: e.target.value })}
          placeholder="notes"
          className="w-full text-xs border border-slate-300 rounded px-2 py-1 h-14 resize-none"
        />
      </div>
    </div>
  );
}

export default function Gallery() {
  const [images, setImages] = useState([]);
  const [filter, setFilter] = useState({ status: '', duplicate: '', q: '' });
  const [selected, setSelected] = useState(new Set());

  const load = useCallback(async () => {
    const params = {};
    if (filter.status) params.status = filter.status;
    if (filter.duplicate) params.duplicate = filter.duplicate;
    if (filter.q) params.q = filter.q;
    const r = await api.get('/images', { params });
    setImages(r.data);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  function toggle(id) {
    setSelected(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  async function update(id, patch) {
    await api.put(`/images/${id}`, patch);
  }

  async function batch(status) {
    if (!selected.size) return;
    await api.post('/batch', { ids: [...selected], status });
    setSelected(new Set());
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold mr-auto">Gallery Review</h1>
        <input
          placeholder="search…" value={filter.q}
          onChange={e => setFilter({ ...filter, q: e.target.value })}
          className="border border-slate-300 rounded px-2 py-1 text-sm"
        />
        <select value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })}
          className="border border-slate-300 rounded px-2 py-1 text-sm">
          <option value="">All statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filter.duplicate} onChange={e => setFilter({ ...filter, duplicate: e.target.value })}
          className="border border-slate-300 rounded px-2 py-1 text-sm">
          <option value="">All</option>
          <option value="1">Duplicates only</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-lg p-3">
        <div className="text-sm text-slate-600 mr-2">Selected: {selected.size}</div>
        <button onClick={() => batch('keep')} className="px-3 py-1 text-sm bg-emerald-600 text-white rounded">Mark Keep</button>
        <button onClick={() => batch('reject')} className="px-3 py-1 text-sm bg-rose-600 text-white rounded">Mark Reject</button>
        <button onClick={() => batch('needs_review')} className="px-3 py-1 text-sm bg-amber-600 text-white rounded">Mark Needs Review</button>
        <button onClick={() => setSelected(new Set(images.map(i => i.id)))} className="px-3 py-1 text-sm border rounded">Select all</button>
        <button onClick={() => setSelected(new Set())} className="px-3 py-1 text-sm border rounded">Clear</button>
        <a href="/api/export/zip" className="ml-auto px-3 py-1 text-sm bg-violet-600 text-white rounded">Export Keep ZIP</a>
      </div>

      {images.length === 0 ? (
        <div className="text-slate-500 text-center py-12 bg-white border border-slate-200 rounded-lg">
          No images yet. Use Import or Collect to add some.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {images.map(img => (
            <ImageCard key={img.id} img={img} selected={selected.has(img.id)}
              onToggle={() => toggle(img.id)} onUpdate={update} />
          ))}
        </div>
      )}
    </div>
  );
}
