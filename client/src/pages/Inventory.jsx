import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, History } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import useFetch from '../hooks/useFetch.js';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import * as productService from '../services/productService.js';
import * as inventoryService from '../services/inventoryService.js';
import { formatDateTime, formatNumber } from '../utils/format.js';

const PAGE_SIZE = 10;

export default function Inventory() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  // Form state (can be pre-filled from the Low Stock page via ?productId=...&type=...)
  const [productId, setProductId] = useState(searchParams.get('productId') || '');
  const [type, setType] = useState(searchParams.get('type') === 'STOCK_OUT' ? 'STOCK_OUT' : 'STOCK_IN');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // History state
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const productsFetch = useFetch(() => productService.list({ limit: 500, sortBy: 'name', order: 'asc' }), []);
  const history = useFetch(
    () => inventoryService.getTransactions({ type: typeFilter, page, limit: PAGE_SIZE }),
    [typeFilter, page]
  );

  const products = productsFetch.data?.products || [];
  const selected = products.find((p) => p._id === productId);
  const qtyNumber = Number(quantity);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!productId) return setFormError('Please select a product');
    if (!Number.isInteger(qtyNumber) || qtyNumber < 1) return setFormError('Quantity must be a whole number, 1 or greater');
    if (type === 'STOCK_OUT' && selected && qtyNumber > selected.quantity) {
      return setFormError(`Only ${selected.quantity} unit(s) available for "${selected.name}"`);
    }

    setSubmitting(true);
    try {
      const action = type === 'STOCK_IN' ? inventoryService.stockIn : inventoryService.stockOut;
      const result = await action({ productId, quantity: qtyNumber, note: note.trim() });
      toast.success(`${type === 'STOCK_IN' ? 'Stock added' : 'Stock removed'}. ${result.product.name} now has ${result.product.quantity} unit(s).`);
      setQuantity('');
      setNote('');
      productsFetch.reload();
      if (page === 1) history.reload();
      else setPage(1);
    } catch (err) {
      setFormError(getErrorMessage(err)); // e.g. insufficient stock reported by the server
      productsFetch.reload(); // stock may have changed in another tab
    } finally {
      setSubmitting(false);
    }
  };

  const transactions = history.data?.transactions || [];
  const pagination = history.data?.pagination;

  return (
    <>
      <PageHeader title="Inventory" description="Record stock movements and review the full history" />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Movement form */}
        <div className="card h-fit p-5 xl:col-span-1">
          <h2 className="text-sm font-semibold text-slate-900">Record stock movement</h2>

          <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1" role="tablist">
            {[
              { value: 'STOCK_IN', label: 'Stock in', icon: ArrowDownLeft },
              { value: 'STOCK_OUT', label: 'Stock out', icon: ArrowUpRight },
            ].map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={type === value}
                onClick={() => {
                  setType(value);
                  setFormError('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-sm font-medium transition ${
                  type === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {formError}
              </div>
            )}

            <Input
              as="select"
              label="Product"
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              disabled={productsFetch.loading && !productsFetch.data}
            >
              <option value="">{productsFetch.loading && !productsFetch.data ? 'Loading products...' : 'Select a product'}</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </Input>

            {selected && (
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-600">
                  In stock: <strong className="text-slate-900">{formatNumber(selected.quantity)}</strong> · Min:{' '}
                  {formatNumber(selected.minimumStock)}
                </span>
                <StatusBadge status={selected.stockStatus} />
              </div>
            )}

            <Input label="Quantity" required type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 10" />
            <Input
              label="Note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              placeholder={type === 'STOCK_IN' ? 'e.g. Supplier delivery' : 'e.g. Customer order #1042'}
            />

            <Button type="submit" loading={submitting} className="w-full" variant={type === 'STOCK_IN' ? 'primary' : 'danger'}>
              {type === 'STOCK_IN' ? 'Add stock' : 'Remove stock'}
            </Button>
          </form>
        </div>

        {/* History */}
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Transaction history</h2>
            <Input
              as="select"
              aria-label="Filter by movement type"
              className="sm:w-44"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All movements</option>
              <option value="STOCK_IN">Stock in</option>
              <option value="STOCK_OUT">Stock out</option>
            </Input>
          </div>

          {history.loading && !history.data ? (
            <Spinner label="Loading history..." />
          ) : history.error ? (
            <ErrorState message={history.error} onRetry={history.reload} />
          ) : transactions.length === 0 ? (
            <EmptyState icon={History} title="No transactions yet" description="Stock movements you record will appear here." />
          ) : (
            <div className={history.loading ? 'opacity-60 transition-opacity' : ''}>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="th">Date</th>
                      <th className="th">Product</th>
                      <th className="th">Type</th>
                      <th className="th text-right">Qty</th>
                      <th className="th text-right">Before → After</th>
                      <th className="th">By</th>
                      <th className="th hidden 2xl:table-cell">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((t) => {
                      const isIn = t.type === 'STOCK_IN';
                      return (
                        <tr key={t._id} className="hover:bg-slate-50/70">
                          <td className="td whitespace-nowrap text-slate-500">{formatDateTime(t.date)}</td>
                          <td className="td">
                            <p className="font-medium text-slate-900">{t.productName}</p>
                            <p className="text-xs text-slate-500">{t.sku}</p>
                          </td>
                          <td className="td">
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${isIn ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 'bg-orange-50 text-orange-700 ring-orange-600/20'}`}>
                              {isIn ? 'Stock in' : 'Stock out'}
                            </span>
                          </td>
                          <td className={`td text-right font-semibold ${isIn ? 'text-emerald-600' : 'text-orange-600'}`}>
                            {isIn ? '+' : '-'}
                            {t.quantity}
                          </td>
                          <td className="td whitespace-nowrap text-right text-slate-500">
                            {t.previousQuantity} → {t.updatedQuantity}
                          </td>
                          <td className="td">{t.user?.name || '-'}</td>
                          <td className="td hidden max-w-[12rem] truncate 2xl:table-cell">{t.note || '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} limit={pagination.limit} onChange={setPage} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
