import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot } from 'firebase/firestore';
import { Plus, Trash2, Phone, Mail, Building2 } from 'lucide-react';
import { db } from '../firebase';

export default function SuppliersModule({ companyId, isMaster }) {
  const [suppliers, setSuppliers] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', contact: '', phone: '', email: '', gstNo: '', terms: '' });

  useEffect(() => {
    return onSnapshot(collection(db, 'companies', companyId, 'suppliers'), (snap) => {
      setSuppliers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, [companyId]);

  const handleAdd = async (e) => {
    e.preventDefault();
    await addDoc(collection(db, 'companies', companyId, 'suppliers'), {
      ...form,
      createdAt: new Date().toISOString(),
    });
    setForm({ name: '', contact: '', phone: '', email: '', gstNo: '', terms: '' });
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Suppliers Directory</h2>
        {isMaster && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-medium text-white"
          >
            <Plus className="w-4 h-4" /> Add Supplier
          </button>
        )}
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="rounded-2xl border border-slate-800 bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required placeholder="Supplier Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="Contact Person" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="GST No." value={form.gstNo} onChange={(e) => setForm({ ...form, gstNo: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="Payment Terms (e.g. 30 Days)" value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium">Save Supplier</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {suppliers.map((s) => (
          <div key={s.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-400" />
                  <h3 className="font-semibold text-white">{s.name}</h3>
                </div>
                {isMaster && (
                  <button onClick={() => deleteDoc(doc(db, 'companies', companyId, 'suppliers', s.id))} className="text-rose-400 hover:text-rose-300">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="text-xs text-slate-400 mt-2 space-y-1">
                {s.contact && <div>Contact: {s.contact}</div>}
                {s.phone && <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> {s.phone}</div>}
                {s.email && <div className="flex items-center gap-1.5"><Mail className="w-3 h-3" /> {s.email}</div>}
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-800 text-slate-400">
              <span>{s.gstNo ? `GST: ${s.gstNo}` : 'No GST'}</span>
              <span className="text-emerald-400 font-medium">{s.terms || 'Standard'}</span>
            </div>
          </div>
        ))}
        {suppliers.length === 0 && (
          <div className="col-span-full text-center text-slate-500 py-8">No suppliers added yet.</div>
        )}
      </div>
    </div>
  );
}
