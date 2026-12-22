import { useEffect, useState } from 'react';
import { collection, addDoc, getDocs, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { Plus, Trash2, Printer } from 'lucide-react';
import { db } from '../firebase';

const GST_OPTIONS = [0, 5, 12, 18, 28];

const STATUS_STYLES = {
  not_sent: { label: 'Not Sent', row: 'bg-slate-800/60 border-slate-700', dot: 'bg-slate-400' },
  sent: { label: 'PO Sent', row: 'bg-blue-950/50 border-blue-700/60', dot: 'bg-blue-400' },
  unshipped: { label: 'Unshipped', row: 'bg-orange-950/50 border-orange-700/60', dot: 'bg-orange-400' },
  shipped: { label: 'Shipped', row: 'bg-amber-950/50 border-amber-600/60', dot: 'bg-amber-400' },
  partial: { label: 'Partial Received', row: 'bg-purple-950/50 border-purple-600/60', dot: 'bg-purple-400' },
  received: { label: 'Received', row: 'bg-emerald-950/50 border-emerald-600/60', dot: 'bg-emerald-400' },
};

const EMPTY_ITEM = {
  medicineName: '',
  qtyOrdered: 500,
  rate: 0,
  rateGst: 12,
  devCharges: 0,
  devGst: 18,
  expectedDelivery: '',
};

export default function PurchaseOrdersModule({ companyId, isMaster }) {
  const [rows, setRows] = useState([]);
  const [poNumber, setPoNumber] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [advancePaid, setAdvancePaid] = useState(0);
  const [poSent, setPoSent] = useState(false);
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);

  async function loadRows() {
    const snap = await getDocs(collection(db, 'companies', companyId, 'purchaseOrders'));
    setRows(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }

  useEffect(() => {
    loadRows();
  }, [companyId]);

  function calcTotal(item) {
    const qty = Number(item.qtyOrdered) || 0;
    const base = qty * (Number(item.rate) || 0);
    const baseWithGst = base * (1 + (Number(item.rateGst) || 0) / 100);
    const dev = Number(item.devCharges) || 0;
    const devWithGst = dev * (1 + (Number(item.devGst) || 0) / 100);
    return baseWithGst + devWithGst;
  }

  async function handleCreatePO(e) {
    e.preventDefault();
    if (!isMaster) return;

    const cleanPo = poNumber.trim() || `PO-${Date.now().toString().slice(-5)}`;
    for (const item of items) {
      if (!item.medicineName.trim()) continue;
      await addDoc(collection(db, 'companies', companyId, 'purchaseOrders'), {
        poNumber: cleanPo,
        supplierName: supplierName.trim(),
        medicineName: item.medicineName.trim(),
        qtyOrdered: Number(item.qtyOrdered) || 0,
        qtyReceived: 0,
        rate: Number(item.rate) || 0,
        rateGst: Number(item.rateGst) || 0,
        devCharges: Number(item.devCharges) || 0,
        devGst: Number(item.devGst) || 0,
        totalAmount: calcTotal(item),
        advancePaid: Number(advancePaid) || 0,
        expectedDelivery: item.expectedDelivery || '',
        poSent: Boolean(poSent),
        status: poSent ? 'sent' : 'not_sent',
        createdAt: serverTimestamp(),
      });
    }

    setPoNumber('');
    setSupplierName('');
    setAdvancePaid(0);
    setPoSent(false);
    setItems([{ ...EMPTY_ITEM }]);
    await loadRows();
  }

  async function updateRow(id, patch) {
    await updateDoc(doc(db, 'companies', companyId, 'purchaseOrders', id), patch);
    await loadRows();
  }

  async function deleteRow(id) {
    if (!isMaster) return;
    await deleteDoc(doc(db, 'companies', companyId, 'purchaseOrders', id));
    await loadRows();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-3 text-xs">
        <span className="font-semibold text-slate-300 mr-1">Status Legend:</span>
        {Object.entries(STATUS_STYLES).map(([key, s]) => (
          <span key={key} className="flex items-center gap-1.5 text-slate-200">
            <span className={`w-2.5 h-2.5 rounded-full ${s.dot}`} />
            {s.label}
          </span>
        ))}
        <button
          onClick={() => window.print()}
          className="ml-auto px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1 print:hidden"
        >
          <Printer className="w-3.5 h-3.5" /> Print / PDF
        </button>
      </div>

      <form onSubmit={handleCreatePO} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 print:hidden">
        <h2 className="text-white font-semibold">Create Purchase Order ({companyId.toUpperCase()})</h2>
        <div className="grid sm:grid-cols-4 gap-3">
          <input
            placeholder="PO Number (shared)"
            value={poNumber}
            onChange={(e) => setPoNumber(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
          <input
            required
            placeholder="Supplier Name"
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            placeholder="Advance Paid (₹)"
            value={advancePaid}
            onChange={(e) => setAdvancePaid(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
          <label className="flex items-center gap-2 text-sm text-slate-200 px-2">
            <input type="checkbox" checked={poSent} onChange={(e) => setPoSent(e.target.checked)} />
            PO Sent?
          </label>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Medicines (each renders as its own dashboard row)</span>
            <button
              type="button"
              onClick={() => setItems((p) => [...p, { ...EMPTY_ITEM }])}
              className="text-xs text-emerald-400 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Medicine
            </button>
          </div>

          {items.map((item, idx) => (
            <div key={idx} className="grid grid-cols-2 sm:grid-cols-8 gap-2 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              <input
                required
                placeholder="Medicine Name"
                value={item.medicineName}
                onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, medicineName: e.target.value } : x)))}
                className="col-span-2 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="number"
                placeholder="Qty"
                value={item.qtyOrdered}
                onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, qtyOrdered: e.target.value } : x)))}
                className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="number"
                placeholder="Rate (₹)"
                value={item.rate}
                onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, rate: e.target.value } : x)))}
                className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
              />
              <select
                value={item.rateGst}
                onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, rateGst: e.target.value } : x)))}
                className="rounded-lg bg-slate-900 border border-slate-800 px-2 py-1.5 text-xs text-white"
                title="GST % on Rate"
              >
                {GST_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    Rate GST {g}%
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Dev Charges (₹)"
                value={item.devCharges}
                onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, devCharges: e.target.value } : x)))}
                className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
              />
              <select
                value={item.devGst}
                onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, devGst: e.target.value } : x)))}
                className="rounded-lg bg-slate-900 border border-slate-800 px-2 py-1.5 text-xs text-white"
                title="GST % on Dev Charges"
              >
                {GST_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    Dev GST {g}%
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={item.expectedDelivery}
                onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, expectedDelivery: e.target.value } : x)))}
                className="rounded-lg bg-slate-900 border border-slate-800 px-2 py-1.5 text-xs text-white"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500"
        >
          Save Purchase Order
        </button>
      </form>

      <div className="space-y-3">
        {rows.map((r) => {
          const st = STATUS_STYLES[r.status] || STATUS_STYLES.not_sent;
          return (
            <div key={r.id} className={`rounded-2xl border p-4 space-y-2 ${st.row}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-black/30 text-white print:text-[10px]">
                    {r.poNumber}
                  </span>
                  <span className="text-sm font-semibold text-white">{r.medicineName}</span>
                  <span className="text-xs text-slate-300">• {r.supplierName}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs print:hidden">
                  <label className="flex items-center gap-1 text-slate-200">
                    <input
                      type="checkbox"
                      checked={Boolean(r.poSent)}
                      onChange={(e) =>
                        updateRow(r.id, {
                          poSent: e.target.checked,
                          status: e.target.checked ? 'sent' : 'not_sent',
                        })
                      }
                    />
                    Sent
                  </label>
                  <select
                    value={r.status || 'not_sent'}
                    onChange={(e) => updateRow(r.id, { status: e.target.value })}
                    className="rounded-lg bg-slate-950/80 border border-slate-700 px-2 py-1 text-xs text-white"
                  >
                    {Object.entries(STATUS_STYLES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  {isMaster && (
                    <button onClick={() => deleteRow(r.id)} className="text-rose-400 hover:text-rose-300">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs text-slate-200">
                <div>Rate: ₹{r.rate} (+{r.rateGst}% GST)</div>
                <div>Dev: ₹{r.devCharges} (+{r.devGst}% GST)</div>
                <div className="font-semibold text-white">Total: ₹{Number(r.totalAmount || 0).toFixed(2)}</div>
                <div>Delivery: {r.expectedDelivery || '—'}</div>
                <div className="flex items-center gap-1">
                  <span>Recd:</span>
                  <input
                    type="number"
                    className="w-14 rounded bg-slate-950/70 border border-slate-700 px-1.5 py-0.5 text-white"
                    value={r.qtyReceived || 0}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      const nextStatus = val <= 0 ? r.status : val >= r.qtyOrdered ? 'received' : 'partial';
                      updateRow(r.id, { qtyReceived: val, status: nextStatus });
                    }}
                  />
                  <span>/ {r.qtyOrdered}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span>Adv ₹:</span>
                  <input
                    type="number"
                    className="w-20 rounded bg-slate-950/70 border border-slate-700 px-1.5 py-0.5 text-white"
                    value={r.advancePaid || 0}
                    onChange={(e) => updateRow(r.id, { advancePaid: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
