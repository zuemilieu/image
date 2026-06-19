import { useEffect, useState } from 'react';
import api from '../api';

export default function Logs() {
  const [logs, setLogs] = useState([]);
  useEffect(() => { api.get('/logs').then(r => setLogs(r.data)); }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Activity Logs</h1>
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="px-3 py-2">Time</th>
              <th className="px-3 py-2">Action</th>
              <th className="px-3 py-2">Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.map(l => (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="px-3 py-2 whitespace-nowrap text-slate-500">{l.created_at}</td>
                <td className="px-3 py-2 font-medium">{l.action}</td>
                <td className="px-3 py-2 font-mono text-xs text-slate-600">{l.details}</td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr><td colSpan={3} className="px-3 py-6 text-center text-slate-500">No activity yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
