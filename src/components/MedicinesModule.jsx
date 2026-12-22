import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Plus, Trash2, Pencil, Search, Database, X } from 'lucide-react';
import { db } from '../firebase';
import { SEED_MEDICINES } from '../data/seedMedicines';

export default function MedicinesModule({ companyId, isMaster, notify }) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [fsMeds, setFsMeds] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    composition: '',
    packSize: '',
    packingStyle: '',
    category: 'Tablet & Capsules',
    mrp: '',
    rate: '',
  });

  useEffect(() => {
    setCatFilter('All');
    return onSnapshot(collection(db, 'companies', activeCompany, 'medicines'), (snap) => {
      setFsMeds(snap.docs.map((d) => ({ id: d.id, _fromDb: true, ...d.data() })));
    });
  }, [activeCompany]);

  const seedList = useMemo(
    () =>
      (SEED_MEDICINES[activeCompany] || []).map((m, idx) => ({
        id: `seed_${activeCompany}_${idx}`,
        _fromDb: false,
        ...m,
      })),
    [activeCompany]
  );

  const meds = useMemo(() => [...fsMeds, ...seedList], [fsMeds, seedList]);

  const categoryCounts = useMemo(() => {
    const map = { All: meds.length };
    meds.forEach((m) => {
      const c = m.category || 'Other';
      map[c] = (map[c] || 0) + 1;
    });
    return Object.entries(map);
  }, [meds]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      mrp: Number(form.mrp || 0),
      rate: Number(form.rate || 0),
      updatedAt: new Date().toISOString(),
    };
    if (editingId && !String(editingId).startsWith('seed_')) {
      await updateDoc(doc(db, 'companies', activeCompany, 'medicines', editingId), payload);
      notify?.('Medicine updated');
    } else {
      await addDoc(collection(db, 'companies', activeCompany, 'medicines'), {
        ...payload,
        createdAt: new Date().toISOString(),
      });
      notify?.('Medicine added to catalog');
    }
    setShowModal(false);
    setEditingId(null);
  };

  const filtered = meds.filter((m) => {
    const matchesCat = catFilter === 'All' || (m.category || 'Other') === catFilter;
    const matchesQ = `${m.name || ''} ${m.composition || ''} ${m.packSize || ''} ${m.category || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesCat && matchesQ;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${meds.length} products by name or salt...`}
            className="w-full rounded-2xl bg-slate-900/90 border border-white/10 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 outline-none"
          />
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full tabular-nums">
            <Database className="w-3.5 h-3.5" /> {seedList.length} Preloaded • {fsMeds.length} Custom
          </span>
          {isMaster && (
            <button
              onClick={() => {
                setEditingId(null);
                setForm({ name: '', composition: '', packSize: '', packingStyle: '', category: 'Tablet & Capsules', mrp: '', rate: '' });
                setShowModal(true);
              }}
              className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40"
            >
              <Plus className="w-4 h-4" /> Add Medicine
            </button>
          )}
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {categoryCounts.map(([cat, count]) => (
          <button
            key={cat}
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
              catFilter === cat
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-slate-900/80 text-slate-400 border-white/10 hover:text-white hover:border-white/20'
            }`}
          >
            {cat} <span className="opacity-70 ml-1 tabular-nums">({count})</span>
          </button>
        ))}
      </div>

      <div className="glass-card rounded-3xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-950/60 text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/5">
            <tr>
              <th className="px-4 py-3.5">Product Name</th>
              <th className="px-4 py-3.5">Composition</th>
              <th className="px-4 py-3.5">Pack & Style</th>
              <th className="px-4 py-3.5">Category</th>
              <th className="px-4 py-3.5 text-right">MRP</th>
              <th className="px-4 py-3.5 text-right">Trade Rate</th>
              {isMaster && <th className="px-4 py-3.5 text-right">Source</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((m) => (
              <tr key={m.id} className="hover:bg-white/[0.03] transition">
                <td className="px-4 py-3 font-semibold text-white whitespace-nowrap">{m.name}</td>
                <td className="px-4 py-3 text-slate-300 text-xs max-w-md leading-relaxed">{m.composition || '—'}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="text-xs text-slate-200">{m.packSize || '—'}</div>
                  {m.packingStyle && <div className="text-[10px] text-slate-500">{m.packingStyle}</div>}
                </td>
                <td className="px-4 py-3">
                  <span className="text-[11px] bg-white/5 text-slate-300 border border-white/10 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                    {m.category || 'Other'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-slate-300 whitespace-nowrap tabular-nums">
                  {m.mrp ? `₹${Number(m.mrp).toLocaleString('en-IN')}` : '—'}
                </td>
                <td className="px-4 py-3 text-right text-emerald-400 font-semibold whitespace-nowrap tabular-nums">
                  {m.rate ? `₹${Number(m.rate).toLocaleString('en-IN')}` : '—'}
                </td>
                {isMaster && (
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {m._fromDb ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingId(m.id);
                            setForm({
                              name: m.name || '',
                              composition: m.composition || '',
                              packSize: m.packSize || '',
                              packingStyle: m.packingStyle || '',
                              category: m.category || 'Tablet & Capsules',
                              mrp: m.mrp || '',
                              rate: m.rate || '',
                            });
                            setShowModal(true);
                          }}
                          className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            await deleteDoc(doc(db, 'companies', activeCompany, 'medicines', m.id));
                            notify?.('Custom medicine removed');
                          }}
                          className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Catalog</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-xl glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">{editingId ? 'Edit Medicine' : 'Add Custom Medicine'}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder="Product Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Composition / Salt" value={form.composition} onChange={(e) => setForm({ ...form, composition: e.target.value })} className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Pack Size (e.g. 10*10)" value={form.packSize} onChange={(e) => setForm({ ...form, packSize: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="Packing Style (e.g. Alu/Alu)" value={form.packingStyle} onChange={(e) => setForm({ ...form, packingStyle: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input type="number" step="any" placeholder="MRP (₹)" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input type="number" step="any" placeholder="Trade Rate (₹)" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs font-medium">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">Save Medicine</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
