import { Link } from 'react-router-dom';
import {
  Package,
  Boxes,
  IndianRupee,
  AlertTriangle,
  PackageX,
  ArrowDownLeft,
  ArrowUpRight,
  PackagePlus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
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
import Spinner from '../components/ui/Spinner.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Button from '../components/ui/Button.jsx';
import useFetch from '../hooks/useFetch.js';
import * as dashboardService from '../services/dashboardService.js';
import { formatCurrency, formatNumber, STATUS_META, timeAgo } from '../utils/format.js';

export default function Dashboard() {
  const { data, loading, error, reload } = useFetch(async () => {
    const [stats, dist, activity] = await Promise.all([
      dashboardService.getStats(),
      dashboardService.getCategoryDistribution(),
      dashboardService.getRecentActivity(8),
    ]);
    return { stats, categories: dist.categories, activity: activity.activity };
  }, []);

  if (loading && !data) return <Spinner label="Loading dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { stats, categories, activity } = data;

  if (stats.totalProducts === 0) {
    return (
      <>
        <PageHeader title="Dashboard" description="Overview of your inventory" />
        <div className="card">
          <EmptyState
            icon={PackagePlus}
            title="No products yet"
            description="Add your first product to start tracking stock levels and inventory value."
            action={
              <Link to="/products">
                <Button>Add a product</Button>
              </Link>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Dashboard" description="Overview of your inventory" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total products" value={formatNumber(stats.totalProducts)} icon={Package} tone="indigo" />
        <StatCard label="Total stock" value={formatNumber(stats.totalStock)} icon={Boxes} tone="sky" hint="Units on hand" />
        <StatCard label="Inventory value" value={formatCurrency(stats.inventoryValue)} icon={IndianRupee} tone="emerald" hint="At purchase price" />
        <StatCard label="Low stock" value={formatNumber(stats.lowStockCount)} icon={AlertTriangle} tone="amber" hint="At or below minimum" />
        <StatCard label="Out of stock" value={formatNumber(stats.outOfStockCount)} icon={PackageX} tone="red" hint="Quantity is zero" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <ChartCard title="Inventory distribution" subtitle="Inventory value by category" className="lg:col-span-3">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  formatter={(value) => [formatCurrency(value), 'Inventory value']}
                />
                <Bar dataKey="inventoryValue" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Stock status" subtitle="Products by availability" className="lg:col-span-2">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.statusBreakdown}
                  dataKey="count"
                  nameKey="label"
                  innerRadius={60}
                  outerRadius={92}
                  paddingAngle={2}
                >
                  {stats.statusBreakdown.map((s) => (
                    <Cell key={s.status} fill={STATUS_META[s.status].color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value, name) => [`${value} product(s)`, name]} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="card mt-6">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Recent inventory activity</h2>
          <Link to="/inventory" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            View all
          </Link>
        </div>
        {activity.length === 0 ? (
          <EmptyState title="No activity yet" description="Stock movements will appear here." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {activity.map((t) => {
              const isIn = t.type === 'STOCK_IN';
              const Icon = isIn ? ArrowDownLeft : ArrowUpRight;
              return (
                <li key={t._id} className="flex items-center gap-3 px-5 py-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${isIn ? 'bg-emerald-50 text-emerald-600' : 'bg-orange-50 text-orange-600'}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{t.productName}</p>
                    <p className="text-xs text-slate-500">
                      {isIn ? 'Stock in' : 'Stock out'} · {t.user?.name || 'Unknown user'} · {timeAgo(t.date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${isIn ? 'text-emerald-600' : 'text-orange-600'}`}>
                      {isIn ? '+' : '-'}
                      {t.quantity}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t.previousQuantity} → {t.updatedQuantity}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
