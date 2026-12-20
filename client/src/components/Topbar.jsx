import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, Search } from 'lucide-react';
import Logo from './Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import * as dashboardService from '../services/dashboardService.js';

export default function Topbar({ onMenuClick }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [alertCount, setAlertCount] = useState(0);

  // Notification indicator: number of products needing restock. Refreshed on every page change.
  useEffect(() => {
    let cancelled = false;
    dashboardService
      .getStats()
      .then((s) => !cancelled && setAlertCount(s.lowStockCount + s.outOfStockCount))
      .catch(() => {}); // indicator is non-critical; ignore failures
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
  };

  const initial = user?.name?.charAt(0).toUpperCase() || '?';

  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-16 border-b border-slate-200 bg-white">
      {/* Logo block: dark on desktop so it visually joins the sidebar */}
      <div className="hidden w-64 shrink-0 items-center bg-navy-900 px-5 lg:flex">
        <Logo dark />
      </div>

      <div className="flex flex-1 items-center gap-3 px-4 sm:px-6">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="lg:hidden">
          <Logo />
        </div>

        <form onSubmit={handleSearch} className="ml-auto hidden max-w-md flex-1 sm:ml-0 sm:block" role="search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products by name or SKU..."
              className="input pl-9"
              aria-label="Search products"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <Link
            to="/alerts"
            className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label={`Low stock alerts: ${alertCount}`}
          >
            <Bell className="h-5 w-5" />
            {alertCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                {alertCount > 99 ? '99+' : alertCount}
              </span>
            )}
          </Link>

          <Link to="/settings" className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-slate-100">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
              {initial}
            </div>
            <div className="hidden text-left md:block">
              <p className="text-sm font-medium leading-tight text-slate-900">{user?.name}</p>
              <p className="text-xs leading-tight text-slate-500">{user?.email}</p>
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
}
