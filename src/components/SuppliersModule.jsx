import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import {
  Plus,
  Trash2,
  Pencil,
  Phone,
  Mail,
  Building2,
  Search,
  X,
  User,
  MapPin,
  Package,
  FilePlus2,
  History,
  Pill,
} from 'lucide-react';
import { db } from '../firebase';

const emptyContact = () => ({ label: '', phone: '' });

function normalizeContacts(s) {
  if (Array.isArray(s.contacts) && s.contacts.length > 0) return s.contacts;
  if (s.phone || s.contact) return [{ label: s.contact || 'Primary', phone: s.phone || '' }];
  return [emptyContact()];
}

function getPoTotal(p) {
  if (Array.isArray(p.items) && p.items.length > 0) {
    return (
      Math.round(
        p.items.reduce((s, it) => {
          const base = Number(it.qtyOrdered || 0) * Number(it.rate || 0);
          const dev = Number(it.devCharge || 0);
          const medGst = (base * Number(it.gstRate ?? 0)) / 100;
          const devGst = (dev * Number(it.devGstRate ?? it.gstRate ?? 0)) / 100;
          return s + base + dev + medGst + devGst;
        }, 0) * 100
      ) / 100
    );
  }
  return Number(p.totalAmount || 0);
}

function getPoPaid(p) {
  if (Array.isArray(p.payments) && p.payments.length > 0) {
    return p.payments.reduce((s, pay) => s + Number(pay.amount || 0), 0);
  }
  return Number(p.advancePaid || 0);
}

