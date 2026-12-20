import { Link } from 'react-router-dom';
import { IndianRupee, Package, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '../components/ui/PageHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import ChartCard from '../components/ui/ChartCard.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import useFetch from '../hooks/useFetch.js';
import * as dashboardService from '../services/dashboardService.js';
import * as inventoryService from '../services/inventoryService.js';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/format.js';

const PIE_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'];

const shortDate = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

export default function Reports() {
  const { data, loading, error, reload } = useFetch(async () => {
    const [stats, dist, lowStock, mostUpdated, trend, history] = await Promise.all([
      dashboardService.getStats(),
      dashboardService.getCategoryDistribution(),
      dashboardService.getLowStock(),
      dashboardService.getMostUpdated(5),
      dashboardService.getMovementTrend(14),
      inventoryService.getTransactions({ limit: 8 }),
    ]);
    return {
      stats,
      categories: dist.categories,
      lowStock: lowStock.products,
      mostUpdated: mostUpdated.products,
      trend: trend.trend,
      history: history.transactions,
    };
  }, []);

  if (loading && !data) return <Spinner label="Building reports..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { stats, categories, lowStock, mostUpdated, trend, history } = data;

  return (
    <>
      <PageHeader title="Reports & Analytics" description="Inventory value, distribution and stock movement insights" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total inventory value" value={formatCurrency(stats.inventoryValue)} icon={IndianRupee} tone="emerald" hint="Units × purchase price" />
        <StatCard label="Potential sales value" value={formatCurrency(stats.potentialRevenue)} icon={TrendingUp} tone="indigo" hint="Units × selling price" />
        <StatCard label="Products tracked" value={formatNumber(stats.totalProducts)} icon={Package} tone="sky" hint={`${formatNumber(stats.totalStock)} units in total`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard title="Product category distribution" subtitle="Number of products per category">
          {categories.length === 0 ? (
            <EmptyState title="No data" description="Add products to see the distribution." />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categories} dataKey="products" nameKey="category" outerRadius={95} paddingAngle={2}>
                    {categories.map((c, i) => (
                      <Cell key={c.category} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, name) => [`${v} product(s)`, name]} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Stock movement (last 14 days)" subtitle="Units received vs. units sold/removed">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip labelFormatter={shortDate} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="stockIn" name="Stock in" stroke="#10b981" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="stockOut" name="Stock out" stroke="#f97316" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Most frequently updated products" subtitle="Number of stock movements recorded">
          {mostUpdated.length === 0 ? (
            <EmptyState title="No movements yet" description="Record stock in/out to see this report." />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mostUpdated} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="productName" width={130} tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: '#f1f5f9' }} formatter={(v) => [v, 'Updates']} />
                  <Bar dataKey="updates" fill="#4f46e5" radius={[0, 4, 4, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Inventory value by category" subtitle="Units × purchase price">
          {categories.length === 0 ? (
            <EmptyState title="No data" description="Add products to see this report." />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                  <Tooltip cursor={{ fill: '#f1f5f9' }} formatter={(v) => [formatCurrency(v), 'Value']} />
                  <Bar dataKey="inventoryValue" fill="#0ea5e9" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Low-stock product report</h2>
            <Link to="/alerts" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
              Open alerts
            </Link>
          </div>
          {lowStock.length === 0 ? (
            <EmptyState title="Nothing to restock" description="All products are above their minimum level." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="th">Product</th>
                    <th className="th text-right">Qty</th>
                    <th className="th text-right">Min</th>
                    <th className="th">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lowStock.slice(0, 8).map((p) => (
                    <tr key={p._id}>
                      <td className="td font-medium text-slate-900">{p.name}</td>
                      <td className="td text-right">{p.quantity}</td>
                      <td className="td text-right text-slate-500">{p.minimumStock}</td>
                      <td className="td">
                        <StatusBadge status={p.stockStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {lowStock.length > 8 && (
                <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
                  Showing 8 of {lowStock.length}. See all on the alerts page.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Latest stock movements</h2>
            <Link to="/inventory" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
              Full history
            </Link>
          </div>
          {history.length === 0 ? (
            <EmptyState title="No movements yet" />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="th">Date</th>
                    <th className="th">Product</th>
                    <th className="th">Type</th>
                    <th className="th text-right">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((t) => (
                    <tr key={t._id}>
                      <td className="td whitespace-nowrap text-slate-500">{formatDateTime(t.date)}</td>
                      <td className="td font-medium text-slate-900">{t.productName}</td>
                      <td className="td">{t.type === 'STOCK_IN' ? 'Stock in' : 'Stock out'}</td>
                      <td className={`td text-right font-semibold ${t.type === 'STOCK_IN' ? 'text-emerald-600' : 'text-orange-600'}`}>
                        {t.type === 'STOCK_IN' ? '+' : '-'}
                        {t.quantity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
