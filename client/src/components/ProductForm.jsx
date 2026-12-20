import { useState } from 'react';
import Input from './ui/Input.jsx';
import Button from './ui/Button.jsx';
import { getErrorMessage, getFieldErrors } from '../services/api.js';

const EMPTY = {
  name: '',
  sku: '',
  category: '',
  description: '',
  purchasePrice: '',
  sellingPrice: '',
  quantity: '0',
  minimumStock: '5',
  supplier: '',
};

/** Client-side validation (the server validates again - never trust only the browser). */
const validate = (v, isEdit) => {
  const e = {};
  if (!v.name.trim()) e.name = 'Product name is required';
  if (!v.sku.trim()) e.sku = 'SKU is required';
  if (!v.category.trim()) e.category = 'Category is required';
  if (!v.supplier.trim()) e.supplier = 'Supplier name is required';
  if (v.description.length > 500) e.description = 'Description cannot exceed 500 characters';

  const money = (key, label) => {
    if (v[key] === '' || Number.isNaN(Number(v[key]))) e[key] = `${label} is required`;
    else if (Number(v[key]) < 0) e[key] = `${label} cannot be negative`;
  };
  money('purchasePrice', 'Purchase price');
  money('sellingPrice', 'Selling price');

  const whole = (key, label) => {
    const n = Number(v[key]);
    if (v[key] === '' || !Number.isInteger(n) || n < 0) e[key] = `${label} must be a whole number, 0 or greater`;
  };
  if (!isEdit) whole('quantity', 'Quantity');
  whole('minimumStock', 'Minimum stock');
  return e;
};

export default function ProductForm({ initial, categories = [], onSubmit, onCancel }) {
  const isEdit = Boolean(initial);
  const [values, setValues] = useState(
    initial
      ? {
          ...EMPTY,
          ...initial,
          purchasePrice: String(initial.purchasePrice),
          sellingPrice: String(initial.sellingPrice),
          quantity: String(initial.quantity),
          minimumStock: String(initial.minimumStock),
        }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const found = validate(values, isEdit);
    setErrors(found);
    if (Object.keys(found).length) return;

    const payload = {
      name: values.name.trim(),
      sku: values.sku.trim(),
      category: values.category.trim(),
      description: values.description.trim(),
      purchasePrice: Number(values.purchasePrice),
      sellingPrice: Number(values.sellingPrice),
      minimumStock: Number(values.minimumStock),
      supplier: values.supplier.trim(),
    };
    if (!isEdit) payload.quantity = Number(values.quantity);

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setErrors(getFieldErrors(err)); // e.g. duplicate SKU -> highlighted on the SKU field
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const lowMargin =
    values.purchasePrice !== '' &&
    values.sellingPrice !== '' &&
    Number(values.sellingPrice) < Number(values.purchasePrice);

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Product name" required value={values.name} onChange={set('name')} error={errors.name} placeholder="e.g. Wireless Mouse" />
        <Input label="SKU" required value={values.sku} onChange={set('sku')} error={errors.sku} placeholder="e.g. ELE-MSE-001" hint="Unique product identifier" />

        <div>
          <Input label="Category" required list="category-options" value={values.category} onChange={set('category')} error={errors.category} placeholder="Select or type a new one" />
          <datalist id="category-options">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <Input label="Supplier" required value={values.supplier} onChange={set('supplier')} error={errors.supplier} placeholder="Supplier name" />

        <Input label="Purchase price (₹)" required type="number" min="0" step="0.01" value={values.purchasePrice} onChange={set('purchasePrice')} error={errors.purchasePrice} />
        <Input label="Selling price (₹)" required type="number" min="0" step="0.01" value={values.sellingPrice} onChange={set('sellingPrice')} error={errors.sellingPrice} hint={lowMargin ? 'Selling price is below purchase price' : undefined} />

        {!isEdit && (
          <Input label="Opening quantity" required type="number" min="0" step="1" value={values.quantity} onChange={set('quantity')} error={errors.quantity} />
        )}
        <Input
          label="Minimum stock threshold"
          required
          type="number"
          min="0"
          step="1"
          value={values.minimumStock}
          onChange={set('minimumStock')}
          error={errors.minimumStock}
          hint="Alert when quantity reaches this level"
        />
      </div>

      <Input
        as="textarea"
        rows={3}
        label="Description"
        className="mt-4"
        value={values.description}
        onChange={set('description')}
        error={errors.description}
        placeholder="Optional details about the product"
      />

      {isEdit && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
          Quantity is changed from the <strong>Inventory</strong> page (Stock In / Stock Out) so every change is recorded.
        </p>
      )}

      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          {isEdit ? 'Save changes' : 'Add product'}
        </Button>
      </div>
    </form>
  );
}
