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
  Circle,
  Clock,
  Printer,
  Send,
} from 'lucide-react';
import { db } from '../firebase';
import { SEED_MEDICINES } from '../data/seedMedicines';

const STATUS_BADGE = {
  Pending: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  'In Progress': 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  Partial: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
  Shipped: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
  Delivered: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  Cancelled: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
};

const STATUS_ROW_STYLE = {
  Pending: 'bg-amber-500/[0.07] hover:bg-amber-500/[0.13] border-l-4 border-l-amber-400',
  'In Progress': 'bg-sky-500/[0.08] hover:bg-sky-500/[0.14] border-l-4 border-l-sky-400',
  Partial: 'bg-purple-500/[0.08] hover:bg-purple-500/[0.14] border-l-4 border-l-purple-400',
  Shipped: 'bg-cyan-500/[0.09] hover:bg-cyan-500/[0.15] border-l-4 border-l-cyan-400',
  Delivered: 'bg-emerald-500/[0.09] hover:bg-emerald-500/[0.15] border-l-4 border-l-emerald-400',
  Cancelled: 'bg-rose-500/[0.08] hover:bg-rose-500/[0.14] border-l-4 border-l-rose-500 opacity-80',
};

const COMPANY_LETTERHEAD = {
  trubeca: {
    name: 'TRUBECA LIFESCIENCES PRIVATE LIMITED',
    address: 'SCF-431, 2nd Floor, Motor Market, Manimajra - 160101, Chandigarh',
    contact: '+91 86998 26998 | +91 86998 36998 | care@trubeca.com',
    logo: '/logo-trubeca.png',
  },
  asgard: {
    name: 'ASGARD LABS PRIVATE LIMITED',
    address: 'Plot No 35-J IN, Industrial Estate Phase 1, Alipur, Barwala, Panchkula, Haryana - 134118',
    contact: '+91 88962 73000 | +91 98131 56789 | +91 92161 13333',
    logo: '/logo-asgrad.png',
  },
};

const PAYMENT_MODES = ['NEFT / RTGS', 'UPI', 'Cheque', 'Cash', 'Credit Note', 'Other'];
const GST_SLABS = [0, 5, 12, 18, 28];

const emptyItem = () => ({
  medicine: '',
  qtyOrdered: '',
  qtyDelivered: '0',
  rate: '',
  gstRate: 12,
  devCharge: '0',
  devGstRate: 18,
  shipped: false,
});

function calcItemsBreakdown(items) {
  let subtotal = 0;
  let devTotal = 0;
  let gstTotal = 0;
  (items || []).forEach((it) => {
    const base = Number(it.qtyOrdered || 0) * Number(it.rate || 0);
    const dev = Number(it.devCharge || 0);
    const medGstPct = Number(it.gstRate ?? 0);
    const devGstPct = Number(it.devGstRate ?? it.gstRate ?? 0);
    subtotal += base;
    devTotal += dev;
    gstTotal += (base * medGstPct) / 100 + (dev * devGstPct) / 100;
  });
  return {
    subtotal,
    devTotal,
    gstTotal: Math.round(gstTotal * 100) / 100,
    total: Math.round((subtotal + devTotal + gstTotal) * 100) / 100,
  };
}

