import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { getCompanyMeta } from '../config/brand';
import { formatDate, formatINR, getEffectivePOValue } from '../utils/format';

export default function TrashPage({
  trash,
  onRestorePO,
  onDeletePOPermanent,
  onRestoreSupplier,
  onDeleteSupplierPermanent,
  onRestoreMedicine,
  onDeleteMedicinePermanent,
}) {
  const totalCount =
    (trash.pos?.length || 0) +
    (trash.suppliers?.length || 0) +
    (trash.medicinesTrubeca?.length || 0) +
    (trash.medicinesAsgard?.length || 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Recently Deleted ({totalCount})</h2>
        <p className="text-xs text-slate-500">
          Restore any individual PO, supplier, or medicine back to your active portal without affecting other records.
        </p>
      </div>

      {totalCount === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Trash2 className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-600">Recently Deleted is empty.</p>
        </div>
      )}

      {(trash.pos?.length || 0) > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-800">
            Deleted Purchase Orders ({trash.pos.length})
          </div>
          <div className="divide-y divide-slate-100">
            {trash.pos.map((po) => {
              const cMeta = getCompanyMeta(po.company || 'trubeca');
              return (
                <div key={po.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <span className={`mr-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cMeta.badgeClass}`}>
                      {cMeta.name}
                    </span>
                    <span className="font-bold text-slate-900">{po.poNumber}</span>
                    <span className="ml-2 text-slate-500">{po.supplierName}</span>
                    <span className="ml-2 text-xs text-slate-400">
                      • {formatDate(po.poDate)} • {formatINR(getEffectivePOValue(po))}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRestorePO(po)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePOPermanent(po)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Forever
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(trash.suppliers?.length || 0) > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-800">
            Deleted Suppliers ({trash.suppliers.length})
          </div>
          <div className="divide-y divide-slate-100">
            {trash.suppliers.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <div>
                  <span className="font-bold text-slate-900">{s.name}</span>
                  {s.contactPerson && <span className="ml-2 text-xs text-slate-500">({s.contactPerson})</span>}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRestoreSupplier(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSupplierPermanent(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Forever
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {['trubeca', 'asgard'].map((comp) => {
        const key = comp === 'asgard' ? 'medicinesAsgard' : 'medicinesTrubeca';
        const list = trash[key] || [];
        if (list.length === 0) return null;
        return (
          <div key={comp} className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-800">
              Deleted {comp === 'asgard' ? 'Asgard' : 'Trubeca™'} Medicines ({list.length})
            </div>
            <div className="divide-y divide-slate-100">
              {list.map((m) => (
                <div key={`${comp}-${m.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <span className="font-bold text-slate-900">{m.name}</span>
                    <span className="ml-2 text-xs text-slate-500">
                      {m.packSize || '-'} • {m.packingStyle || '-'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRestoreMedicine(comp, m)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMedicinePermanent(comp, m)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Forever
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
