const currencyFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});
const numberFmt = new Intl.NumberFormat('en-IN');

export const formatCurrency = (n) => currencyFmt.format(Number(n) || 0);
export const formatNumber = (n) => numberFmt.format(Number(n) || 0);

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

export const formatDateTime = (d) =>
  d
    ? new Date(d).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

export const timeAgo = (d) => {
  const seconds = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const units = [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [name, size] of units) {
    if (seconds >= size) {
      const value = Math.floor(seconds / size);
      return `${value} ${name}${value > 1 ? 's' : ''} ago`;
    }
  }
  return 'just now';
};

// Display metadata for the three computed stock statuses (colors reused by badges & charts)
export const STATUS_META = {
  IN_STOCK: { label: 'In stock', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', color: '#10b981' },
  LOW_STOCK: { label: 'Low stock', badge: 'bg-amber-50 text-amber-700 ring-amber-600/20', color: '#f59e0b' },
  OUT_OF_STOCK: { label: 'Out of stock', badge: 'bg-red-50 text-red-700 ring-red-600/20', color: '#ef4444' },
};
