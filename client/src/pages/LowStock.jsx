import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, PackageX, PlusCircle } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import useFetch from '../hooks/useFetch.js';
import * as dashboardService from '../services/dashboardService.js';
import { formatNumber } from '../utils/format.js';

export default function LowStock() {
  const { data, loading, error, reload } = useFetch(() => dashboardService.getLowStock(), []);

  if (loading && !data) return <Spinner label="Loading alerts..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const products = data.products;
  const outCount = products.filter((p) => p.stockStatus === 'OUT_OF_STOCK').length;
  const lowCount = products.length - outCount;

  return (
    <>
      <PageHeader title="Low Stock Alerts" description="Products at or below their minimum stock level" />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Low stock" value={formatNumber(lowCount)} icon={AlertTriangle} tone="amber" hint="Running low" />
        <StatCard label="Out of stock" value={formatNumber(outCount)} icon={PackageX} tone="red" hint="Needs immediate restock" />
      </div>

      <div className="card overflow-hidden">
        {products.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="All stocked up" description="No products are at or below their minimum stock level." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th">Product</th>
                  <th className="th text-right">Current qty</th>
                  <th className="th text-right">Minimum</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Suggested reorder</th>
                  <th className="th hidden lg:table-cell">Supplier</th>
                  <th className="th text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="td">
                      <p className="font-medium text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.sku}</p>
                    </td>
                    <td className="td text-right font-semibold text-slate-900">{formatNumber(p.quantity)}</td>
                    <td className="td text-right text-slate-500">{formatNumber(p.minimumStock)}</td>
                    <td className="td">
                      <StatusBadge status={p.stockStatus} />
                    </td>
                    <td className="td text-right font-medium text-indigo-700">+{formatNumber(p.suggestedReorderQty)} units</td>
                    <td className="td hidden lg:table-cell">{p.supplier}</td>
                    <td className="td text-right">
                      <Link to={`/inventory?productId=${p._id}&type=STOCK_IN`}>
                        <Button size="sm" variant="secondary">
                          <PlusCircle className="h-4 w-4" /> Restock
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Suggested reorder quantity restocks a product up to twice its minimum threshold.
      </p>
    </>
  );
}