function calcPaid(payments) {
  return (payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
}

function getPaymentStatus(total, paid) {
  if (total <= 0 || paid <= 0) return { label: 'Unpaid', cls: 'bg-rose-500/20 text-rose-200 border-rose-500/30' };
  if (paid >= total) return { label: 'Paid', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/30' };
  return { label: 'Partial', cls: 'bg-amber-500/20 text-amber-200 border-amber-500/30' };
}

export default function PurchaseOrdersModule({
  companyId,
  isMaster,
  notify,
  preselectedSupplier,
  onClearPreselected,
}) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [pos, setPos] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [customMeds, setCustomMeds] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [printPo, setPrintPo] = useState(null);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    poNumber: '',
    supplierId: '',
    supplierCode: '',
    supplierName: '',
    orderDate: today,
    expectedDeliveryDate: '',
    status: 'Pending',
    shipped: false,
    sentOnPortal: false,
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

  const generatePoNumber = () => {
    const prefix = activeCompany === 'asgard' ? 'ASG' : 'TRB';
    const yr = new Date().getFullYear();
    const num = String(pos.length + 1).padStart(3, '0');
    return `${prefix}-PO-${yr}-${num}`;
  };

  // Auto-open New PO modal when launched from Suppliers tab
  useEffect(() => {
    if (!preselectedSupplier) return;
    setEditingId(null);
    setForm({
      poNumber: generatePoNumber(),
      supplierId: preselectedSupplier.id || '',
      supplierCode: preselectedSupplier.supplierCode || '',
      supplierName: preselectedSupplier.name || '',
      orderDate: today,
      expectedDeliveryDate: '',
      status: 'Pending',
      shipped: false,
      sentOnPortal: false,
      notes: '',
      items: [emptyItem()],
      payments: [],
    });
    setNewPay({ amount: '', date: today, mode: 'NEFT / RTGS', note: '' });
    setModalOpen(true);
    onClearPreselected?.();
  }, [preselectedSupplier]);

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

  const openNew = () => {
    setEditingId(null);
    setForm({
      poNumber: generatePoNumber(),
      supplierId: '',
      supplierCode: '',
      supplierName: '',
      orderDate: today,
      expectedDeliveryDate: '',
      status: 'Pending',
      shipped: false,
      sentOnPortal: false,
      notes: '',
      items: [emptyItem()],
      payments: [],
    });
    setNewPay({ amount: '', date: today, mode: 'NEFT / RTGS', note: '' });
    setModalOpen(true);
  };

  const openEdit = (po) => {
    setEditingId(po.id);
    const items =
      Array.isArray(po.items) && po.items.length > 0
        ? po.items.map((it) => ({
            medicine: it.medicine || '',
            qtyOrdered: it.qtyOrdered ?? '',
            qtyDelivered: it.qtyDelivered ?? '0',
            rate: it.rate ?? '',
            devCharge: it.devCharge ?? '0',
            gstRate: it.gstRate ?? 12,
            devGstRate: it.devGstRate ?? it.gstRate ?? 18,
            shipped: Boolean(it.shipped),
          }))
        : [
            {
              medicine: po.medicine || '',
              qtyOrdered: po.qtyOrdered || '',
              qtyDelivered: po.qtyDelivered || '0',
              rate: po.rate || '',
              devCharge: po.devCharge || '0',
              gstRate: po.gstRate ?? 12,
              devGstRate: po.devGstRate ?? po.gstRate ?? 18,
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
      supplierId: po.supplierId || '',
      supplierCode: po.supplierCode || '',
      supplierName: po.supplierName || '',
      orderDate: po.orderDate || po.createdAt?.slice(0, 10) || today,
      expectedDeliveryDate: po.expectedDeliveryDate || '',
      status: po.status || 'Pending',
      shipped: Boolean(po.shipped || po.status === 'Shipped'),
      sentOnPortal: Boolean(po.sentOnPortal),
      notes: po.notes || '',
      items,
      payments,
    });
    setNewPay({ amount: '', date: today, mode: 'NEFT / RTGS', note: '' });
    setModalOpen(true);
  };

  const handleSupplierInput = (val) => {
    const matched = suppliers.find(
      (s) =>
        `${s.supplierCode ? `${s.supplierCode} — ` : ''}${s.name}`.toLowerCase() === val.trim().toLowerCase() ||
        (s.name || '').trim().toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      setForm({
        ...form,
        supplierId: matched.id,
        supplierCode: matched.supplierCode || '',
        supplierName: matched.name,
      });
    } else {
      setForm({
        ...form,
        supplierId: '',
        supplierCode: '',
        supplierName: val,
      });
    }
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

  const handleToggleSent = async (po) => {
    const nextVal = !Boolean(po.sentOnPortal);
    await updateDoc(doc(db, 'companies', activeCompany, 'purchaseOrders', po.id), {
      sentOnPortal: nextVal,
      sentOnPortalAt: nextVal ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });
    notify?.(nextVal ? `${po.poNumber} marked Sent on Official Portal` : `${po.poNumber} unmarked as Sent`);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanedItems = form.items.map((it) => ({
      medicine: it.medicine,
      qtyOrdered: Number(it.qtyOrdered || 0),
      qtyDelivered: Number(it.qtyDelivered || 0),
      rate: Number(it.rate || 0),
      devCharge: Number(it.devCharge || 0),
      gstRate: Number(it.gstRate ?? 0),
      devGstRate: Number(it.devGstRate ?? 0),
      shipped: Boolean(it.shipped),
    }));
    const { subtotal, devTotal, gstTotal, total: totalAmount } = calcItemsBreakdown(cleanedItems);
    const advancePaid = calcPaid(form.payments);
    const isShipped = form.status === 'Shipped' || Boolean(form.shipped);
    const payload = {
      poNumber: form.poNumber,
      supplierId: form.supplierId || '',
      supplierCode: form.supplierCode || '',
      supplierName: form.supplierName,
      orderDate: form.orderDate,
      expectedDeliveryDate: form.expectedDeliveryDate,
      status: form.status,
      shipped: isShipped,
      sentOnPortal: Boolean(form.sentOnPortal),
      notes: form.notes,
      items: cleanedItems,
      payments: form.payments,
      subtotal,
      devTotal,
      gstTotal,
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
    let sent = 0;
    pos.forEach((p) => {
      const items = Array.isArray(p.items) && p.items.length > 0 ? p.items : [];
      val += items.length ? calcItemsBreakdown(items).total : Number(p.totalAmount || 0);
      paid += Array.isArray(p.payments) ? calcPaid(p.payments) : Number(p.advancePaid || 0);
      if (p.shipped || p.status === 'Shipped') shipped += 1;
      if (p.sentOnPortal) sent += 1;
    });
    return { count: pos.length, val, paid, bal: Math.max(0, val - paid), shipped, sent };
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
    const matchesQ = `${p.poNumber || ''} ${p.supplierCode || ''} ${p.supplierName || ''} ${medNames}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesStatus && matchesQ;
  });

  const modalTotals = calcItemsBreakdown(form.items);
  const modalPaid = calcPaid(form.payments);
  const modalBal = Math.max(0, modalTotals.total - modalPaid);

  const letterhead = COMPANY_LETTERHEAD[activeCompany] || COMPANY_LETTERHEAD.trubeca;
  const printSupplier = printPo
    ? suppliers.find(
        (s) =>
          (printPo.supplierId && s.id === printPo.supplierId) ||
          (s.name || '').trim().toLowerCase() === (printPo.supplierName || '').trim().toLowerCase()
      )
    : null;
  const printBreakdown = printPo ? calcItemsBreakdown(printPo.items || []) : { subtotal: 0, devTotal: 0, gstTotal: 0, total: 0 };
  const printPaid = printPo ? (Array.isArray(printPo.payments) ? calcPaid(printPo.payments) : Number(printPo.advancePaid || 0)) : 0;

  return (
    <div className="space-y-4">
      {/* Mini KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Total Purchase Orders</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {summary.count} <span className="text-xs font-normal text-emerald-400 ml-1">({summary.sent} sent)</span>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Shipped Orders</div>
          <div className="text-xl font-bold text-cyan-300 mt-1 tabular-nums">{summary.shipped}</div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Total PO Value (Incl. GST)</div>
          <div className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">₹{summary.val.toLocaleString('en-IN')}</div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Balance Due</div>
          <div className="text-xl font-bold text-amber-300 mt-1 tabular-nums">₹{summary.bal.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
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

      {/* Full-Row Colored PO Table */}
      <div className="glass-card rounded-3xl overflow-x-auto no-print">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-950/80 text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/10">
            <tr>
              <th className="px-4 py-3.5">PO # & Dates</th>
              <th className="px-4 py-3.5">Supplier & Line Items</th>
              <th className="px-4 py-3.5">Delivery</th>
              <th className="px-4 py-3.5 text-right">Total (Incl. GST) & Paid</th>
              <th className="px-4 py-3.5">Status</th>
              {isMaster && <th className="px-3 py-3.5 text-center">Ship / Unship</th>}
              {isMaster && <th className="px-3 py-3.5 text-center">Sent</th>}
              {isMaster && <th className="px-4 py-3.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {filteredPos.map((p) => {
              const items = Array.isArray(p.items) && p.items.length > 0 ? p.items : [];
              const bk = items.length ? calcItemsBreakdown(items) : { total: Number(p.totalAmount || 0), gstTotal: Number(p.gstTotal || 0) };
              const paid = Array.isArray(p.payments) ? calcPaid(p.payments) : Number(p.advancePaid || 0);
              const bal = Math.max(0, bk.total - paid);
              const payBadge = getPaymentStatus(bk.total, paid);
              const ordered = items.length ? items.reduce((s, i) => s + Number(i.qtyOrdered || 0), 0) : Number(p.qtyOrdered || 0);
              const delivered = items.length ? items.reduce((s, i) => s + Number(i.qtyDelivered || 0), 0) : Number(p.qtyDelivered || 0);
              const pct = ordered > 0 ? Math.min(100, Math.round((delivered / ordered) * 100)) : 0;
              const isShipped = Boolean(p.shipped || p.status === 'Shipped');
              const isOverdue =
                p.expectedDeliveryDate &&
                p.expectedDeliveryDate < today &&
                p.status !== 'Delivered' &&
                p.status !== 'Cancelled';
              const rowClass = STATUS_ROW_STYLE[p.status] || STATUS_ROW_STYLE.Pending;

              return (
                <tr key={p.id} className={`transition ${rowClass}`}>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="font-mono text-xs font-bold text-white">{p.poNumber}</div>
                    {p.orderDate && <div className="text-[11px] text-slate-400 mt-0.5">Ord: {p.orderDate}</div>}
                    {p.expectedDeliveryDate && (
                      <div className={`text-[11px] flex items-center gap-1 mt-0.5 ${isOverdue ? 'text-rose-300 font-bold' : 'text-slate-300'}`}>
                        <Clock className="w-3 h-3" /> Exp: {p.expectedDeliveryDate}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      {p.supplierCode && (
                        <span className="font-mono text-[10px] bg-sky-500/15 text-sky-300 border border-sky-500/30 px-1.5 py-0.5 rounded">
                          {p.supplierCode}
                        </span>
                      )}
                      <span className="font-bold text-white">{p.supplierName}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {items.length > 0 ? (
                        items.map((i, idx) => (
                          <span
                            key={idx}
                            className={`text-[11px] px-2 py-0.5 rounded-lg border ${
                              i.shipped
                                ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                                : 'bg-slate-950/70 border-white/10 text-slate-200'
                            }`}
                          >
                            {i.medicine} <span className="opacity-75">×{i.qtyOrdered}</span>
                            {Number(i.gstRate || 0) > 0 && <span className="text-[10px] text-emerald-300 ml-1">({i.gstRate}% GST)</span>}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-300">{p.medicine || '—'}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 w-36">
                    <div className="text-[11px] text-slate-200 mb-1.5 tabular-nums font-medium">
                      {delivered} / {ordered} ({pct}%)
                    </div>
                    <div className="h-1.5 w-full bg-slate-950/70 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                    <div className="font-bold text-white">₹{bk.total.toLocaleString('en-IN')}</div>
                    {bk.gstTotal > 0 && (
                      <div className="text-[10px] text-emerald-300/90">Incl. GST ₹{bk.gstTotal.toLocaleString('en-IN')}</div>
                    )}
                    <div className="text-[11px] text-sky-300">Paid: ₹{paid.toLocaleString('en-IN')}</div>
                    <div className="flex items-center justify-end gap-1.5 mt-1">
                      <span className={`text-[10px] border px-1.5 py-0.5 rounded-full ${payBadge.cls}`}>{payBadge.label}</span>
                      {bal > 0 && <span className="text-[11px] text-amber-200">Bal: ₹{bal.toLocaleString('en-IN')}</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className={`text-xs border rounded-full px-2.5 py-1 font-semibold ${STATUS_BADGE[p.status] || STATUS_BADGE.Pending}`}>
                      {p.status || 'Pending'}
                    </span>
                  </td>
                  {isMaster && (
                    <td className="px-3 py-3.5 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleToggleShip(p)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          isShipped
                            ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/40'
                            : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border-cyan-400/40'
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
                    <td className="px-3 py-3.5 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleToggleSent(p)}
                        className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition ${
                          p.sentOnPortal
                            ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-300 shadow-sm shadow-emerald-950'
                            : 'bg-slate-950/60 border-white/10 text-slate-500 hover:text-white hover:border-white/25'
                        }`}
                        title={p.sentOnPortal ? 'Sent on official portal (click to uncheck)' : 'Mark as sent on official portal'}
                      >
                        {p.sentOnPortal ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                      </button>
                    </td>
                  )}
                  {isMaster && (
                    <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1">
                      <button
                        onClick={() => setPrintPo(p)}
                        className="p-1.5 rounded-lg hover:bg-white/15 text-slate-200"
                        title="Full A4 PO Summary / Print"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-lg hover:bg-sky-500/25 text-sky-300"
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
                        className="p-1.5 rounded-lg hover:bg-rose-500/25 text-rose-300"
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
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500 text-xs">
                  No purchase orders match this view. Click <strong>New Purchase Order</strong> to create one.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit PO Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto no-print">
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
                  Search supplier by name or ID, set separate Med & Dev GST %, track partial payments & portal dispatch.
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="p-2 rounded-xl hover:bg-white/10 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <datalist id="po-supplier-catalog">
              {suppliers.map((s) => (
                <option key={s.id} value={`${s.supplierCode ? `${s.supplierCode} — ` : ''}${s.name}`}>
                  {s.gstNo ? `GST: ${s.gstNo}` : s.address || ''}
                </option>
              ))}
            </datalist>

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
                <label className="block text-[11px] text-slate-400 mb-1">
                  Supplier (Type to search by Name or ID) *
                </label>
                <input
                  required
                  list="po-supplier-catalog"
                  placeholder="Type supplier name or ID..."
                  value={form.supplierName}
                  onChange={(e) => handleSupplierInput(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-sm"
                />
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

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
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
              <label className="flex items-center gap-2 rounded-xl bg-slate-950 border border-white/10 px-3 py-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.sentOnPortal}
                  onChange={(e) => setForm({ ...form, sentOnPortal: e.target.checked })}
                  className="accent-emerald-500 w-4 h-4"
                />
                <Send className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-slate-200 font-medium">Sent on Official Portal</span>
              </label>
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
                <span className="col-span-3">Medicine</span>
                <span className="col-span-1">Ord / Del</span>
                <span className="col-span-2">Rate (₹)</span>
                <span className="col-span-1">Med GST</span>
                <span className="col-span-2">Dev (₹)</span>
                <span className="col-span-1">Dev GST</span>
                <span className="col-span-2 text-right">Ship / Del</span>
              </div>

              {form.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-950/70 border border-white/5 p-2.5 rounded-2xl">
                  <input
                    required
                    list="po-med-catalog"
                    placeholder="Type or select medicine..."
                    value={it.medicine}
                    onChange={(e) => updateItem(idx, 'medicine', e.target.value)}
                    className="col-span-12 sm:col-span-3 rounded-xl bg-slate-900 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-xs"
                  />
                  <div className="col-span-4 sm:col-span-1 flex gap-1">
                    <input
                      type="number"
                      required
                      placeholder="Ord"
                      title="Qty Ordered"
                      value={it.qtyOrdered}
                      onChange={(e) => updateItem(idx, 'qtyOrdered', e.target.value)}
                      className="w-1/2 rounded-xl bg-slate-900 border border-white/10 px-1.5 py-2 text-xs tabular-nums"
                    />
                    <input
                      type="number"
                      placeholder="Del"
                      title="Qty Delivered"
                      value={it.qtyDelivered}
                      onChange={(e) => updateItem(idx, 'qtyDelivered', e.target.value)}
                      className="w-1/2 rounded-xl bg-slate-900 border border-white/10 px-1.5 py-2 text-xs tabular-nums"
                    />
                  </div>
                  <input
                    type="number"
                    step="any"
                    placeholder="Rate ₹"
                    value={it.rate}
                    onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                    className="col-span-4 sm:col-span-2 rounded-xl bg-slate-900 border border-white/10 px-2.5 py-2 text-xs tabular-nums"
                  />
                  <select
                    value={it.gstRate ?? 12}
                    onChange={(e) => updateItem(idx, 'gstRate', Number(e.target.value))}
                    title="Medicine GST %"
                    className="col-span-4 sm:col-span-1 rounded-xl bg-slate-900 border border-white/10 px-1.5 py-2 text-xs tabular-nums"
                  >
                    {GST_SLABS.map((g) => (
                      <option key={g} value={g}>{g}%</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="any"
                    placeholder="Dev ₹"
                    value={it.devCharge}
                    onChange={(e) => updateItem(idx, 'devCharge', e.target.value)}
                    className="col-span-4 sm:col-span-2 rounded-xl bg-slate-900 border border-white/10 px-2.5 py-2 text-xs tabular-nums"
                  />
                  <select
                    value={it.devGstRate ?? 18}
                    onChange={(e) => updateItem(idx, 'devGstRate', Number(e.target.value))}
                    title="Dev Charge GST %"
                    className="col-span-4 sm:col-span-1 rounded-xl bg-slate-900 border border-white/10 px-1.5 py-2 text-xs tabular-nums"
                  >
                    {GST_SLABS.map((g) => (
                      <option key={g} value={g}>{g}%</option>
                    ))}
                  </select>
                  <div className="col-span-4 sm:col-span-2 flex items-center justify-end gap-1.5">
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
                <span>GST: <strong className="text-emerald-300">₹{modalTotals.gstTotal.toLocaleString('en-IN')}</strong></span>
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

      {/* Full Professional A4 Purchase Order Summary (Payment History Stacked Below Summary) */}
      {printPo && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-start justify-center p-4 sm:p-8 overflow-y-auto print-only-container"
          onClick={() => setPrintPo(null)}
        >
          <div
            className="a4-sheet w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 rounded-2xl p-8 sm:p-10 shadow-2xl flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6">
              {/* Top Action Bar (Hidden in Print) */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">A4 Purchase Order Preview</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print / Save A4 PDF
                  </button>
                  <button onClick={() => setPrintPo(null)} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Letterhead */}
              <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
                <div className="flex items-center gap-4">
                  <img src={letterhead.logo} alt={letterhead.name} className="w-16 h-16 object-contain" />
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">{letterhead.name}</h2>
                    <p className="text-xs text-slate-600 mt-1 max-w-md">{letterhead.address}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{letterhead.contact}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="inline-block bg-slate-900 text-white text-xs font-bold uppercase tracking-widest px-3 py-1 rounded">
                    Purchase Order
                  </div>
                  <div className="font-mono text-base font-extrabold text-slate-900 mt-2">{printPo.poNumber}</div>
                  <div className="text-xs text-slate-600 mt-0.5">Date: {printPo.orderDate || printPo.createdAt?.slice(0, 10) || '—'}</div>
                  {printPo.expectedDeliveryDate && (
                    <div className="text-xs text-slate-600">Expected Delivery: <strong>{printPo.expectedDeliveryDate}</strong></div>
                  )}
                </div>
              </div>

              {/* Vendor & Order Info Grid */}
              <div className="grid grid-cols-2 gap-6">
                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/70">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Vendor / Supplier Details</div>
                  <div className="text-sm font-bold text-slate-900">
                    {printPo.supplierCode ? `[${printPo.supplierCode}] ` : ''}{printPo.supplierName}
                  </div>
                  {printSupplier?.address && <div className="text-xs text-slate-600 mt-1">{printSupplier.address}</div>}
                  {printSupplier?.gstNo && <div className="text-xs text-slate-700 font-mono mt-1">GSTIN: {printSupplier.gstNo}</div>}
                  {printSupplier?.email && <div className="text-xs text-slate-600 mt-0.5">Email: {printSupplier.email}</div>}
                  {Array.isArray(printSupplier?.contacts) && printSupplier.contacts.length > 0 ? (
                    <div className="mt-1.5 space-y-0.5">
                      {printSupplier.contacts.map((ct, i) => (
                        <div key={i} className="text-xs text-slate-600">
                          {ct.label ? `${ct.label}: ` : ''}<span className="font-mono">{ct.phone}</span>
                        </div>
                      ))}
                    </div>
                  ) : printSupplier?.phone ? (
                    <div className="text-xs text-slate-600 mt-1 font-mono">Ph: {printSupplier.phone}</div>
                  ) : null}
                </div>

                <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/70 space-y-1.5 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Order & Dispatch Info</div>
                  <div className="flex justify-between"><span className="text-slate-500">Order Status:</span><strong className="text-slate-900">{printPo.status || 'Pending'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-500">Official Portal Sent:</span><strong className={printPo.sentOnPortal ? 'text-emerald-700' : 'text-slate-600'}>{printPo.sentOnPortal ? 'Yes (Verified)' : 'Pending'}</strong></div>
                  <div className="flex justify-between"><span className="text-slate-500">Payment Terms:</span><strong className="text-slate-900">{printSupplier?.terms || 'Standard'}</strong></div>
                  {printPo.notes && (
                    <div className="pt-1.5 border-t border-slate-200 text-slate-700 break-words">
                      <span className="text-slate-500">Notes:</span> {printPo.notes}
                    </div>
                  )}
                </div>
              </div>

              {/* Itemized Table */}
              <table className="w-full text-xs border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white text-left">
                    <th className="py-2.5 px-2.5 border border-slate-700 w-10">#</th>
                    <th className="py-2.5 px-2.5 border border-slate-700">Product / Medicine Description</th>
                    <th className="py-2.5 px-2.5 border border-slate-700 text-right">Qty Ord</th>
                    <th className="py-2.5 px-2.5 border border-slate-700 text-right">Qty Del</th>
                    <th className="py-2.5 px-2.5 border border-slate-700 text-right">Rate (₹)</th>
                    <th className="py-2.5 px-2.5 border border-slate-700 text-right">Dev (₹)</th>
                    <th className="py-2.5 px-2.5 border border-slate-700 text-right">GST %</th>
                    <th className="py-2.5 px-2.5 border border-slate-700 text-right">Line Total (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {(printPo.items || []).map((it, idx) => {
                    const base = Number(it.qtyOrdered || 0) * Number(it.rate || 0);
                    const dev = Number(it.devCharge || 0);
                    const medGstPct = Number(it.gstRate ?? 0);
                    const devGstPct = Number(it.devGstRate ?? it.gstRate ?? 0);
                    const gstAmt = (base * medGstPct) / 100 + (dev * devGstPct) / 100;
                    const lineTot = base + dev + gstAmt;
                    return (
                      <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 font-semibold text-slate-900">{it.medicine}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">{it.qtyOrdered}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">{it.qtyDelivered || 0}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">₹{Number(it.rate || 0).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">₹{dev.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">{medGstPct}%{dev > 0 ? ` / ${devGstPct}%` : ''}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right font-bold tabular-nums">₹{lineTot.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Payment Summary (Right-Aligned Box) */}
              <div className="flex justify-end">
                <div className="w-full sm:w-80 rounded-xl border border-slate-300 p-4 bg-slate-50 space-y-2 text-xs tabular-nums">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Payment Summary</div>
                  <div className="flex justify-between"><span className="text-slate-600">Taxable Subtotal:</span><span className="font-medium">₹{printBreakdown.subtotal.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span className="text-slate-600">Development Charges:</span><span className="font-medium">₹{printBreakdown.devTotal.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span className="text-slate-600">Total GST:</span><span className="font-medium">₹{printBreakdown.gstTotal.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-extrabold text-slate-900">
                    <span>Grand Total:</span>
                    <span>₹{printBreakdown.total.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-sky-700 font-semibold"><span>Total Paid:</span><span>₹{printPaid.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-amber-700">
                    <span>Balance Due:</span>
                    <span>₹{Math.max(0, printBreakdown.total - printPaid).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Full-Width Advance / Partial Payment History (Below Payment Summary so long notes never overlap) */}
              <div className="space-y-2 pt-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Advance & Partial Payment History</div>
                {Array.isArray(printPo.payments) && printPo.payments.length > 0 ? (
                  <table className="w-full text-xs border border-slate-200 border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 text-left">
                        <th className="py-2 px-2.5 border border-slate-200 w-28">Date</th>
                        <th className="py-2 px-2.5 border border-slate-200 w-32">Mode</th>
                        <th className="py-2 px-2.5 border border-slate-200">Payment Notes / Reference</th>
                        <th className="py-2 px-2.5 border border-slate-200 text-right w-28">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {printPo.payments.map((pay, i) => (
                        <tr key={i}>
                          <td className="py-2 px-2.5 border border-slate-200 align-top whitespace-nowrap">{pay.date || '—'}</td>
                          <td className="py-2 px-2.5 border border-slate-200 align-top whitespace-nowrap">{pay.mode || 'Payment'}</td>
                          <td className="py-2 px-2.5 border border-slate-200 align-top whitespace-pre-wrap break-words">{pay.note || '—'}</td>
                          <td className="py-2 px-2.5 border border-slate-200 align-top text-right font-semibold tabular-nums whitespace-nowrap">₹{Number(pay.amount || 0).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-xs text-slate-500 italic">No advance or partial payments recorded yet.</p>
                )}
              </div>
            </div>

            {/* Footer Terms & Signatory */}
            <div className="mt-10 pt-5 border-t border-slate-200 grid grid-cols-2 gap-6 items-end text-[11px] text-slate-600">
              <div className="space-y-1">
                <div className="font-bold text-slate-800 uppercase text-[10px]">Terms & Conditions</div>
                <p>1. Please mention PO Number on all invoices, challans, and dispatch documents.</p>
                <p>2. Goods must match approved batch specifications and shelf-life requirements.</p>
                <p>3. Subject to Chandigarh / Panchkula jurisdiction.</p>
              </div>
              <div className="text-right">
                <div className="h-12" />
                <div className="border-t border-slate-400 inline-block pt-1.5 px-6 font-bold text-slate-900">
                  Authorized Signatory • {letterhead.name}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
