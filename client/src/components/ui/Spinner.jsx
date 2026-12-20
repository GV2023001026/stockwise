import { Loader2 } from 'lucide-react';

export default function Spinner({ fullPage = false, label = 'Loading...', className = '' }) {
  const spinner = (
    <div className={`flex flex-col items-center justify-center gap-2 text-slate-500 ${className}`} role="status">
      <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
  if (fullPage) return <div className="flex min-h-screen items-center justify-center">{spinner}</div>;
  return <div className="flex justify-center py-16">{spinner}</div>;
}
