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
  Pill,
  PackageCheck,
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
  expectedDeliveryDate: '',
  shipped: false,
  delivered: false,
});

function calcSingleItemTotal(it) {
  const base = Number(it.qtyOrdered || 0) * Number(it.rate || 0);
  const dev = Number(it.devCharge || 0);
  const medGstPct = Number(it.gstRate ?? 0);
  const devGstPct = Number(it.devGstRate ?? it.gstRate ?? 0);
  const gst = (base * medGstPct) / 100 + (dev * devGstPct) / 100;
  return {
    base,
    dev,
    gst: Math.round(gst * 100) / 100,
    total: Math.round((base + dev + gst) * 100) / 100,
  };
}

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

function getDaysSinceOrder(dateStr) {
  if (!dateStr) return 0;
  const parts = String(dateStr).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const orderUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.floor((todayUtc - orderUtc) / 86400000));
}

function getElapsedBadgeProps(days, isClosed) {
  const label = days === 0 ? 'Today (0d)' : days === 1 ? '1 day elapsed' : `${days} days elapsed`;
  if (isClosed) {
    return {
      label: days === 0 ? 'Same day' : `${days}d total`,
      style: {
        backgroundColor: 'rgba(148, 163, 184, 0.14)',
        borderColor: 'rgba(148, 163, 184, 0.28)',
        color: '#cbd5e1',
      },
    };
  }
  if (days === 0) {
    return {
      label,
      style: {
        backgroundColor: 'rgba(16, 185, 129, 0.14)',
        borderColor: 'rgba(16, 185, 129, 0.35)',
        color: '#6ee7b7',
      },
    };
  }
  const intensity = Math.min(1, days / 30);
  const bgAlpha = (0.12 + intensity * 0.78).toFixed(2);
  const borderAlpha = (0.30 + intensity * 0.68).toFixed(2);
  const r = Math.round(239 - intensity * 39);
  const g = Math.round(68 - intensity * 52);
  const b = Math.round(68 - intensity * 52);
  return {
    label,
    style: {
      backgroundColor: `rgba(${r}, ${g}, ${b}, ${bgAlpha})`,
      borderColor: `rgba(248, 113, 113, ${borderAlpha})`,
      color: intensity >= 0.35 ? '#ffffff' : '#fecaca',
      boxShadow:
        days >= 4
          ? `0 0 ${Math.round(4 + intensity * 14)}px rgba(239, 68, 68, ${(intensity * 0.55).toFixed(2)})`
          : 'none',
    },
  };
}

function pickPrimaryExpectedDate(items, fallbackDate = '') {
  const openDates = (items || [])
    .filter((i) => !i.delivered && !i.shipped && i.expectedDeliveryDate)
    .map((i) => i.expectedDeliveryDate)
    .sort();
  if (openDates.length > 0) return openDates[0];
  const undeliveredDates = (items || [])
    .filter((i) => !i.delivered && i.expectedDeliveryDate)
    .map((i) => i.expectedDeliveryDate)
    .sort();
  if (undeliveredDates.length > 0) return undeliveredDates[0];
  const allDates = (items || [])
    .filter((i) => i.expectedDeliveryDate)
    .map((i) => i.expectedDeliveryDate)
    .sort();
  return allDates[0] || fallbackDate || '';
}

function derivePoStatusFromItems(items, currentStatus, prevStatus) {
  if (currentStatus === 'Cancelled') return 'Cancelled';
  const total = items.length;
  if (total === 0) return currentStatus || 'Pending';
  const deliveredCount = items.filter((it) => Boolean(it.delivered)).length;
  const shippedCount = items.filter((it) => Boolean(it.shipped || it.delivered)).length;

  if (deliveredCount === total) return 'Delivered';
  if (deliveredCount > 0) return 'Partial';
  if (shippedCount === total) return 'Shipped';
  if (shippedCount > 0) return 'Partial';
  if (prevStatus && !['Shipped', 'Partial', 'Delivered'].includes(prevStatus)) {
    return prevStatus;
  }
  return 'Pending';
}

