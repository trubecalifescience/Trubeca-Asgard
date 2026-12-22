import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Plus, Trash2, Pencil, Phone, Mail, Building2, Search, X, User, MapPin } from 'lucide-react';
import { db } from '../firebase';

const emptyContact = () => ({ label: '', phone: '' });

function normalizeContacts(s) {
  if (Array.isArray(s.contacts) && s.contacts.length > 0) return s.contacts;
  if (s.phone || s.contact) return [{ label: s.contact || 'Primary', phone: s.phone || '' }];
  return [emptyContact()];
}

export default function SuppliersModule({ companyId, isMaster, notify }) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [suppliers, setSuppliers] = useState([]);
  const [pos, setPos] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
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
      setPos(snap.docs.map((d) => d.data()));
    });
    return () => {
      u1();
      u2();
    };
  }, [activeCompany]);

  const openNew = () => {
    setEditingId(null);
    setForm({ name: '', email: '', address: '', gstNo: '', terms: '', contacts: [emptyContact()] });
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditingId(s.id);
    setForm({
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

  const getStats = (name) => {
    const matching = pos.filter((p) => (p.supplierName || '').trim().toLowerCase() === (name || '').trim().toLowerCase());
    const total = matching.reduce((s, p) => s + Number(p.totalAmount || 0), 0);
    return { count: matching.length, total };
  };

  const filtered = suppliers.filter((s) => {
    const contactText = normalizeContacts(s)
      .map((c) => `${c.label} ${c.phone}`)
      .join(' ');
    return `${s.name || ''} ${contactText} ${s.gstNo || ''} ${s.email || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suppliers, contact person, phone..."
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
          const st = getStats(s.name);
          const contactList = normalizeContacts(s).filter((c) => c.label || c.phone);
          return (
            <div key={s.id} className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-white/15 transition">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-white text-sm truncate">{s.name}</h3>
                      {s.address && (
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 truncate mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" /> {s.address}
                        </div>
                      )}
                    </div>
                  </div>
                  {isMaster && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          if (confirm(`Delete supplier ${s.name}?`)) {
                            await deleteDoc(doc(db, 'companies', activeCompany, 'suppliers', s.id));
                            notify?.('Supplier removed');
                          }
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Multiple Contacts */}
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

              <div className="pt-3 border-t border-white/5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{st.count} Purchase Orders</span>
                  <span className="font-semibold text-emerald-400 tabular-nums">₹{st.total.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono">{s.gstNo ? `GST: ${s.gstNo}` : 'No GST'}</span>
                  <span className="bg-white/5 text-slate-300 px-2 py-0.5 rounded-full">{s.terms || 'Standard'}</span>
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full glass-card rounded-3xl text-center text-slate-500 py-12 text-xs">
            No suppliers added yet. Add suppliers here and they will automatically populate your PO supplier dropdown.
          </div>
        )}
      </div>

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
              <input required placeholder="Supplier / Manufacturer Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Email ID" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="GST Number" value={form.gstNo} onChange={(e) => setForm({ ...form, gstNo: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono" />
              <input placeholder="Factory / Office Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Payment Terms (e.g. 30 Days)" value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
            </div>

            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">Contact Numbers & Designations</label>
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
                    placeholder="Phone Number"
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
