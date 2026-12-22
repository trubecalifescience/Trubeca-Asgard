import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Plus, Trash2, Pencil, Phone, Mail, Building2, Search, X } from 'lucide-react';
import { db } from '../firebase';

export default function SuppliersModule({ companyId, isMaster, notify }) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [suppliers, setSuppliers] = useState([]);
  const [pos, setPos] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', contact: '', phone: '', email: '', gstNo: '', terms: '' });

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

  const handleSave = async (e) => {
    e.preventDefault();
    if (editingId) {
      await updateDoc(doc(db, 'companies', activeCompany, 'suppliers', editingId), {
        ...form,
        updatedAt: new Date().toISOString(),
      });
      notify?.('Supplier updated');
    } else {
      await addDoc(collection(db, 'companies', activeCompany, 'suppliers'), {
        ...form,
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

  const filtered = suppliers.filter((s) =>
    `${s.name || ''} ${s.contact || ''} ${s.gstNo || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suppliers..."
            className="w-full rounded-2xl bg-slate-900/90 border border-white/10 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 outline-none"
          />
        </div>
        {isMaster && (
          <button
            onClick={() => {
              setEditingId(null);
              setForm({ name: '', contact: '', phone: '', email: '', gstNo: '', terms: '' });
              setModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40"
          >
            <Plus className="w-4 h-4" /> Add Supplier
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((s) => {
          const st = getStats(s.name);
          return (
            <div key={s.id} className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-white/15 transition">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-sm">{s.name}</h3>
                      {s.contact && <div className="text-[11px] text-slate-400">{s.contact}</div>}
                    </div>
                  </div>
                  {isMaster && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingId(s.id);
                          setForm({
                            name: s.name || '',
                            contact: s.contact || '',
                            phone: s.phone || '',
                            email: s.email || '',
                            gstNo: s.gstNo || '',
                            terms: s.terms || '',
                          });
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400"
                      >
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

                <div className="text-xs text-slate-400 mt-4 space-y-1.5">
                  {s.phone && <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-500" /> {s.phone}</div>}
                  {s.email && <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-500" /> {s.email}</div>}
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
            No suppliers added yet. Add suppliers here and they will automatically appear in your PO dropdown.
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-xl glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">{editingId ? 'Edit Supplier' : 'Add Supplier'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder="Supplier / Manufacturer Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Contact Person" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="GST Number" value={form.gstNo} onChange={(e) => setForm({ ...form, gstNo: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono" />
              <input placeholder="Payment Terms (e.g. 30 Days)" value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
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
