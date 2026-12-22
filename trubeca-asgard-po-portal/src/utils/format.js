export function formatINR(value) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export function formatINRCompact(value) {
  const num = Number(value) || 0;
  if (Math.abs(num) >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
  if (Math.abs(num) >= 100000) return `₹${(num / 100000).toFixed(2)} L`;
  if (Math.abs(num) >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
  return `₹${num.toFixed(0)}`;
}

export function formatNumberIN(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '0';
  return new Intl.NumberFormat('en-IN').format(Number(value));
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function generateNextPONumber(pos, company = 'trubeca') {
  const year = new Date().getFullYear();
  const tag = company === 'asgard' ? 'ASG' : 'PO';
  const prefix = `${tag}-${year}-`;
  let maxNum = 0;
  for (const po of pos) {
    if (po.poNumber && po.poNumber.startsWith(prefix)) {
      const n = parseInt(po.poNumber.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export function getEffectivePOValue(po) {
  if (
    (po.status === 'Received' || po.status === 'Partially Received') &&
    po.finalBillValue !== null &&
    po.finalBillValue !== undefined &&
    po.finalBillValue !== ''
  ) {
    return Number(po.finalBillValue) || 0;
  }
  return Number(po.totalValue) || 0;
}

export function getPaymentStatus(billTotal, amountPaid) {
  const total = Number(billTotal) || 0;
  const paid = Number(amountPaid) || 0;
  if (paid <= 0) return 'Unpaid';
  if (total > 0 && paid >= total - 0.01) return 'Paid';
  return 'Partial';
}

export const STATUS_COLORS = {
  Ordered: 'bg-sky-100 text-sky-800 border-sky-200',
  Shipped: 'bg-amber-100 text-amber-800 border-amber-200',
  'Partially Received': 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Received: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const PAYMENT_COLORS = {
  Unpaid: 'bg-rose-50 text-rose-700 border-rose-200',
  Partial: 'bg-amber-50 text-amber-700 border-amber-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};
