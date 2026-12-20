import { Boxes } from 'lucide-react';

export default function Logo({ dark = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
        <Boxes className="h-5 w-5 text-white" />
      </div>
      <span className={`text-lg font-semibold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
        StockWise
      </span>
    </div>
  );
}
