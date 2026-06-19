import { Routes, Route, NavLink } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import Import from './pages/Import.jsx';
import Collect from './pages/Collect.jsx';
import Gallery from './pages/Gallery.jsx';
import Logs from './pages/Logs.jsx';

function NavItem({ to, label }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        `px-3 py-2 rounded-md text-sm font-medium ${isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-200'}`
      }
    >
      {label}
    </NavLink>
  );
}

export default function App() {
  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-4">
          <div className="font-bold text-slate-900">🧹 Image Dataset Cleaner</div>
          <nav className="flex gap-1 ml-4">
            <NavItem to="/" label="Dashboard" />
            <NavItem to="/import" label="Import Images" />
            <NavItem to="/collect" label="Collect Images" />
            <NavItem to="/gallery" label="Gallery Review" />
            <NavItem to="/logs" label="Activity Logs" />
          </nav>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/import" element={<Import />} />
          <Route path="/collect" element={<Collect />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/logs" element={<Logs />} />
        </Routes>
      </main>
    </div>
  );
}
