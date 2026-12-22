import React from 'react';
import { FileDown, PackageCheck, Printer, RotateCcw, Undo2, X } from 'lucide-react';
import { getCompanyMeta } from '../config/brand';
import {
  PAYMENT_COLORS,
  STATUS_COLORS,
  formatDate,
  formatINR,
  getEffectivePOValue,
  getPaymentStatus,
} from '../utils/format';

export default function POViewModal({
  po,
  supplier,
  onClose,
  onDownloadPDF,
  onReceive,
  onRevertShip,
  onRevertReceipt,
  onRevertPayment,
  onRevertCancel,
}) {
  if (!po) return null;

  const brand = getCompanyMeta(po.company || 'trubeca');
  const isReceived = po.status === 'Received' || po.status === 'Partially Received';
  const effectiveTotal = getEffectivePOValue(po);
  const amountPaid = Number(po.amountPaid) || 0;
  const balanceDue = Math.max(0, effectiveTotal - amountPaid);
  const payStatus = getPaymentStatus(effectiveTotal, amountPaid);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Action Bar with Separate Revert Buttons */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${brand.badgeClass}`}>
              {brand.name}
            </span>
            <span className="font-bold text-slate-900">{po.poNumber}</span>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[po.status] || 'bg-slate-100'}`}>
              {po.status}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {po.status === 'Shipped' && (
              <button
                type="button"
                onClick={() => onRevertShip(po)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Undo2 className="h-3.5 w-3.5" /> Unship
              </button>
            )}
            {isReceived && (
              <button
                type="button"
                onClick={() => onRevertReceipt(po)}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Revert Receipt
              </button>
            )}
            {amountPaid > 0 && (
              <button
                type="button"
                onClick={() => onRevertPayment(po)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Undo2 className="h-3.5 w-3.5" /> Revert Payment
              </button>
            )}
            {po.status === 'Cancelled' && (
              <button
                type="button"
                onClick={() => onRevertCancel(po)}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
              >
                <Undo2 className="h-3.5 w-3.5" /> Restore PO
              </button>
            )}
            {po.status !== 'Cancelled' && (
              <button
                type="button"
                onClick={() => onReceive(po)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <PackageCheck className="h-3.5 w-3.5" />
                {isReceived ? 'Edit Rec / Pay' : 'Receive PO'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDownloadPDF(po)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <FileDown className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Letterhead */}
        <div id="printable-po" className="flex-1 overflow-y-auto p-6 sm:p-8 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-2 border-brand-600 pb-5">
            <div className="flex items-center gap-4">
              <img src={brand.logoPath} alt={brand.name} className="h-14 w-auto object-contain" />
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{brand.name}</h1>
                <p className="text-xs font-medium text-tealbrand-700">{brand.tagline}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {brand.address} • {brand.phone} • {brand.email}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-left sm:text-right">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-700">Purchase Order</div>
              <div className="text-lg font-extrabold text-slate-900">{po.poNumber}</div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-tealbrand-700 mb-1.5">
                Supplier / Manufacturer
              </div>
              <div className="text-sm font-bold text-slate-900">{supplier?.name || po.supplierName}</div>
              {supplier?.contactPerson && <div className="text-xs text-slate-600 mt-1">Contact: {supplier.contactPerson}</div>}
              {(supplier?.phone || supplier?.email) && (
                <div className="text-xs text-slate-600">{[supplier.phone, supplier.email].filter(Boolean).join(' • ')}</div>
              )}
              {supplier?.address && <div className="text-xs text-slate-600 mt-1">{supplier.address}</div>}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-tealbrand-700 mb-1.5">Order Summary</div>
              <div className="flex justify-between"><span className="text-slate-500">PO Date:</span><span className="font-semibold">{formatDate(po.poDate)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Expected Delivery:</span><span className="font-semibold">{formatDate(po.expectedDeliveryDate)}</span></div>
              {po.shippedDate && <div className="flex justify-between"><span className="text-slate-500">Shipped Date:</span><span className="font-semibold">{formatDate(po.shippedDate)}</span></div>}
              {po.receivedDate && <div className="flex justify-between"><span className="text-slate-500">Received Date:</span><span className="font-semibold text-emerald-700">{formatDate(po.receivedDate)}</span></div>}
              {po.invoiceNumber && <div className="flex justify-between"><span className="text-slate-500">Supplier Invoice:</span><span className="font-semibold">{po.invoiceNumber} ({formatDate(po.invoiceDate)})</span></div>}
            </div>
          </div>

          <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-800 text-white">
                <tr>
                  <th className="px-3 py-2.5 text-center w-8">#</th>
                  <th className="px-3 py-2.5 text-left">Medicine & Composition</th>
                  <th className="px-3 py-2.5 text-left">Pack</th>
                  <th className="px-3 py-2.5 text-center">{isReceived ? 'Ord / Rec Qty' : 'Qty'}</th>
                  <th className="px-3 py-2.5 text-right">Rate</th>
                  <th className="px-3 py-2.5 text-right">MRP</th>
                  {isReceived && <th className="px-3 py-2.5 text-left">Batch / Exp</th>}
                  <th className="px-3 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(po.items || []).map((item, idx) => {
                  const rQty = item.receivedQuantity ?? item.quantity;
                  const rRate = item.actualRate ?? item.rate;
                  const rMrp = item.actualMrp ?? item.mrp;
                  const amt = isReceived ? (Number(rQty) || 0) * (Number(rRate) || 0) : Number(item.lineTotal) || 0;
                  return (
                    <tr key={item.lineId || idx} className={idx % 2 === 1 ? 'bg-slate-50/70' : ''}>
                      <td className="px-3 py-2.5 text-center text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-[11px] text-slate-500">{item.composition}</div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{[item.packSize, item.packingStyle].filter(Boolean).join(' • ')}</td>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap font-medium">{isReceived ? `${item.quantity} / ${rQty}` : item.quantity}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{formatINR(isReceived ? rRate : item.rate)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap text-slate-600">{formatINR(isReceived ? rMrp : item.mrp)}</td>
                      {isReceived && (
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                          <div>{item.batchNumber || '—'}</div>
                          <div className="text-[10px] text-slate-400">{item.expiryDate ? formatDate(item.expiryDate) : '—'}</div>
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap">{formatINR(amt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-12">
            <div className="sm:col-span-7">
              {po.notes && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-bold text-slate-700 mb-1">Notes</div>
                  <p className="text-xs text-slate-600 whitespace-pre-line">{po.notes}</p>
                </div>
              )}
            </div>
            <div className="sm:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-2">
              <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span className="font-medium">{formatINR(po.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-slate-600">Freight</span><span className="font-medium">{formatINR(po.freight || 0)}</span></div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-brand-800 text-base">
                <span>{isReceived ? 'Final Bill Value' : 'Total Bill Value'}</span>
                <span>{formatINR(effectiveTotal)}</span>
              </div>
              {isReceived && (
                <>
                  <div className="flex justify-between items-center text-xs pt-1">
                    <span className="text-slate-600">
                      Amount Paid <span className={`ml-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PAYMENT_COLORS[payStatus]}`}>{payStatus}</span>
                    </span>
                    <span className="font-semibold text-emerald-700">{formatINR(amountPaid)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold">
                    <span>Balance Due</span>
                    <span className={balanceDue > 0 ? 'text-rose-600' : 'text-emerald-600'}>{formatINR(balanceDue)}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="mt-12 flex items-end justify-between border-t border-slate-200 pt-6">
            <div className="text-xs text-slate-400">{brand.footerText}</div>
            <div className="text-center">
              <div className="w-44 border-t border-slate-400 pt-1.5 text-xs font-bold text-slate-800">For {brand.name}</div>
              <div className="text-[11px] text-slate-500">Authorized Signatory</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
