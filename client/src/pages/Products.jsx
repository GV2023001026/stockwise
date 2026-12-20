import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import Modal from '../components/ui/Modal.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import ProductForm from '../components/ProductForm.jsx';
import useFetch from '../hooks/useFetch.js';
import useDebounce from '../hooks/useDebounce.js';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import * as productService from '../services/productService.js';
import { formatCurrency, formatNumber } from '../utils/format.js';

const PAGE_SIZE = 10;

const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'name:asc', label: 'Name (A-Z)' },
  { value: 'name:desc', label: 'Name (Z-A)' },
  { value: 'price:asc', label: 'Price (low to high)' },
  { value: 'price:desc', label: 'Price (high to low)' },
  { value: 'quantity:asc', label: 'Quantity (low to high)' },
  { value: 'quantity:desc', label: 'Quantity (high to low)' },
];

export default function Products() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('createdAt:desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // The top-bar search box navigates here with ?search=..., so keep the input in sync with the URL.
  const urlSearch = searchParams.get('search') || '';
  useEffect(() => {
    setSearchInput(urlSearch);
    setPage(1);
  }, [urlSearch]);

  const search = useDebounce(searchInput, 400);
  const [sortBy, order] = sort.split(':');

  const { data, loading, error, reload } = useFetch(
    () => productService.list({ search, category, status, sortBy, order, page, limit: PAGE_SIZE }),
    [search, category, status, sort, page]
  );
  const categoriesFetch = useFetch(() => productService.getCategories(), []);

  const products = data?.products || [];
  const pagination = data?.pagination;
  const hasFilters = Boolean(search || category || status);

  const clearFilters = () => {
    setSearchInput('');
    setCategory('');
    setStatus('');
    setPage(1);
  };

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (product) => {
    setEditing(product);
    setFormOpen(true);
  };

  // Called by ProductForm. If the API rejects, the error is thrown and shown inside the form.
  const handleSave = async (payload) => {
    if (editing) {
      await productService.update(editing._id, payload);
      toast.success('Product updated');
    } else {
      await productService.create(payload);
      toast.success('Product added');
    }
    setFormOpen(false);
    categoriesFetch.reload();
    reload();
  };

  const handleDelete = async () => {
    setDeleteBusy(true);
    try {
      await productService.remove(deleting._id);
      toast.success(`"${deleting.name}" deleted`);
      setDeleting(null);
      categoriesFetch.reload();
      if (products.length === 1 && page > 1) setPage(page - 1); // last item on this page
      else reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="Manage your product catalogue"
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add product
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="card mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              className="input pl-9"
              placeholder="Search by name or SKU"
              aria-label="Search products"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Input
            as="select"
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {(categoriesFetch.data?.categories || []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Input>
          <Input
            as="select"
            aria-label="Filter by stock status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All stock statuses</option>
            <option value="IN_STOCK">In stock</option>
            <option value="LOW_STOCK">Low stock</option>
            <option value="OUT_OF_STOCK">Out of stock</option>
          </Input>
          <Input
            as="select"
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Input>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading && !data ? (
          <Spinner label="Loading products..." />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : products.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={Search}
              title="No products match your filters"
              description="Try a different search term or clear the filters."
              action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
            />
          ) : (
            <EmptyState
              icon={Package}
              title="No products yet"
              description="Add your first product to get started."
              action={<Button onClick={openAdd}><Plus className="h-4 w-4" /> Add product</Button>}
            />
          )
        ) : (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="th">Product</th>
                    <th className="th">Category</th>
                    <th className="th text-right">Price</th>
                    <th className="th text-right">Qty</th>
                    <th className="th text-right">Min</th>
                    <th className="th">Status</th>
                    <th className="th hidden xl:table-cell">Supplier</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="td">
                        <p className="font-medium text-slate-900">{p.name}</p>
                        <p className="text-xs text-slate-500">{p.sku}</p>
                      </td>
                      <td className="td">{p.category}</td>
                      <td className="td text-right">
                        {formatCurrency(p.sellingPrice)}
                        <p className="text-xs text-slate-400">Cost {formatCurrency(p.purchasePrice)}</p>
                      </td>
                      <td className="td text-right font-medium text-slate-900">{formatNumber(p.quantity)}</td>
                      <td className="td text-right text-slate-500">{formatNumber(p.minimumStock)}</td>
                      <td className="td">
                        <StatusBadge status={p.stockStatus} />
                      </td>
                      <td className="td hidden xl:table-cell">{p.supplier}</td>
                      <td className="td">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => openEdit(p)}
                            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                            aria-label={`Edit ${p.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleting(p)}
                            className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${p.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={pagination.page} pages={pagination.pages} total={pagination.total} limit={pagination.limit} onChange={setPage} />
          </div>
        )}
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit product' : 'Add product'} size="lg">
        <ProductForm
          key={editing?._id || 'new'}
          initial={editing}
          categories={categoriesFetch.data?.categories}
          onSubmit={handleSave}
          onCancel={() => setFormOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete product"
        message={`Are you sure you want to delete "${deleting?.name}"? This cannot be undone. Its stock history will be kept.`}
        loading={deleteBusy}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
