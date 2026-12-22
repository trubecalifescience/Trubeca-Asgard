import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileDown,
  PackageCheck,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Truck,
  Undo2,
  XCircle,
} from 'lucide-react';
import { getCompanyMeta } from '../config/brand';
import {
  PAYMENT_COLORS,
  STATUS_COLORS,
  formatDate,
  formatINR,
  getEffectivePOValue,
  getPaymentStatus,
} from '../utils/format';

export default function PurchaseOrders({
  workspace,
  pos,
  suppliers,
  onNewPO,
  onEditPO,
  onViewPO,
  onReceivePO,
  onQuickStatus,
  onRevertShip,
  onRevertReceipt,
  onRevertPayment,
  onRevertCancel,
  onDeletePO,
  onDownloadPDF,
  onExportCSV,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('date_desc');
  const isCombined = workspace === 'combined';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = pos.filter((po) => {
      if (isCombined && companyFilter !== 'ALL' && (po.company || 'trubeca') !== companyFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && po.status !== statusFilter) return false;
      if (supplierFilter !== 'ALL' && po.supplierId !== supplierFilter && po.supplierName !== supplierFilter) {
        return false;
      }
      if (!q) return true;
      const itemHit = (po.items || []).some(
        (it) => it.name?.toLowerCase().includes(q) || it.composition?.toLowerCase().includes(q)
      );
      return (
        po.poNumber?.toLowerCase().includes(q) ||
        po.supplierName?.toLowerCase().includes(q) ||
        po.invoiceNumber?.toLowerCase().includes(q) ||
        itemHit
      );
    });

    return list.sort((a, b) => {
      switch (sortBy) {
        case 'date_asc':
          return (a.poDate || '').localeCompare(b.poDate || '');
        case 'value_desc':
          return getEffectivePOValue(b) - getEffectivePOValue(a);
        case 'value_asc':
          return getEffectivePOValue(a) - getEffectivePOValue(b);
        case 'po_asc':
          return (a.poNumber || '').localeCompare(b.poNumber || '');
        case 'delivery_asc':
          return (a.expectedDeliveryDate || '9999').localeCompare(b.expectedDeliveryDate || '9999');
        default:
          return (b.poDate || '').localeCompare(a.poDate || '') || (b.poNumber || '').localeCompare(a.poNumber || '');
      }
    });
  }, [pos, isCombined, companyFilter, search, statusFilter, supplierFilter, sortBy]);

  const meta = getCompanyMeta(workspace);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Purchase Orders</h2>
          <p className="text-xs text-slate-500">
            Separate revert buttons let you undo Shipping, Receipt, Payment, or Cancellation independently.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onNewPO}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r ${meta.buttonGradient} px-4 py-2 text-sm font-semibold text-white shadow-sm`}
          >
            <Plus className="h-4 w-4" />
            New Purchase Order
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-12">
        <div className={`relative ${isCombined ? 'md:col-span-3' : 'md:col-span-4'}`}>
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search PO #, supplier, medicine..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
        {isCombined && (
          <div className="md:col-span-2">
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="ALL">Both Companies</option>
              <option value="trubeca">Trubeca™</option>
              <option value="asgard">Asgard</option>
            </select>
          </div>
        )}
        <div className={isCombined ? 'md:col-span-2' : 'md:col-span-3'}>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Ordered">Ordered</option>
            <option value="Shipped">Shipped</option>
            <option value="Partially Received">Partially Received</option>
            <option value="Received">Received</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="ALL">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="relative md:col-span-2">
          <ArrowUpDown className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-2 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="date_desc">Date: Newest</option>
            <option value="date_asc">Date: Oldest</option>
            <option value="value_desc">Value: High-Low</option>
            <option value="value_asc">Value: Low-High</option>
            <option value="po_asc">PO Number</option>
            <option value="delivery_asc">Expected Delivery</option>
          </select>
        </div>
      </div>

      {/* PO Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                {isCombined && <th className="px-4 py-3 text-left">Company</th>}
                <th className="px-4 py-3 text-left">PO Number</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Supplier</th>
                <th className="px-4 py-3 text-left">Expected Delivery</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Total Value</th>
                <th className="px-4 py-3 text-left">Payment</th>
                <th className="px-4 py-3 text-right">Actions & Revert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isCombined ? 9 : 8} className="px-4 py-12 text-center text-slate-400">
                    No purchase orders found. Click &ldquo;New Purchase Order&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((po) => {
                  const val = getEffectivePOValue(po);
                  const payStatus = getPaymentStatus(val, po.amountPaid);
                  const cMeta = getCompanyMeta(po.company || 'trubeca');
                  const isReceived = po.status === 'Received' || po.status === 'Partially Received';
                  const hasPayment = (Number(po.amountPaid) || 0) > 0;

                  return (
                    <tr key={po.id} className="hover:bg-slate-50/70">
                      {isCombined && (
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cMeta.badgeClass}`}>
                            {cMeta.name}
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewPO(po)}
                          className="font-semibold text-brand-700 hover:underline"
                        >
                          {po.poNumber}
                        </button>
                        <div className="text-[11px] text-slate-400">
                          {(po.items || []).length} item{(po.items || []).length === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDate(po.poDate)}</td>
                      <td className="px-4 py-3 max-w-[190px]">
                        <div className="truncate font-medium text-slate-800">{po.supplierName}</div>
                        {po.invoiceNumber && (
                          <div className="truncate text-[11px] text-slate-400">Inv: {po.invoiceNumber}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        <div>{formatDate(po.expectedDeliveryDate)}</div>
                        {po.receivedDate && (
                          <div className="text-[11px] text-emerald-600">Rec: {formatDate(po.receivedDate)}</div>
                        )}
                        {!po.receivedDate && po.shippedDate && (
                          <div className="text-[11px] text-amber-600">Shipped: {formatDate(po.shippedDate)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[po.status] || 'bg-slate-100 text-slate-700'}`}>
                          {po.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{formatINR(val)}</div>
                        {po.finalBillValue !== null &&
                          po.finalBillValue !== undefined &&
                          Number(po.finalBillValue) !== Number(po.totalValue) && (
                            <div className="text-[11px] text-amber-700">Ord: {formatINR(po.totalValue)}</div>
                          )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${PAYMENT_COLORS[payStatus]}`}>
                            {payStatus}
                          </span>
                          {hasPayment && (
                            <button
                              type="button"
                              onClick={() => onRevertPayment(po)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline"
                              title="Revert ONLY payment (leaves shipping & receipt untouched)"
                            >
                              <Undo2 className="h-3 w-3" />
                              Revert Pay
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {/* Forward actions */}
                          {po.status === 'Ordered' && (
                            <button
                              type="button"
                              onClick={() => onQuickStatus(po, 'Shipped')}
                              className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                              title="Mark as Shipped"
                            >
                              <Truck className="h-3.5 w-3.5" />
                              Ship
                            </button>
                          )}

                          {/* Separate Revert Shipping button */}
                          {po.status === 'Shipped' && (
                            <button
                              type="button"
                              onClick={() => onRevertShip(po)}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                              title="Revert Shipping ONLY: back to Ordered (clears shipped date)"
                            >
                              <Undo2 className="h-3 w-3" />
                              Unship
                            </button>
                          )}

                          {(po.status === 'Ordered' ||
                            po.status === 'Shipped' ||
                            po.status === 'Partially Received') && (
                            <button
                              type="button"
                              onClick={() => onReceivePO(po)}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                              title="Record received items & payment"
                            >
                              <PackageCheck className="h-3.5 w-3.5" />
                              Receive
                            </button>
                          )}

                          {po.status === 'Received' && (
                            <button
                              type="button"
                              onClick={() => onReceivePO(po)}
                              className="inline-flex items-center gap-1 rounded-md bg-brand-50 border border-brand-200 px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                              title="Update receipt or payment"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Pay / Rec
                            </button>
                          )}

                          {/* Separate Revert Receipt button */}
                          {isReceived && (
                            <button
                              type="button"
                              onClick={() => onRevertReceipt(po)}
                              className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200 px-2 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-100"
                              title="Revert Receipt ONLY (clears batch/expiry/invoice, leaves payment untouched)"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Revert Rec
                            </button>
                          )}

                          {/* Separate Revert Cancel button */}
                          {po.status === 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => onRevertCancel(po)}
                              className="inline-flex items-center gap-1 rounded-md bg-sky-50 border border-sky-200 px-2 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100"
                              title="Restore Cancelled PO to previous status"
                            >
                              <Undo2 className="h-3 w-3" />
                              Restore
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onViewPO(po)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                            title="View & Print PO"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadPDF(po)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-tealbrand-700"
                            title="Download PDF"
                          >
                            <FileDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditPO(po)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Edit PO"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {po.status !== 'Cancelled' && po.status !== 'Received' && (
                            <button
                              type="button"
                              onClick={() => onQuickStatus(po, 'Cancelled')}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Cancel PO"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeletePO(po)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Move PO to Recently Deleted"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
