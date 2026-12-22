import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Plus, Trash2 } from 'lucide-react';
import { db } from '../firebase';

const STATUS_BADGE = {
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'In Progress': 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Partial: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  Delivered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export default function PurchaseOrdersModule({ companyId, isMaster }) {
  const [pos, setPos] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    poNumber: '',
    supplierName: '',
    medicine: '',
    qtyOrdered: '',
    qtyDelivered: '0',
    devCharge: '0',
    totalAmount: '',
    advancePaid: '0',
    status: 'Pending',
  });

  useEffect(() => {
    return onSnapshot(collection(db, 'companies', companyId, 'purchaseOrders'), (snap) => {
      setPos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, [companyId]);

  const handleAdd = async (e) => {
    e.preventDefault();
    await addDoc(collection(db, 'companies', companyId, 'purchaseOrders'), {
      ...form,
      qtyOrdered: Number(form.qtyOrdered || 0),
      qtyDelivered: Number(form.qtyDelivered || 0),
      devCharge: Number(form.devCharge || 0),
      totalAmount: Number(form.totalAmount || 0),
      advancePaid: Number(form.advancePaid || 0),
      createdAt: new Date().toISOString(),
    });
    setForm({
      poNumber: '',
      supplierName: '',
      medicine: '',
      qtyOrdered: '',
      qtyDelivered: '0',
      devCharge: '0',
      totalAmount: '',
      advancePaid: '0',
      status: 'Pending',
    });
    setShowAdd(false);
  };

  const updateStatus = async (id, status) => {
    await updateDoc(doc(db, 'companies', companyId, 'purchaseOrders', id), { status });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {Object.entries(STATUS_BADGE).map(([s, cls]) => (
            <span key={s} className={`text-[11px] border px-2.5 py-0.5 rounded-full ${cls}`}>{s}</span>
          ))}
        </div>
        {isMaster && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-medium text-white"
          >
            <Plus className="w-4 h-4" /> New PO
          </button>
        )}
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="rounded-2xl border border-slate-800 bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required placeholder="PO Number" value={form.poNumber} onChange={(e) => setForm({ ...form, poNumber: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input required placeholder="Supplier Name" value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input required placeholder="Medicine / Product" value={form.medicine} onChange={(e) => setForm({ ...form, medicine: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input type="number" required placeholder="Qty Ordered" value={form.qtyOrdered} onChange={(e) => setForm({ ...form, qtyOrdered: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input type="number" placeholder="Qty Delivered" value={form.qtyDelivered} onChange={(e) => setForm({ ...form, qtyDelivered: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input type="number" placeholder="Dev Charge (₹)" value={form.devCharge} onChange={(e) => setForm({ ...form, devCharge: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input type="number" required placeholder="Total Amount (₹)" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input type="number" placeholder="Advance Paid (₹)" value={form.advancePaid} onChange={(e) => setForm({ ...form, advancePaid: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm">
            {Object.keys(STATUS_BADGE).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium">Create PO</button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-900 text-slate-400 text-xs uppercase border-b border-slate-800">
            <tr>
              <th className="px-4 py-3">PO #</th>
              <th className="px-4 py-3">Supplier / Medicine</th>
              <th className="px-4 py-3">Delivery</th>
              <th className="px-4 py-3">Dev Charge</th>
              <th className="px-4 py-3">Amount / Advance</th>
              <th className="px-4 py-3">Status</th>
              {isMaster && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {pos.map((p) => {
              const pct = p.qtyOrdered > 0 ? Math.min(100, Math.round((Number(p.qtyDelivered || 0) / Number(p.qtyOrdered)) * 100)) : 0;
              return (
                <tr key={p.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-xs text-emerald-300">{p.poNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{p.supplierName}</div>
                    <div className="text-xs text-slate-400">{p.medicine}</div>
                  </td>
                  <td className="px-4 py-3 w-40">
                    <div className="text-xs text-slate-300 mb-1">{p.qtyDelivered || 0} / {p.qtyOrdered || 0} ({pct}%)</div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300">₹{Number(p.devCharge || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3">
                    <div className="text-white font-medium">₹{Number(p.totalAmount || 0).toLocaleString('en-IN')}</div>
                    <div className="text-xs text-sky-400">Adv: ₹{Number(p.advancePaid || 0).toLocaleString('en-IN')}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={p.status || 'Pending'}
                      onChange={(e) => updateStatus(p.id, e.target.value)}
                      className={`text-xs border rounded-full px-2.5 py-1 bg-slate-950 ${STATUS_BADGE[p.status] || STATUS_BADGE.Pending}`}
                    >
                      {Object.keys(STATUS_BADGE).map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  {isMaster && (
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => deleteDoc(doc(db, 'companies', companyId, 'purchaseOrders', p.id))} className="text-rose-400 hover:text-rose-300">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {pos.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">No purchase orders yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