export default function SuppliersModule({ companyId, isMaster, notify, onCreatePo }) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [suppliers, setSuppliers] = useState([]);
  const [pos, setPos] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [form, setForm] = useState({
    supplierCode: '',
    name: '',
    email: '',
    address: '',
    gstNo: '',
    terms: '',
    contacts: [emptyContact()],
  });

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'companies', activeCompany, 'suppliers'), (snap) => {
      setSuppliers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const u2 = onSnapshot(collection(db, 'companies', activeCompany, 'purchaseOrders'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      setPos(list);
    });
    return () => {
      u1();
      u2();
    };
  }, [activeCompany]);

  const generateSupplierCode = () => {
    const prefix = activeCompany === 'asgard' ? 'ASG-SUP' : 'TRB-SUP';
    const existingNums = suppliers
      .map((s) => {
        const m = String(s.supplierCode || '').match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => !Number.isNaN(n));
    const nextNum = Math.max(suppliers.length, ...existingNums, 0) + 1;
    return `${prefix}-${String(nextNum).padStart(3, '0')}`;
  };

  const openNew = () => {
    setEditingId(null);
    setForm({
      supplierCode: generateSupplierCode(),
      name: '',
      email: '',
      address: '',
      gstNo: '',
      terms: '',
      contacts: [emptyContact()],
    });
    setModalOpen(true);
  };

  const openEdit = (s, e) => {
    e?.stopPropagation();
    setEditingId(s.id);
    setForm({
      supplierCode: s.supplierCode || generateSupplierCode(),
      name: s.name || '',
      email: s.email || '',
      address: s.address || '',
      gstNo: s.gstNo || '',
      terms: s.terms || '',
      contacts: normalizeContacts(s),
    });
    setModalOpen(true);
  };

  const updateContact = (idx, field, val) => {
    setForm({
      ...form,
      contacts: form.contacts.map((c, i) => (i === idx ? { ...c, [field]: val } : c)),
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanedContacts = form.contacts.filter((c) => c.label.trim() || c.phone.trim());
    const primary = cleanedContacts[0] || { label: '', phone: '' };
    const payload = {
      supplierCode: form.supplierCode.trim() || generateSupplierCode(),
      name: form.name.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      gstNo: form.gstNo.trim(),
      terms: form.terms.trim(),
      contacts: cleanedContacts,
      contact: primary.label,
      phone: primary.phone,
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      await updateDoc(doc(db, 'companies', activeCompany, 'suppliers', editingId), payload);
      notify?.('Supplier updated');
    } else {
      await addDoc(collection(db, 'companies', activeCompany, 'suppliers'), {
        ...payload,
        createdAt: new Date().toISOString(),
      });
      notify?.('Supplier added');
    }
    setModalOpen(false);
  };

  const getSupplierPos = (supplier) => {
    const targetName = (supplier.name || '').trim().toLowerCase();
    return pos.filter(
      (p) =>
        (p.supplierId && p.supplierId === supplier.id) ||
        (p.supplierCode && supplier.supplierCode && p.supplierCode === supplier.supplierCode) ||
        (p.supplierName || '').trim().toLowerCase() === targetName
    );
  };

  const getStats = (supplier) => {
    const matching = getSupplierPos(supplier);
    const total = matching.reduce((s, p) => s + getPoTotal(p), 0);
    const paid = matching.reduce((s, p) => s + getPoPaid(p), 0);
    return { count: matching.length, total, paid, due: Math.max(0, Math.round((total - paid) * 100) / 100), pos: matching };
  };

  const filtered = suppliers.filter((s) => {
    const contactText = normalizeContacts(s)
      .map((c) => `${c.label} ${c.phone}`)
      .join(' ');
    return `${s.supplierCode || ''} ${s.name || ''} ${contactText} ${s.gstNo || ''} ${s.email || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  const detailStats = selectedSupplier ? getStats(selectedSupplier) : null;
  const detailItems = selectedSupplier
    ? detailStats.pos.flatMap((p) => {
        const items = Array.isArray(p.items) && p.items.length > 0 ? p.items : p.medicine ? [{ medicine: p.medicine, qtyOrdered: p.qtyOrdered, rate: p.rate, devCharge: p.devCharge, gstRate: p.gstRate }] : [];
        return items.map((it) => ({
          poNumber: p.poNumber,
          orderDate: p.orderDate || p.createdAt?.slice(0, 10) || '—',
          status: p.status || 'Pending',
          ...it,
        }));
      })
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Unique ID, supplier name, phone, GST..."
            className="w-full rounded-2xl bg-slate-900/90 border border-white/10 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 outline-none"
          />
        </div>
        {isMaster && (
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40"
          >
            <Plus className="w-4 h-4" /> Add Supplier
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((s) => {
          const st = getStats(s);
          const contactList = normalizeContacts(s).filter((c) => c.label || c.phone);
          const displayId = s.supplierCode || `ID-${s.id.slice(0, 6).toUpperCase()}`;
          return (
            <div
              key={s.id}
              onClick={() => setSelectedSupplier(s)}
              className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-emerald-500/40 cursor-pointer transition group"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30 px-2 py-0.5 rounded-md">
                        {displayId}
                      </span>
                      <h3 className="font-bold text-white text-sm truncate mt-1 group-hover:text-emerald-300 transition">
                        {s.name}
                      </h3>
                      {s.address && (
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 truncate mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" /> {s.address}
                        </div>
                      )}
                    </div>
                  </div>
                  {isMaster && (
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button onClick={(e) => openEdit(s, e)} className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400" title="Edit supplier">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (confirm(`Delete supplier ${s.name}?`)) {
                            await deleteDoc(doc(db, 'companies', activeCompany, 'suppliers', s.id));
                            notify?.('Supplier removed');
                          }
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                        title="Delete supplier"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-1.5">
                  {contactList.map((c, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-slate-950/60 border border-white/5 rounded-xl px-3 py-1.5">
                      <span className="text-slate-300 flex items-center gap-1.5 truncate pr-2">
                        <User className="w-3 h-3 text-emerald-400 shrink-0" />
                        {c.label || 'Contact'}
                      </span>
                      <span className="text-white font-mono text-[11px] flex items-center gap-1 shrink-0">
                        <Phone className="w-3 h-3 text-slate-500" /> {c.phone || '—'}
                      </span>
                    </div>
                  ))}
                  {s.email && (
                    <div className="flex items-center gap-2 text-xs text-slate-400 pt-1 px-1">
                      <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">{s.email}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-white/5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{st.count} Purchase Orders</span>
                  <span className="font-semibold text-emerald-400 tabular-nums">₹{st.total.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono">{s.gstNo ? `GST: ${s.gstNo}` : 'No GST'}</span>
                  <span className="bg-white/5 text-slate-300 px-2 py-0.5 rounded-full">{s.terms || 'Standard'}</span>
                </div>
                {isMaster && onCreatePo && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCreatePo(s);
                    }}
                    className="w-full mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 py-2 text-xs font-semibold transition"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" /> Create PO for this Supplier
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full glass-card rounded-3xl text-center text-slate-500 py-12 text-xs">
            No suppliers found. Add suppliers here and click any card to view full order history or create a PO.
          </div>
        )}
      </div>

      {/* Supplier Detail & Order History Modal */}
      {selectedSupplier && detailStats && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedSupplier(null)}
        >
          <div
            className="w-full max-w-5xl glass-card rounded-3xl p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30 px-2.5 py-0.5 rounded-lg">
                    {selectedSupplier.supplierCode || `ID-${selectedSupplier.id.slice(0, 6).toUpperCase()}`}
                  </span>
                  <h3 className="text-xl font-bold text-white">{selectedSupplier.name}</h3>
                </div>
                <div className="text-xs text-slate-400 mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                  {selectedSupplier.gstNo && <span className="font-mono text-slate-300">GSTIN: {selectedSupplier.gstNo}</span>}
                  {selectedSupplier.email && <span>{selectedSupplier.email}</span>}
                  {selectedSupplier.terms && <span>Terms: {selectedSupplier.terms}</span>}
                  {selectedSupplier.address && <span>{selectedSupplier.address}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isMaster && onCreatePo && (
                  <button
                    onClick={() => {
                      const sup = selectedSupplier;
                      setSelectedSupplier(null);
                      onCreatePo(sup);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white"
                  >
                    <FilePlus2 className="w-4 h-4" /> Create PO
                  </button>
                )}
                <button onClick={() => setSelectedSupplier(null)} className="p-2 rounded-xl hover:bg-white/10 text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-slate-950/80 border border-white/10 p-3.5">
                <div className="text-[11px] text-slate-400">Total Orders</div>
                <div className="text-lg font-bold text-white mt-0.5 tabular-nums">{detailStats.count}</div>
              </div>
              <div className="rounded-2xl bg-slate-950/80 border border-white/10 p-3.5">
                <div className="text-[11px] text-slate-400">Total Ordered Value</div>
                <div className="text-lg font-bold text-emerald-400 mt-0.5 tabular-nums">₹{detailStats.total.toLocaleString('en-IN')}</div>
              </div>
              <div className="rounded-2xl bg-slate-950/80 border border-white/10 p-3.5">
                <div className="text-[11px] text-slate-400">Total Paid</div>
                <div className="text-lg font-bold text-sky-300 mt-0.5 tabular-nums">₹{detailStats.paid.toLocaleString('en-IN')}</div>
              </div>
              <div className="rounded-2xl bg-slate-950/80 border border-amber-500/20 p-3.5">
                <div className="text-[11px] text-amber-300">Balance Due</div>
                <div className="text-lg font-bold text-amber-300 mt-0.5 tabular-nums">₹{detailStats.due.toLocaleString('en-IN')}</div>
              </div>
            </div>

            {/* Contacts */}
            <div className="flex flex-wrap gap-2">
              {normalizeContacts(selectedSupplier)
                .filter((c) => c.label || c.phone)
                .map((c, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5 text-xs bg-slate-950/70 border border-white/10 px-3 py-1.5 rounded-xl">
                    <User className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-slate-300">{c.label || 'Contact'}:</span>
                    <span className="font-mono text-white">{c.phone || '—'}</span>
                  </span>
                ))}
            </div>

            {/* PO Order History */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <History className="w-4 h-4 text-sky-400" /> Purchase Order History ({detailStats.pos.length})
              </h4>
              <div className="rounded-2xl border border-white/10 overflow-x-auto bg-slate-950/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900/90 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2.5">PO #</th>
                      <th className="px-3 py-2.5">Order Date</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5 text-right">Paid</th>
                      <th className="px-3 py-2.5 text-right">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {detailStats.pos.map((p) => {
                      const tot = getPoTotal(p);
                      const pd = getPoPaid(p);
                      return (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-mono font-semibold text-emerald-300">{p.poNumber}</td>
                          <td className="px-3 py-2 text-slate-300">{p.orderDate || p.createdAt?.slice(0, 10) || '—'}</td>
                          <td className="px-3 py-2 text-slate-200">{p.status || 'Pending'}</td>
                          <td className="px-3 py-2 text-right font-semibold text-white tabular-nums">₹{tot.toLocaleString('en-IN')}</td>
                          <td className="px-3 py-2 text-right text-sky-300 tabular-nums">₹{pd.toLocaleString('en-IN')}</td>
                          <td className="px-3 py-2 text-right text-amber-300 tabular-nums">₹{Math.max(0, tot - pd).toLocaleString('en-IN')}</td>
                        </tr>
                      );
                    })}
                    {detailStats.pos.length === 0 && (
                      <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">No purchase orders placed with this supplier yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Itemized Medicine & Rate History */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Pill className="w-4 h-4 text-emerald-400" /> Medicines Ordered & Rate History ({detailItems.length})
              </h4>
              <div className="rounded-2xl border border-white/10 overflow-x-auto bg-slate-950/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900/90 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2.5">Medicine</th>
                      <th className="px-3 py-2.5">PO # & Date</th>
                      <th className="px-3 py-2.5 text-right">Qty Ord</th>
                      <th className="px-3 py-2.5 text-right">Rate (₹)</th>
                      <th className="px-3 py-2.5 text-right">Dev (₹)</th>
                      <th className="px-3 py-2.5 text-right">GST</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {detailItems.map((it, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-semibold text-white">{it.medicine}</td>
                        <td className="px-3 py-2 text-slate-400 font-mono">{it.poNumber} • {it.orderDate}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-200">{it.qtyOrdered || 0}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-emerald-300 font-semibold">₹{Number(it.rate || 0).toLocaleString('en-IN')}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-300">₹{Number(it.devCharge || 0).toLocaleString('en-IN')}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-400">
                          {it.gstRate ?? 0}%{Number(it.devCharge || 0) > 0 ? ` / ${it.devGstRate ?? it.gstRate ?? 0}%` : ''}
                        </td>
                      </tr>
                    ))}
                    {detailItems.length === 0 && (
                      <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">No medicine items ordered yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Supplier Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="w-full max-w-2xl glass-card rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">{editingId ? 'Edit Supplier' : 'Add Supplier'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Unique Supplier ID</label>
                <input
                  required
                  value={form.supplierCode}
                  onChange={(e) => setForm({ ...form, supplierCode: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono text-sky-300"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Supplier / Manufacturer Name *</label>
                <input
                  required
                  placeholder="Supplier Name *"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm"
                />
              </div>
              <input placeholder="Email ID" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="GST Number" value={form.gstNo} onChange={(e) => setForm({ ...form, gstNo: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono" />
              <input placeholder="Factory / Office Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Payment Terms (e.g. 30 Days)" value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
            </div>

            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">Mobile Numbers & Designations</label>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, contacts: [...form.contacts, emptyContact()] })}
                  className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Another Number
                </button>
              </div>
              {form.contacts.map((c, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    placeholder="Name / Designation (e.g. Rajesh - Dispatch)"
                    value={c.label}
                    onChange={(e) => updateContact(idx, 'label', e.target.value)}
                    className="col-span-6 rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs"
                  />
                  <input
                    type="tel"
                    placeholder="Mobile Number"
                    value={c.phone}
                    onChange={(e) => updateContact(idx, 'phone', e.target.value)}
                    className="col-span-5 rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs font-mono"
                  />
                  <div className="col-span-1 flex justify-end">
                    {form.contacts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, contacts: form.contacts.filter((_, i) => i !== idx) })}
                        className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs font-medium">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">Save Supplier</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
