import { Outlet } from 'react-router-dom';
import { PackageCheck, BellRing, LineChart } from 'lucide-react';
import Logo from '../components/Logo.jsx';

const POINTS = [
  { icon: PackageCheck, text: 'Track every product and stock movement in one place' },
  { icon: BellRing, text: 'Get alerted before items run out' },
  { icon: LineChart, text: 'See inventory value and trends at a glance' },
];

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen">
      {/* Brand panel (desktop only) */}
      <div className="hidden w-1/2 flex-col justify-between bg-navy-900 p-12 lg:flex">
        <Logo dark />
        <div>
          <h2 className="text-3xl font-semibold leading-tight text-white">
            Smart inventory management for growing businesses.
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-slate-300">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-700">
                  <Icon className="h-5 w-5 text-indigo-300" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-slate-400">StockWise - Inventory & Stock Management</p>
      </div>

      {/* Form panel */}
      <div className="flex w-full flex-col items-center justify-center px-4 py-10 sm:px-8 lg:w-1/2">
        <div className="mb-8 lg:hidden">
          <Logo />
        </div>
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