function normalizePoItems(po) {
  if (Array.isArray(po.items) && po.items.length > 0) {
    return po.items.map((it) => ({
      medicine: it.medicine || 'Item',
      qtyOrdered: Number(it.qtyOrdered || 0),
      qtyDelivered: Number(it.qtyDelivered || 0),
      rate: Number(it.rate || 0),
      devCharge: Number(it.devCharge || 0),
      gstRate: Number(it.gstRate ?? 0),
      devGstRate: Number(it.devGstRate ?? 0),
      expectedDeliveryDate: it.expectedDeliveryDate || po.expectedDeliveryDate || '',
      shipped: Boolean(it.shipped),
      delivered: Boolean(it.delivered || po.status === 'Delivered'),
    }));
  }
  return [
    {
      medicine: po.medicine || 'Item',
      qtyOrdered: Number(po.qtyOrdered || 0),
      qtyDelivered: Number(po.qtyDelivered || 0),
      rate: Number(po.rate || 0),
      devCharge: Number(po.devCharge || 0),
      gstRate: Number(po.gstRate ?? 0),
      devGstRate: Number(po.devGstRate ?? 0),
      expectedDeliveryDate: po.expectedDeliveryDate || '',
      shipped: Boolean(po.shipped),
      delivered: Boolean(po.status === 'Delivered'),
    },
  ];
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
    const unsubSup = onSnapshot(collection(db, 'suppliers'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      setSuppliers(list);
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

  useEffect(() => {
    if (!preselectedSupplier) return;
    setEditingId(null);
    setForm({
      poNumber: generatePoNumber(),
      supplierId: preselectedSupplier.id || '',
      supplierCode: preselectedSupplier.supplierCode || '',
      supplierName: preselectedSupplier.name || '',
      orderDate: today,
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
      if (m.deleted) return;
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
            expectedDeliveryDate: it.expectedDeliveryDate || po.expectedDeliveryDate || '',
            shipped: Boolean(it.shipped),
            delivered: Boolean(it.delivered || po.status === 'Delivered'),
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
              expectedDeliveryDate: po.expectedDeliveryDate || '',
              shipped: Boolean(po.shipped),
              delivered: Boolean(po.status === 'Delivered'),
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
      if (field === 'delivered') {
        updated.qtyDelivered = val ? String(it.qtyOrdered || 0) : '0';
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

  // Toggle Ship / Unship for an individual medicine line item
  const handleToggleItemShip = async (po, itemIdx) => {
    const existingItems = normalizePoItems(po);
    const nextItems = existingItems.map((it, i) =>
      i === itemIdx ? { ...it, shipped: !Boolean(it.shipped) } : it
    );
    const nextStatus = derivePoStatusFromItems(nextItems, po.status, po.prevStatus);
    const allShipped = nextItems.length > 0 && nextItems.every((it) => it.shipped || it.delivered);
    const nextExpected = pickPrimaryExpectedDate(nextItems, po.expectedDeliveryDate);
    const toggledItem = nextItems[itemIdx];

    await updateDoc(doc(db, 'companies', activeCompany, 'purchaseOrders', po.id), {
      items: nextItems,
      shipped: allShipped,
      shippedAt: allShipped ? new Date().toISOString() : null,
      prevStatus: po.prevStatus || po.status || 'Pending',
      status: nextStatus,
      expectedDeliveryDate: nextExpected,
      updatedAt: new Date().toISOString(),
    });
    notify?.(
      toggledItem.shipped
        ? `${toggledItem.medicine} (${po.poNumber}) marked Shipped`
        : `${toggledItem.medicine} (${po.poNumber}) marked Unshipped`
    );
  };

  // Toggle Delivered / Undelivered for an individual medicine line item
  const handleToggleItemDeliver = async (po, itemIdx) => {
    const existingItems = normalizePoItems(po);
    const nextItems = existingItems.map((it, i) => {
      if (i !== itemIdx) return it;
      const nextDel = !Boolean(it.delivered);
      return {
        ...it,
        delivered: nextDel,
        qtyDelivered: nextDel ? Number(it.qtyOrdered || 0) : 0,
        deliveredAt: nextDel ? new Date().toISOString() : null,
      };
    });
    const nextStatus = derivePoStatusFromItems(nextItems, po.status, po.prevStatus);
    const allShipped = nextItems.length > 0 && nextItems.every((it) => it.shipped || it.delivered);
    const nextExpected = pickPrimaryExpectedDate(nextItems, po.expectedDeliveryDate);
    const toggledItem = nextItems[itemIdx];

    await updateDoc(doc(db, 'companies', activeCompany, 'purchaseOrders', po.id), {
      items: nextItems,
      shipped: allShipped,
      prevStatus: po.prevStatus || po.status || 'Pending',
      status: nextStatus,
      expectedDeliveryDate: nextExpected,
      updatedAt: new Date().toISOString(),
    });
    notify?.(
      toggledItem.delivered
        ? `${toggledItem.medicine} (${po.poNumber}) marked Delivered`
        : `${toggledItem.medicine} (${po.poNumber}) marked Undelivered`
    );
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
    const cleanedItems = form.items.map((it) => {
      const isDel = Boolean(it.delivered);
      return {
        medicine: it.medicine,
        qtyOrdered: Number(it.qtyOrdered || 0),
        qtyDelivered: isDel ? Number(it.qtyOrdered || 0) : Number(it.qtyDelivered || 0),
        rate: Number(it.rate || 0),
        devCharge: Number(it.devCharge || 0),
        gstRate: Number(it.gstRate ?? 0),
        devGstRate: Number(it.devGstRate ?? 0),
        expectedDeliveryDate: it.expectedDeliveryDate || '',
        shipped: Boolean(it.shipped),
        delivered: isDel,
      };
    });
    const { subtotal, devTotal, gstTotal, total: totalAmount } = calcItemsBreakdown(cleanedItems);
    const advancePaid = calcPaid(form.payments);
    const allItemsShipped = cleanedItems.length > 0 && cleanedItems.every((i) => i.shipped || i.delivered);
    const allItemsDelivered = cleanedItems.length > 0 && cleanedItems.every((i) => i.delivered);
    const someItemsDelivered = cleanedItems.some((i) => i.delivered);

    let finalStatus = form.status;
    if (finalStatus !== 'Cancelled') {
      if (allItemsDelivered) finalStatus = 'Delivered';
      else if (someItemsDelivered && finalStatus === 'Pending') finalStatus = 'Partial';
    }

    const isShipped = finalStatus === 'Shipped' || allItemsShipped;
    const primaryExpectedDate = pickPrimaryExpectedDate(cleanedItems);

    const payload = {
      poNumber: form.poNumber,
      supplierId: form.supplierId || '',
      supplierCode: form.supplierCode || '',
      supplierName: form.supplierName,
      orderDate: form.orderDate,
      expectedDeliveryDate: primaryExpectedDate,
      status: finalStatus,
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
    let totalLineItems = 0;
    pos.forEach((p) => {
      const items = Array.isArray(p.items) && p.items.length > 0 ? p.items : [];
      totalLineItems += Math.max(1, items.length);
      val += items.length ? calcItemsBreakdown(items).total : Number(p.totalAmount || 0);
      paid += Array.isArray(p.payments) ? calcPaid(p.payments) : Number(p.advancePaid || 0);
      if (p.shipped || p.status === 'Shipped') shipped += 1;
      if (p.sentOnPortal) sent += 1;
    });
    return { count: pos.length, totalLineItems, val, paid, bal: Math.max(0, val - paid), shipped, sent };
  }, [pos]);

  const statusCounts = useMemo(() => {
    const map = { All: pos.length };
    pos.forEach((p) => {
      const s = p.status || 'Pending';
      map[s] = (map[s] || 0) + 1;
    });
    return map;
  }, [pos]);

  // Expand every PO into separate medicine line-item rows
  const expandedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = [];
    pos.forEach((p) => {
      const matchesStatus = statusFilter === 'All' || (p.status || 'Pending') === statusFilter;
      if (!matchesStatus) return;

      const items = normalizePoItems(p);
      const poHeaderMatches =
        !q ||
        `${p.poNumber || ''} ${p.supplierCode || ''} ${p.supplierName || ''}`
          .toLowerCase()
          .includes(q);

      items.forEach((item, itemIdx) => {
        const itemMatches = !q || poHeaderMatches || (item.medicine || '').toLowerCase().includes(q);
        if (!itemMatches) return;
        rows.push({
          rowKey: `${p.id}_${itemIdx}`,
          po: p,
          item,
          itemIdx,
          itemCount: items.length,
        });
      });
    });
    return rows;
  }, [pos, statusFilter, search]);

  const modalTotals = calcItemsBreakdown(form.items);
  const modalPaid = calcPaid(form.payments);
  const modalBal = Math.max(0, modalTotals.total - modalPaid);

  const letterhead = COMPANY_LETTERHEAD[activeCompany] || COMPANY_LETTERHEAD.trubeca;
  const printSupplier = printPo
    ? suppliers.find((s) => {
        const legacyIds = Array.isArray(s.legacyIds) ? s.legacyIds : [];
        if (printPo.supplierId) return s.id === printPo.supplierId || legacyIds.includes(printPo.supplierId);
        if (printPo.supplierCode && s.supplierCode) return s.supplierCode === printPo.supplierCode;
        return (s.name || '').trim().toLowerCase() === (printPo.supplierName || '').trim().toLowerCase();
      })
    : null;
  const printBreakdown = printPo ? calcItemsBreakdown(printPo.items || []) : { subtotal: 0, devTotal: 0, gstTotal: 0, total: 0 };
  const printPaid = printPo ? (Array.isArray(printPo.payments) ? calcPaid(printPo.payments) : Number(printPo.advancePaid || 0)) : 0;

  return (
    <div className="space-y-4">
      {/* Mini KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Purchase Orders & Items</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {summary.count} POs <span className="text-xs font-normal text-slate-400 ml-1">({summary.totalLineItems} items)</span>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[11px] text-slate-400">Shipped / Portal Sent</div>
          <div className="text-xl font-bold text-cyan-300 mt-1 tabular-nums">
            {summary.shipped} <span className="text-xs font-normal text-emerald-400 ml-1">({summary.sent} sent)</span>
          </div>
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

      {/* Per-Medicine Line-Item PO Table */}
      <div className="glass-card rounded-3xl overflow-x-auto no-print">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-950/80 text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/10">
            <tr>
              <th className="px-4 py-3.5">PO # & Order Age</th>
              <th className="px-4 py-3.5">Supplier & Medicine Item</th>
              <th className="px-4 py-3.5">Expected Delivery</th>
              <th className="px-4 py-3.5 text-right">Item Total & PO Payment</th>
              <th className="px-4 py-3.5">Status</th>
              {isMaster && <th className="px-3 py-3.5 text-center">Ship</th>}
              {isMaster && <th className="px-3 py-3.5 text-center">Delivered</th>}
              {isMaster && <th className="px-3 py-3.5 text-center">Sent</th>}
              {isMaster && <th className="px-4 py-3.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {expandedRows.map(({ rowKey, po: p, item, itemIdx, itemCount }) => {
              const items = Array.isArray(p.items) && p.items.length > 0 ? p.items : [];
              const poBk = items.length ? calcItemsBreakdown(items) : { total: Number(p.totalAmount || 0), gstTotal: Number(p.gstTotal || 0) };
              const itemCalc = calcSingleItemTotal(item);
              const paid = Array.isArray(p.payments) ? calcPaid(p.payments) : Number(p.advancePaid || 0);
              const bal = Math.max(0, Math.round((poBk.total - paid) * 100) / 100);
              const payBadge = getPaymentStatus(poBk.total, paid);

              const orderDateStr = p.orderDate || p.createdAt?.slice(0, 10) || '';
              const daysElapsed = getDaysSinceOrder(orderDateStr);
              const isItemDelivered = Boolean(item.delivered || p.status === 'Delivered');
              const isClosed = isItemDelivered || p.status === 'Cancelled';
              const elapsedBadge = getElapsedBadgeProps(daysElapsed, isClosed);

              const itemExpDate = item.expectedDeliveryDate || p.expectedDeliveryDate || '';
              const itemShipped = Boolean(item.shipped || p.status === 'Shipped');
              const isOverdue =
                itemExpDate &&
                itemExpDate < today &&
                !isClosed &&
                !itemShipped;

              const effectiveRowStatus =
                p.status === 'Cancelled'
                  ? 'Cancelled'
                  : isItemDelivered
                  ? 'Delivered'
                  : itemShipped
                  ? 'Shipped'
                  : p.status || 'Pending';
              const rowClass = STATUS_ROW_STYLE[effectiveRowStatus] || STATUS_ROW_STYLE.Pending;

              return (
                <tr key={rowKey} className={`transition ${rowClass}`}>
                  {/* PO # + Order Date + Daily Escalating Red Timer */}
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-white">{p.poNumber}</span>
                      {itemCount > 1 && (
                        <span className="text-[10px] font-semibold bg-white/10 text-slate-300 px-1.5 py-0.5 rounded">
                          {itemIdx + 1}/{itemCount}
                        </span>
                      )}
                    </div>
                    {orderDateStr && (
                      <div className="text-[11px] text-slate-400 mt-0.5">Ord: {orderDateStr}</div>
                    )}
                    <div className="mt-1.5">
                      <span
                        style={elapsedBadge.style}
                        className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border tabular-nums"
                        title={`Placed on ${orderDateStr || 'unknown date'} (${daysElapsed} days ago)`}
                      >
                        <Clock className="w-3 h-3 shrink-0" />
                        {elapsedBadge.label}
                      </span>
                    </div>
                  </td>

                  {/* Supplier & Individual Medicine Line Item */}
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-xs text-slate-300">
                      {p.supplierCode && (
                        <span className="font-mono text-[10px] bg-sky-500/15 text-sky-300 border border-sky-500/30 px-1.5 py-0.5 rounded">
                          {p.supplierCode}
                        </span>
                      )}
                      <span className="font-medium text-slate-200">{p.supplierName}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="font-bold text-white text-sm">{item.medicine}</span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 flex flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums">
                      <span>Qty: <strong className="text-white">{item.qtyOrdered || 0}</strong></span>
                      <span>Rate: <strong className="text-white">₹{Number(item.rate || 0).toLocaleString('en-IN')}</strong></span>
                      <span className="text-emerald-300">GST: {item.gstRate ?? 0}%</span>
                      {Number(item.devCharge || 0) > 0 && (
                        <span className="text-sky-300">
                          Dev: ₹{Number(item.devCharge).toLocaleString('en-IN')} ({item.devGstRate ?? item.gstRate ?? 0}%)
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Per-Medicine Expected Delivery Date */}
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {itemExpDate ? (
                      <div className="space-y-1">
                        <div className={`text-xs font-semibold flex items-center gap-1.5 tabular-nums ${isOverdue ? 'text-rose-300' : 'text-slate-200'}`}>
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          {itemExpDate}
                        </div>
                        {isOverdue && (
                          <span className="inline-block text-[10px] font-bold bg-rose-600/30 text-rose-200 border border-rose-500/40 px-2 py-0.5 rounded-full">
                            Overdue
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">Not set</span>
                    )}
                  </td>

                  {/* Line Total + PO Payment Summary */}
                  <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                    <div className="font-bold text-white text-sm">₹{itemCalc.total.toLocaleString('en-IN')}</div>
                    {itemCount > 1 && (
                      <div className="text-[10px] text-slate-400">PO Total: ₹{poBk.total.toLocaleString('en-IN')}</div>
                    )}
                    <div className="text-[11px] text-sky-300 mt-0.5">PO Paid: ₹{paid.toLocaleString('en-IN')}</div>
                    <div className="flex items-center justify-end gap-1.5 mt-1">
                      <span className={`text-[10px] border px-1.5 py-0.5 rounded-full ${payBadge.cls}`}>{payBadge.label}</span>
                      {bal > 0 && <span className="text-[11px] text-amber-200">Bal: ₹{bal.toLocaleString('en-IN')}</span>}
                    </div>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`text-xs border rounded-full px-2.5 py-1 font-semibold ${STATUS_BADGE[p.status] || STATUS_BADGE.Pending}`}>
                        {p.status || 'Pending'}
                      </span>
                      {isItemDelivered && p.status !== 'Delivered' && (
                        <span className="text-[10px] font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 px-2 py-0.5 rounded-full">
                          Item Delivered
                        </span>
                      )}
                      {!isItemDelivered && item.shipped && p.status !== 'Shipped' && (
                        <span className="text-[10px] font-semibold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 px-2 py-0.5 rounded-full">
                          Item Shipped
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Per-Medicine Ship / Unship */}
                  {isMaster && (
                    <td className="px-3 py-3.5 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleToggleItemShip(p, itemIdx)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          item.shipped
                            ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/40'
                            : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border-cyan-400/40'
                        }`}
                      >
                        {item.shipped ? (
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

                  {/* Per-Medicine Deliver / Delivered */}
                  {isMaster && (
                    <td className="px-3 py-3.5 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleToggleItemDeliver(p, itemIdx)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          isItemDelivered
                            ? 'bg-emerald-500/30 hover:bg-amber-500/25 text-emerald-100 border-emerald-400/60'
                            : 'bg-slate-950/60 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35'
                        }`}
                        title={isItemDelivered ? 'Click to undo delivered' : 'Mark this medicine delivered'}
                      >
                        {isItemDelivered ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Delivered
                          </>
                        ) : (
                          <>
                            <PackageCheck className="w-3.5 h-3.5" /> Deliver
                          </>
                        )}
                      </button>
                    </td>
                  )}

                  {/* Sent on Portal */}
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

                  {/* Actions */}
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
                          if (confirm(`Delete entire PO ${p.poNumber}?`)) {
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
            {expandedRows.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-slate-500 text-xs">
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
                  Add multiple medicines under one PO with separate delivery dates, GST %, and payment tracking.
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                  Supplier (Shared — Type Name or ID) *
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
                  <Calendar className="w-3 h-3" /> Order Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.orderDate}
                  onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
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

            {/* Per-Medicine Line Items with Individual Expected Delivery Dates */}
            <div className="space-y-3 border-t border-white/10 pt-4">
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

              {form.items.map((it, idx) => {
                const linePreview = calcSingleItemTotal(it);
                return (
                  <div key={idx} className="bg-slate-950/75 border border-white/10 p-3.5 rounded-2xl space-y-3">
                    <div className="grid grid-cols-12 gap-2.5">
                      <div className="col-span-12 sm:col-span-5">
                        <label className="block text-[10px] text-slate-400 mb-1">Medicine #{idx + 1} *</label>
                        <input
                          required
                          list="po-med-catalog"
                          placeholder="Type or select medicine..."
                          value={it.medicine}
                          onChange={(e) => updateItem(idx, 'medicine', e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-3">
                        <label className="block text-[10px] text-slate-400 mb-1">Qty Ordered *</label>
                        <input
                          type="number"
                          required
                          placeholder="Qty Ordered"
                          value={it.qtyOrdered}
                          onChange={(e) => updateItem(idx, 'qtyOrdered', e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-xs tabular-nums"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[10px] text-slate-400 mb-1">Rate (₹)</label>
                        <input
                          type="number"
                          step="any"
                          placeholder="Rate ₹"
                          value={it.rate}
                          onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-xs tabular-nums"
                        />
                      </div>
                      <div className="col-span-12 sm:col-span-2">
                        <label className="block text-[10px] text-slate-400 mb-1">Med GST %</label>
                        <select
                          value={it.gstRate ?? 12}
                          onChange={(e) => updateItem(idx, 'gstRate', Number(e.target.value))}
                          className="w-full rounded-xl bg-slate-900 border border-white/10 px-2.5 py-2 text-xs tabular-nums"
                        >
                          {GST_SLABS.map((g) => (
                            <option key={g} value={g}>{g}%</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2.5 items-end">
                      <div className="col-span-12 sm:col-span-4">
                        <label className="block text-[10px] text-emerald-400 mb-1 flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> Expected Delivery Date (This Medicine)
                        </label>
                        <input
                          type="date"
                          value={it.expectedDeliveryDate || ''}
                          onChange={(e) => updateItem(idx, 'expectedDeliveryDate', e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/10 focus:border-emerald-500 outline-none px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[10px] text-slate-400 mb-1">Dev Charge (₹)</label>
                        <input
                          type="number"
                          step="any"
                          placeholder="0"
                          value={it.devCharge}
                          onChange={(e) => updateItem(idx, 'devCharge', e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-xs tabular-nums"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[10px] text-slate-400 mb-1">Dev GST %</label>
                        <select
                          value={it.devGstRate ?? 18}
                          onChange={(e) => updateItem(idx, 'devGstRate', Number(e.target.value))}
                          className="w-full rounded-xl bg-slate-900 border border-white/10 px-2.5 py-2 text-xs tabular-nums"
                        >
                          {GST_SLABS.map((g) => (
                            <option key={g} value={g}>{g}%</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-12 sm:col-span-4 flex flex-wrap items-center justify-between sm:justify-end gap-1.5">
                        <span className="text-xs font-bold text-emerald-400 tabular-nums mr-1">
                          ₹{linePreview.total.toLocaleString('en-IN')}
                        </span>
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
                        <button
                          type="button"
                          onClick={() => updateItem(idx, 'delivered', !it.delivered)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
                            it.delivered
                              ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                              : 'bg-slate-900 text-slate-400 border-white/10 hover:text-emerald-300'
                          }`}
                        >
                          {it.delivered ? 'Delivered' : 'Deliver'}
                        </button>
                        {form.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                            className="text-rose-400 hover:text-rose-300 p-1.5 rounded-lg hover:bg-rose-500/15"
                            title="Remove medicine row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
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

      {/* Full Professional A4 Purchase Order Summary */}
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
                </div>
              </div>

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

              <table className="w-full text-xs border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white text-left">
                    <th className="py-2.5 px-2.5 border border-slate-700 w-9">#</th>
                    <th className="py-2.5 px-2.5 border border-slate-700">Product / Medicine</th>
                    <th className="py-2.5 px-2.5 border border-slate-700 whitespace-nowrap">Exp. Delivery</th>
                    <th className="py-2.5 px-2.5 border border-slate-700 text-right">Qty</th>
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
                        <td className="py-2.5 px-2.5 border border-slate-200 text-slate-700 tabular-nums whitespace-nowrap">
                          {it.expectedDeliveryDate || printPo.expectedDeliveryDate || '—'}
                        </td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">{it.qtyOrdered}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">₹{Number(it.rate || 0).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">₹{dev.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right tabular-nums">{medGstPct}%{dev > 0 ? ` / ${devGstPct}%` : ''}</td>
                        <td className="py-2.5 px-2.5 border border-slate-200 text-right font-bold tabular-nums">₹{lineTot.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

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
