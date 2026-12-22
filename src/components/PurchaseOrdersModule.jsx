import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import {
  Plus,
  Trash2,
  Pencil,
  X,
  CreditCard,
  Truck,
  Undo2,
  Calendar,
  Search,
  CheckCircle2,
  Clock,
  Printer,
  IndianRupee,
} from 'lucide-react';
import { db } from '../firebase';
import { SEED_MEDICINES } from '../data/seedMedicines';

const STATUS_BADGE = {
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'In Progress': 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Partial: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  Shipped: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Delivered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

const PAYMENT_MODES = ['NEFT / RTGS', 'UPI', 'Cheque', 'Cash', 'Credit Note', 'Other'];

const emptyItem = () => ({
  medicine: '',
  qtyOrdered: '',
  qtyDelivered: '0',
  rate: '',
  devCharge: '0',
  shipped: false,
});

function calcItemsBreakdown(items) {
  let subtotal = 0;
  let devTotal = 0;
  (items || []).forEach((it) => {
    subtotal += Number(it.qtyOrdered || 0) * Number(it.rate || 0);
    devTotal += Number(it.devCharge || 0);
  });
  return { subtotal, devTotal, total: subtotal + devTotal };
}

function calcPaid(payments) {
  return (payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

function getPaymentStatus(total, paid) {
  if (total <= 0 || paid <= 0) return { label: 'Unpaid', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' };
  if (paid >= total) return { label: 'Paid', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
  return { label: 'Partial', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
}

export default function PurchaseOrdersModule({ companyId, isMaster, notify }) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [pos, setPos] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [customMeds, setCustomMeds] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [customSupplierMode, setCustomSupplierMode] = useState(false);
  const [printPo, setPrintPo] = useState(null);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    poNumber: '',
    supplierName: '',
    orderDate: today,
    expectedDeliveryDate: '',
    status: 'Pending',
    shipped: false,
    notes: '',
    items: [emptyItem()],
    payments: [],
  });

  const [newPay, setNewPay] = useState({
    amount: '',
    date: today,
    mode: 'NEFT / RTGS',
    note: '',
  });

  useEffect(() => {
    const unsubPo = onSnapshot(collection(db, 'companies', activeCompany, 'purchaseOrders'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      setPos(list);
    });
    const unsubSup = onSnapshot(collection(db, 'companies', activeCompany, 'suppliers'), (snap) => {
      setSuppliers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const unsubMed = onSnapshot(collection(db, 'companies', activeCompany, 'medicines'), (snap) => {
      setCustomMeds(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => {
      unsubPo();
      unsubSup();
      unsubMed();
    };
  }, [activeCompany]);

  const allMedicines = useMemo(() => {
    const seed = SEED_MEDICINES[activeCompany] || [];
    const seen = new Set();
    const merged = [];
    [...customMeds, ...seed].forEach((m) => {
      const key = (m.name || '').trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        merged.push(m);
      }
    });
    return merged;
  }, [activeCompany, customMeds]);

  const medRateLookup = useMemo(() => {
    const map = {};
    allMedicines.forEach((m) => {
      map[(m.name || '').trim().toLowerCase()] = Number(m.rate || 0);
    });
    return map;
  }, [allMedicines]);

  const generatePoNumber = () => {
    const prefix = activeCompany === 'asgard' ? 'ASG' : 'TRB';
    const yr = new Date().getFullYear();
    const num = String(pos.length + 1).padStart(3, '0');
    return `${prefix}-PO-${yr}-${num}`;
  };

  const openNew = () => {
    setEditingId(null);
    setCustomSupplierMode(suppliers.length === 0);
    setForm({
      poNumber: generatePoNumber(),
      supplierName: suppliers[0]?.name || '',
      orderDate: today,
      expectedDeliveryDate: '',
      status: 'Pending',
      shipped: false,
      notes: '',
      items: [emptyItem()],
      payments: [],
    });
    setNewPay({ amount: '', date: today, mode: 'NEFT / RTGS', note: '' });
    setModalOpen(true);
  };

  const openEdit = (po) => {
    setEditingId(po.id);
    const supExists = suppliers.some((s) => s.name === po.supplierName);
    setCustomSupplierMode(!supExists && Boolean(po.supplierName));
    const items =
      Array.isArray(po.items) && po.items.length > 0
        ? po.items.map((it) => ({
            medicine: it.medicine || '',
            qtyOrdered: it.qtyOrdered ?? '',
            qtyDelivered: it.qtyDelivered ?? '0',
            rate: it.rate ?? '',
            devCharge: it.devCharge ?? '0',
            shipped: Boolean(it.shipped),
          }))
        : [
            {
              medicine: po.medicine || '',
              qtyOrdered: po.qtyOrdered || '',
              qtyDelivered: po.qtyDelivered || '0',
              rate: po.rate || '',
              devCharge: po.devCharge || '0',
              shipped: Boolean(po.shipped),
            },
          ];
    const payments = Array.isArray(po.payments)
      ? po.payments
      : po.advancePaid
      ? [{ amount: Number(po.advancePaid), date: po.createdAt?.slice(0, 10) || today, mode: 'NEFT / RTGS', note: 'Advance' }]
      : [];
    setForm({
      poNumber: po.poNumber || '',
      supplierName: po.supplierName || '',
      orderDate: po.orderDate || po.createdAt?.slice(0, 10) || today,
      expectedDeliveryDate: po.expectedDeliveryDate || '',
      status: po.status || 'Pending',
      shipped: Boolean(po.shipped || po.status === 'Shipped'),
      notes: po.notes || '',
      items,
      payments,
    });
    setNewPay({ amount: '', date: today, mode: 'NEFT / RTGS', note: '' });
    setModalOpen(true);
  };

  const updateItem = (idx, field, val) => {
    const next = form.items.map((it, i) => {
      if (i !== idx) return it;
      const updated = { ...it, [field]: val };
      if (field === 'medicine') {
        const autoRate = medRateLookup[String(val || '').trim().toLowerCase()];
        if (autoRate && (!it.rate || Number(it.rate) === 0)) {
          updated.rate = String(autoRate);
        }
      }
      return updated;
    });
    setForm({ ...form, items: next });
  };

  const addPayment = () => {
    if (!Number(newPay.amount)) return;
    setForm({
      ...form,
      payments: [...form.payments, { ...newPay, amount: Number(newPay.amount) }],
    });
    setNewPay({ amount: '', date: today, mode: 'NEFT / RTGS', note: '' });
  };

  const handleToggleShip = async (po) => {
    const isCurrentlyShipped = Boolean(po.shipped || po.status === 'Shipped');
    if (isCurrentlyShipped) {
      const revertStatus = po.prevStatus && po.prevStatus !== 'Shipped' ? po.prevStatus : 'Pending';
      await updateDoc(doc(db, 'companies', activeCompany, 'purchaseOrders', po.id), {
        shipped: false,
        shippedAt: null,
        status: revertStatus,
        updatedAt: new Date().toISOString(),
      });
      notify?.(`${po.poNumber} marked Unshipped`);
    } else {
      await updateDoc(doc(db, 'companies', activeCompany, 'purchaseOrders', po.id), {
        shipped: true,
        shippedAt: new Date().toISOString(),
        prevStatus: po.status || 'Pending',
        status: 'Shipped',
        updatedAt: new Date().toISOString(),
      });
      notify?.(`${po.poNumber} marked Shipped`);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanedItems = form.items.map((it) => ({
      medicine: it.medicine,
      qtyOrdered: Number(it.qtyOrdered || 0),
      qtyDelivered: Number(it.qtyDelivered || 0),
      rate: Number(it.rate || 0),
      devCharge: Number(it.devCharge || 0),
      shipped: Boolean(it.shipped),
    }));
    const { total: totalAmount } = calcItemsBreakdown(cleanedItems);
    const advancePaid = calcPaid(form.payments);
    const isShipped = form.status === 'Shipped' || Boolean(form.shipped);
    const payload = {
      poNumber: form.poNumber,
      supplierName: form.supplierName,
      orderDate: form.orderDate,
      expectedDeliveryDate: form.expectedDeliveryDate,
      status: form.status,
      shipped: isShipped,
      notes: form.notes,
      items: cleanedItems,
      payments: form.payments,
      totalAmount,
      advancePaid,
      updatedAt: new Date().toISOString(),
    };
    if (editingId) {
      await updateDoc(doc(db, 'companies', activeCompany, 'purchaseOrders', editingId), payload);
      notify?.(`Saved changes to ${form.poNumber}`);
    } else {
      await addDoc(collection(db, 'companies', activeCompany, 'purchaseOrders'), {
        ...payload,
        createdAt: new Date().toISOString(),
      });
      notify?.(`Created ${form.poNumber}`);
    }
    setModalOpen(false);
  };

  const summary = useMemo(() => {
    let val = 0;
    let paid = 0;
    let shipped = 0;
    pos.forEach((p) => {
      const items = Array.isArray(p.items) && p.items.length > 0 ? p.items : [];
      val += items.length ? calcItemsBreakdown(items).total : Number(p.totalAmount || 0);
      paid += Array.isArray(p.payments) ? calcPaid(p.payments) : Number(p.advancePaid || 0);
      if (p.shipped || p.status === 'Shipped') shipped += 1;
    });
    return { count: pos.length, val, paid, bal: Math.max(0, val - paid), shipped };
  }, [pos]);

  const statusCounts = useMemo(() => {
    const map = { All: pos.length };
    pos.forEach((p) => {
      const s = p.status || 'Pending';
      map[s] = (map[s] || 0) + 1;
    });
    return map;
  }, [pos]);

  const filteredPos = pos.filter((p) => {
    const matchesStatus = statusFilter === 'All' || (p.status || 'Pending') === statusFilter;
    const medNames = Array.isArray(p.items) ? p.items.map((i) => i.medicine).join(' ') : p.medicine || '';
    const matchesQ = `${p.poNumber || ''} ${p.supplierName || ''} ${medNames}`.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesQ;
  });

  const modalTotals = calcItemsBreakdown(form.items);
  const modalPaid = calcPaid(form.payments);
  const modalBal = Math.max(0, modalTotals.total - modalPaid);

  return (
    <div className="space-y-4">
      {/* Mini KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Total Purchase Orders</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">{summary.count}</div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Shipped Orders</div>
          <div className="text-xl font-bold text-cyan-300 mt-1 tabular-nums">{summary.shipped}</div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Total PO Value</div>
          <div className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">₹{summary.val.toLocaleString('en-IN')}</div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Balance Due</div>
          <div className="text-xl font-bold text-amber-300 mt-1 tabular-nums">₹{summary.bal.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PO #, supplier, medicine..."
              className="w-full rounded-2xl bg-slate-900/90 border border-white/10 pl-9 pr-3 py-2 text-xs focus:border-emerald-500 outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['All', ...Object.keys(STATUS_BADGE)].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`text-[11px] border px-2.5 py-1 rounded-full transition tabular-nums ${
                  statusFilter === s
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : STATUS_BADGE[s] || 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/20'
                }`}
              >
                {s} ({statusCounts[s] || 0})
              </button>
            ))}
          </div>
        </div>
        {isMaster && (
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/50"
          >
            <Plus className="w-4 h-4" /> New Purchase Order
          </button>
        )}
      </div>

      {/* Table */}
      <div className="glass-card rounded-3xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-950/60 text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/5">
            <tr>
              <th className="px-4 py-3.5">PO # & Dates</th>
              <th className="px-4 py-3.5">Supplier & Line Items</th>
              <th className="px-4 py-3.5">Delivery</th>
              <th className="px-4 py-3.5 text-right">Amount & Payment</th>
              <th className="px-4 py-3.5">Status</th>
              {isMaster && <th className="px-4 py-3.5 text-center">Ship / Unship</th>}
              {isMaster && <th className="px-4 py-3.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredPos.map((p) => {
              const items = Array.isArray(p.items) && p.items.length > 0 ? p.items : [];
              const total = items.length ? calcItemsBreakdown(items).total : Number(p.totalAmount || 0);
              const paid = Array.isArray(p.payments) ? calcPaid(p.payments) : Number(p.advancePaid || 0);
              const bal = Math.max(0, total - paid);
              const payBadge = getPaymentStatus(total, paid);
              const ordered = items.length ? items.reduce((s, i) => s + Number(i.qtyOrdered || 0), 0) : Number(p.qtyOrdered || 0);
              const delivered = items.length ? items.reduce((s, i) => s + Number(i.qtyDelivered || 0), 0) : Number(p.qtyDelivered || 0);
              const pct = ordered > 0 ? Math.min(100, Math.round((delivered / ordered) * 100)) : 0;
              const isShipped = Boolean(p.shipped || p.status === 'Shipped');
              const isOverdue =
                p.expectedDeliveryDate &&
                p.expectedDeliveryDate < today &&
                p.status !== 'Delivered' &&
                p.status !== 'Cancelled';

              return (
                <tr key={p.id} className="hover:bg-white/[0.03] transition">
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="font-mono text-xs font-bold text-emerald-300">{p.poNumber}</div>
                    {p.orderDate && <div className="text-[11px] text-slate-500 mt-0.5">Ord: {p.orderDate}</div>}
                    {p.expectedDeliveryDate && (
                      <div className={`text-[11px] flex items-center gap-1 mt-0.5 ${isOverdue ? 'text-rose-400 font-semibold' : 'text-slate-400'}`}>
                        <Clock className="w-3 h-3" /> Exp: {p.expectedDeliveryDate}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-white">{p.supplierName}</div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {items.length > 0 ? (
                        items.map((i, idx) => (
                          <span
                            key={idx}
                            className={`text-[11px] px-2 py-0.5 rounded-lg border ${
                              i.shipped
                                ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                                : 'bg-slate-950/80 border-white/10 text-slate-300'
                            }`}
                          >
                            {i.medicine} <span className="opacity-70">×{i.qtyOrdered}</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">{p.medicine || '—'}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 w-36">
                    <div className="text-[11px] text-slate-300 mb-1.5 tabular-nums">
                      {delivered} / {ordered} ({pct}%)
                    </div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                    <div className="font-bold text-white">₹{total.toLocaleString('en-IN')}</div>
                    <div className="text-[11px] text-sky-400">Paid: ₹{paid.toLocaleString('en-IN')}</div>
                    <div className="flex items-center justify-end gap-1.5 mt-1">
                      <span className={`text-[10px] border px-1.5 py-0.5 rounded-full ${payBadge.cls}`}>{payBadge.label}</span>
                      {bal > 0 && <span className="text-[11px] text-amber-300">Bal: ₹{bal.toLocaleString('en-IN')}</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className={`text-xs border rounded-full px-2.5 py-1 font-medium ${STATUS_BADGE[p.status] || STATUS_BADGE.Pending}`}>
                      {p.status || 'Pending'}
                    </span>
                  </td>
                  {isMaster && (
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleToggleShip(p)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          isShipped
                            ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/30'
                            : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/30'
                        }`}
                      >
                        {isShipped ? (
                          <>
                            <Undo2 className="w-3.5 h-3.5" /> Unship
                          </>
                        ) : (
                          <>
                            <Truck className="w-3.5 h-3.5" /> Ship
                          </>
                        )}
                      </button>
                    </td>
                  )}
                  {isMaster && (
                    <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1">
                      <button
                        onClick={() => setPrintPo(p)}
                        className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
                        title="Print / View PO Slip"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400"
                        title="Edit PO / Add Partial Payment"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={async () => {
                          if (confirm(`Delete PO ${p.poNumber}?`)) {
                            await deleteDoc(doc(db, 'companies', activeCompany, 'purchaseOrders', p.id));
                            notify?.(`Deleted ${p.poNumber}`);
                          }
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                        title="Delete PO"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {filteredPos.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500 text-xs">
                  No purchase orders match this view. Click <strong>New Purchase Order</strong> to create one.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit PO Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="w-full max-w-5xl glass-card rounded-3xl p-6 space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {editingId ? `Edit Purchase Order • ${form.poNumber}` : 'Create New Purchase Order'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Auto-priced from your preloaded medicine catalog with multi-row shipping & partial payment ledger.
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="p-2 rounded-xl hover:bg-white/10 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">PO Number *</label>
                <input
                  required
                  value={form.poNumber}
                  onChange={(e) => setForm({ ...form, poNumber: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-sm font-mono"
                />
              </div>

              <div className="lg:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] text-slate-400">Supplier *</label>
                  {suppliers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomSupplierMode(!customSupplierMode)}
                      className="text-[11px] text-emerald-400 hover:underline"
                    >
                      {customSupplierMode ? 'Pick from dropdown' : '+ Type custom'}
                    </button>
                  )}
                </div>
                {!customSupplierMode && suppliers.length > 0 ? (
                  <select
                    required
                    value={form.supplierName}
                    onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                    className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-sm"
                  >
                    <option value="">Select supplier...</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    placeholder="Enter supplier name"
                    value={form.supplierName}
                    onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                    className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-sm"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Order Date
                </label>
                <input
                  type="date"
                  value={form.orderDate}
                  onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-emerald-400" /> Expected Delivery
                </label>
                <input
                  type="date"
                  value={form.expectedDeliveryDate}
                  onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">PO Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value, shipped: e.target.value === 'Shipped' })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-sm"
                >
                  {Object.keys(STATUS_BADGE).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Dispatch Notes / LR Number</label>
                <input
                  placeholder="Transport name, batch notes, LR / docket number..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-sm"
                />
              </div>
            </div>

            <datalist id="po-med-catalog">
              {allMedicines.map((m, i) => (
                <option key={i} value={m.name}>
                  {m.packSize ? `${m.packSize} • ` : ''}₹{m.rate || 0}
                </option>
              ))}
            </datalist>

            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Medicine Line Items ({form.items.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, items: [...form.items, emptyItem()] })}
                  className="text-xs bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-xl flex items-center gap-1 font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Medicine Row
                </button>
              </div>

              <div className="hidden sm:grid grid-cols-12 gap-2 text-[11px] text-slate-500 px-2">
                <span className="col-span-4">Medicine (Searchable Catalog)</span>
                <span className="col-span-1">Ord</span>
                <span className="col-span-1">Del</span>
                <span className="col-span-2">Rate (₹)</span>
                <span className="col-span-2">Dev Charge (₹)</span>
                <span className="col-span-2 text-right">Ship / Remove</span>
              </div>

              {form.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-950/70 border border-white/5 p-2.5 rounded-2xl">
                  <input
                    required
                    list="po-med-catalog"
                    placeholder="Type or select medicine..."
                    value={it.medicine}
                    onChange={(e) => updateItem(idx, 'medicine', e.target.value)}
                    className="col-span-12 sm:col-span-4 rounded-xl bg-slate-900 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Qty"
                    value={it.qtyOrdered}
                    onChange={(e) => updateItem(idx, 'qtyOrdered', e.target.value)}
                    className="col-span-4 sm:col-span-1 rounded-xl bg-slate-900 border border-white/10 px-2 py-2 text-xs tabular-nums"
                  />
                  <input
                    type="number"
                    placeholder="Del"
                    value={it.qtyDelivered}
                    onChange={(e) => updateItem(idx, 'qtyDelivered', e.target.value)}
                    className="col-span-4 sm:col-span-1 rounded-xl bg-slate-900 border border-white/10 px-2 py-2 text-xs tabular-nums"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Rate ₹"
                    value={it.rate}
                    onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                    className="col-span-4 sm:col-span-2 rounded-xl bg-slate-900 border border-white/10 px-2.5 py-2 text-xs tabular-nums"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="Dev ₹"
                    value={it.devCharge}
                    onChange={(e) => updateItem(idx, 'devCharge', e.target.value)}
                    className="col-span-6 sm:col-span-2 rounded-xl bg-slate-900 border border-white/10 px-2.5 py-2 text-xs tabular-nums"
                  />
                  <div className="col-span-6 sm:col-span-2 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateItem(idx, 'shipped', !it.shipped)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
                        it.shipped
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                          : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      {it.shipped ? 'Shipped' : 'Ship'}
                    </button>
                    {form.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                        className="text-rose-400 hover:text-rose-300 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-sky-400" /> Partial / Advance Payments ({form.payments.length})
              </h4>
              <div className="grid grid-cols-12 gap-2">
                <input
                  type="number"
                  step="any"
                  placeholder="Amount ₹"
                  value={newPay.amount}
                  onChange={(e) => setNewPay({ ...newPay, amount: e.target.value })}
                  className="col-span-6 sm:col-span-2 rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs tabular-nums"
                />
                <input
                  type="date"
                  value={newPay.date}
                  onChange={(e) => setNewPay({ ...newPay, date: e.target.value })}
                  className="col-span-6 sm:col-span-3 rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs"
                />
                <select
                  value={newPay.mode}
                  onChange={(e) => setNewPay({ ...newPay, mode: e.target.value })}
                  className="col-span-6 sm:col-span-2 rounded-xl bg-slate-950 border border-white/10 px-2.5 py-2 text-xs"
                >
                  {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <input
                  placeholder="Ref / Note (e.g. Advance 1)"
                  value={newPay.note}
                  onChange={(e) => setNewPay({ ...newPay, note: e.target.value })}
                  className="col-span-6 sm:col-span-3 rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={addPayment}
                  className="col-span-12 sm:col-span-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white py-2"
                >
                  + Add Payment
                </button>
              </div>

              {form.payments.length > 0 && (
                <div className="space-y-1.5">
                  {form.payments.map((pay, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-slate-950/80 border border-white/5 px-3.5 py-2 rounded-xl">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-sky-300 font-bold tabular-nums">₹{Number(pay.amount).toLocaleString('en-IN')}</span>
                        <span className="text-[10px] bg-white/5 text-slate-300 px-2 py-0.5 rounded-md">{pay.mode || 'Payment'}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-400">{pay.date} {pay.note ? `• ${pay.note}` : ''}</span>
                        <button type="button" onClick={() => setForm({ ...form, payments: form.payments.filter((_, i) => i !== idx) })} className="text-rose-400">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 tabular-nums">
                <span>Subtotal: <strong className="text-white">₹{modalTotals.subtotal.toLocaleString('en-IN')}</strong></span>
                <span>Dev: <strong className="text-white">₹{modalTotals.devTotal.toLocaleString('en-IN')}</strong></span>
                <span>Grand Total: <strong className="text-emerald-400 text-sm">₹{modalTotals.total.toLocaleString('en-IN')}</strong></span>
                <span>Paid: <strong className="text-sky-400">₹{modalPaid.toLocaleString('en-IN')}</strong></span>
                <span>Balance: <strong className="text-amber-300">₹{modalBal.toLocaleString('en-IN')}</strong></span>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2.5 rounded-xl bg-white/5 text-xs font-medium">Cancel</button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-950/40">
                  {editingId ? 'Save PO Changes' : 'Create Purchase Order'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Printable PO Slip Modal */}
      {printPo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto" onClick={() => setPrintPo(null)}>
          <div className="w-full max-w-2xl bg-white text-slate-900 rounded-3xl p-8 space-y-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={activeCompany === 'asgard' ? '/logo-asgrad.png' : '/logo-trubeca.png'}
                  alt={activeCompany}
                  className="w-12 h-12 object-contain"
                />
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {activeCompany === 'asgard' ? 'Asgard Labs Private Limited' : 'Trubeca Lifesciences Private Limited'}
                  </h3>
                  <p className="text-xs text-slate-500">Purchase Order Summary • {printPo.poNumber}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3.5 py-2 text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / PDF
                </button>
                <button onClick={() => setPrintPo(null)} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-slate-500">Supplier:</span> <strong className="text-slate-900">{printPo.supplierName}</strong></div>
              <div><span className="text-slate-500">Status:</span> <strong>{printPo.status}</strong></div>
              <div><span className="text-slate-500">Order Date:</span> <strong>{printPo.orderDate || '—'}</strong></div>
              <div><span className="text-slate-500">Expected Delivery:</span> <strong>{printPo.expectedDeliveryDate || '—'}</strong></div>
            </div>

            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-y border-slate-200 text-slate-500 text-left">
                  <th className="py-2">Medicine</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">Dev</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(printPo.items || []).map((it, i) => {
                  const rowTot = Number(it.qtyOrdered || 0) * Number(it.rate || 0) + Number(it.devCharge || 0);
                  return (
                    <tr key={i}>
                      <td className="py-2 font-medium">{it.medicine}</td>
                      <td className="py-2 text-right tabular-nums">{it.qtyOrdered}</td>
                      <td className="py-2 text-right tabular-nums">₹{Number(it.rate || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2 text-right tabular-nums">₹{Number(it.devCharge || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2 text-right font-semibold tabular-nums">₹{rowTot.toLocaleString('en-IN')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="flex justify-between items-center border-t border-slate-200 pt-3 text-xs tabular-nums">
              <span>Grand Total: <strong>₹{Number(printPo.totalAmount || 0).toLocaleString('en-IN')}</strong></span>
              <span>Paid: <strong>₹{Number(printPo.advancePaid || 0).toLocaleString('en-IN')}</strong></span>
              <span>Balance: <strong>₹{Math.max(0, Number(printPo.totalAmount || 0) - Number(printPo.advancePaid || 0)).toLocaleString('en-IN')}</strong></span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
