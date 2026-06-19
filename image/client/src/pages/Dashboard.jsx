import { useEffect, useState } from 'react';
import api from '../api';
import { Link } from 'react-router-dom';

function Stat({ label, value, color }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-3xl font-bold mt-1 ${color || ''}`}>{value}</div>
    </div>
  );
}

export default function Dashboard() {
  const [s, setS] = useState(null);
  useEffect(() => { api.get('/stats').then(r => setS(r.data)); }, []);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      {s && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Stat label="Total" value={s.total} />
          <Stat label="Keep" value={s.keep} color="text-emerald-600" />
          <Stat label="Reject" value={s.reject} color="text-rose-600" />
          <Stat label="Needs Review" value={s.needs_review} color="text-amber-600" />
          <Stat label="Duplicates" value={s.duplicates} color="text-violet-600" />
        </div>
      )}
      <div className="bg-white rounded-lg border border-slate-200 p-6">
        <h2 className="font-semibold mb-2">Quick Actions</h2>
        <div className="flex flex-wrap gap-2">
          <Link to="/import" className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm">Import Images</Link>
          <Link to="/collect" className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm">Collect from URLs</Link>
          <Link to="/gallery" className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm">Review Gallery</Link>
          <a href="/api/export/json" className="px-4 py-2 bg-emerald-600 text-white rounded-md text-sm">Export JSON</a>
          <a href="/api/export/csv" className="px-4 py-2 bg-emerald-600 text-white rounded-md text-sm">Export CSV</a>
          <a href="/api/export/zip" className="px-4 py-2 bg-violet-600 text-white rounded-md text-sm">Export Keep ZIP</a>
        </div>
      </div>
    </div>
  );
}
