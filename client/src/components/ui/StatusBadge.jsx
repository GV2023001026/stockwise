import { STATUS_META } from '../../utils/format.js';

export default function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.IN_STOCK;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.badge}`}
    >
      {meta.label}
    </span>
  );
}
