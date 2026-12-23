import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { Plus, Trash2, Pencil, Search, Database, X, Camera, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { db, storage } from '../firebase';
import { SEED_MEDICINES } from '../data/seedMedicines';
import { compressImage } from '../utils/compressImage';

export default function MedicinesModule({ companyId, isMaster, notify }) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [fsMeds, setFsMeds] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [uploadingId, setUploadingId] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState(null);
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

  // Merge Firestore overrides/custom items with preloaded items (hiding deleted ones)
  const meds = useMemo(() => {
    const fsById = new Map(fsMeds.map((m) => [m.id, m]));
    const seedRaw = SEED_MEDICINES[activeCompany] || [];
    const mergedSeed = [];
    seedRaw.forEach((m, idx) => {
      const seedId = `seed_${activeCompany}_${idx}`;
      const override = fsById.get(seedId);
      if (override?.deleted) return;
      if (override) {
        mergedSeed.push({ ...m, ...override, id: seedId, _isSeed: true });
      } else {
        mergedSeed.push({ id: seedId, _fromDb: false, _isSeed: true, ...m });
      }
    });
    const customOnly = fsMeds.filter(
      (m) => !String(m.id).startsWith(`seed_${activeCompany}_`) && !m.deleted
    );
    return [...customOnly, ...mergedSeed];
  }, [fsMeds, activeCompany]);

  const categoryCounts = useMemo(() => {
    const map = { All: meds.length };
    meds.forEach((m) => {
      const c = m.category || 'Other';
      map[c] = (map[c] || 0) + 1;
    });
    return Object.entries(map);
  }, [meds]);

  const openNew = () => {
    setEditingId(null);
    setForm({
      name: '',
      composition: '',
      packSize: '',
      packingStyle: '',
      category: 'Tablet & Capsules',
      mrp: '',
      rate: '',
    });
    setShowModal(true);
  };

  const openEdit = (m) => {
    setEditingId(m.id);
    setForm({
      name: m.name || '',
      composition: m.composition || '',
      packSize: m.packSize || '',
      packingStyle: m.packingStyle || '',
      category: m.category || 'Tablet & Capsules',
      mrp: m.mrp ?? '',
      rate: m.rate ?? '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name.trim(),
      composition: form.composition.trim(),
      packSize: form.packSize.trim(),
      packingStyle: form.packingStyle.trim(),
      category: form.category.trim() || 'Other',
      mrp: Number(form.mrp || 0),
      rate: Number(form.rate || 0),
      deleted: false,
      updatedAt: new Date().toISOString(),
    };
    if (editingId) {
      await setDoc(doc(db, 'companies', activeCompany, 'medicines', editingId), payload, { merge: true });
      notify?.('Medicine updated');
    } else {
      await addDoc(collection(db, 'companies', activeCompany, 'medicines'), {
        ...payload,
        createdAt: new Date().toISOString(),
      });
      notify?.('Medicine added');
    }
    setShowModal(false);
    setEditingId(null);
  };

  const handleDeleteMedicine = async (m) => {
    if (!confirm(`Delete ${m.name}?`)) return;
    if (m.photoPath) {
      try {
        await deleteObject(ref(storage, m.photoPath));
      } catch {
        // Ignore if already removed
      }
    }
    if (m._isSeed) {
      await setDoc(
        doc(db, 'companies', activeCompany, 'medicines', m.id),
        { deleted: true, photoUrl: '', photoPath: '', updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } else {
      await deleteDoc(doc(db, 'companies', activeCompany, 'medicines', m.id));
    }
    notify?.(`${m.name} removed`);
  };

  const handlePhotoUpload = async (med, file) => {
    if (!file) return;
    setUploadingId(med.id);
    try {
      const processed = await compressImage(file, 1200, 0.8);
      const safeName = `photo_${Date.now()}_${processed.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const path = `companies/${activeCompany}/medicines/${med.id}/${safeName}`;
      const storageRef = ref(storage, path);
      await uploadBytes(storageRef, processed, { contentType: processed.type || 'image/jpeg' });
      const url = await getDownloadURL(storageRef);

      if (med.photoPath) {
        try {
          await deleteObject(ref(storage, med.photoPath));
        } catch {
          // Ignore if already removed
        }
      }

      const medRef = doc(db, 'companies', activeCompany, 'medicines', med.id);
      await setDoc(
        medRef,
        {
          name: med.name || '',
          composition: med.composition || '',
          packSize: med.packSize || '',
          packingStyle: med.packingStyle || '',
          category: med.category || 'Tablet & Capsules',
          mrp: Number(med.mrp || 0),
          rate: Number(med.rate || 0),
          photoUrl: url,
          photoPath: path,
          deleted: false,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      notify?.(`Photo saved for ${med.name}`);
    } catch (err) {
      alert(`Photo upload failed: ${err?.message || 'Check Firebase Storage rules'}`);
    } finally {
      setUploadingId('');
    }
  };

  const handlePhotoDelete = async (med) => {
    if (!med.photoUrl || !confirm(`Remove photo for ${med.name}?`)) return;
    try {
      if (med.photoPath) {
        await deleteObject(ref(storage, med.photoPath));
      }
    } catch {
      // Ignore if already removed
    }
    await updateDoc(doc(db, 'companies', activeCompany, 'medicines', med.id), {
      photoUrl: '',
      photoPath: '',
      updatedAt: new Date().toISOString(),
    });
    setPreviewPhoto(null);
    notify?.(`Photo removed for ${med.name}`);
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
            <Database className="w-3.5 h-3.5" /> {meds.length} Medicines
          </span>
          {isMaster && (
            <button
              onClick={openNew}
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
              <th className="px-4 py-3.5">Photo</th>
              <th className="px-4 py-3.5">Product Name</th>
              <th className="px-4 py-3.5">Composition</th>
              <th className="px-4 py-3.5">Pack & Style</th>
              <th className="px-4 py-3.5">Category</th>
              <th className="px-4 py-3.5 text-right">MRP</th>
              <th className="px-4 py-3.5 text-right">Trade Rate</th>
              {isMaster && <th className="px-4 py-3.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((m) => {
              const isBusy = uploadingId === m.id;
              return (
                <tr key={m.id} className="hover:bg-white/[0.03] transition">
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {m.photoUrl ? (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setPreviewPhoto(m)}
                          className="w-11 h-11 rounded-xl overflow-hidden border border-white/15 bg-slate-950 hover:border-emerald-400 transition shrink-0"
                          title="View full photo"
                        >
                          <img src={m.photoUrl} alt={m.name} className="w-full h-full object-cover" />
                        </button>
                        {isMaster && (
                          <label
                            className="cursor-pointer p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
                            title="Replace photo"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={isBusy}
                              onChange={(e) => handlePhotoUpload(m, e.target.files?.[0])}
                            />
                          </label>
                        )}
                      </div>
                    ) : isMaster ? (
                      <label className="cursor-pointer inline-flex items-center gap-1 rounded-xl bg-white/5 hover:bg-emerald-600/20 border border-white/10 hover:border-emerald-500/40 px-2.5 py-1.5 text-[11px] text-slate-300 transition">
                        <Camera className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isBusy ? '...' : 'Add'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={isBusy}
                          onChange={(e) => handlePhotoUpload(m, e.target.files?.[0])}
                        />
                      </label>
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-slate-950/60 border border-white/5 flex items-center justify-center text-slate-600">
                        <ImageIcon className="w-4 h-4" />
                      </div>
                    )}
                  </td>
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
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400"
                          title="Edit medicine"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMedicine(m)}
                          className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                          title="Delete medicine"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={isMaster ? 8 : 7} className="px-4 py-10 text-center text-slate-500 text-xs">
                  No medicines match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Medicine Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-xl glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">{editingId ? 'Edit Medicine' : 'Add Medicine'}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Product Name *</label>
                <input
                  required
                  placeholder="Product Name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Category</label>
                <input
                  placeholder="e.g. Tablet & Capsules"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Composition / Salt</label>
                <input
                  placeholder="Composition / Salt"
                  value={form.composition}
                  onChange={(e) => setForm({ ...form, composition: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Pack Size</label>
                <input
                  placeholder="e.g. 10*10"
                  value={form.packSize}
                  onChange={(e) => setForm({ ...form, packSize: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Packing Style</label>
                <input
                  placeholder="e.g. Alu/Alu"
                  value={form.packingStyle}
                  onChange={(e) => setForm({ ...form, packingStyle: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">MRP (₹)</label>
                <input
                  type="number"
                  step="any"
                  placeholder="0"
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3.5 py-2.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Trade Rate (₹)</label>
                <input
                  type="number"
                  step="any"
                  placeholder="0"
                  value={form.rate}
                  onChange={(e) => setForm({ ...form, rate: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 focus:border-emerald-500 outline-none px-3.5 py-2.5 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs font-medium">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">
                {editingId ? 'Save Changes' : 'Save Medicine'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Medicine Photo Lightbox Preview */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="w-full max-w-2xl glass-card rounded-3xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate">{previewPhoto.name}</h4>
                <p className="text-xs text-slate-400 truncate">{previewPhoto.composition || previewPhoto.packSize}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewPhoto.photoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-xl text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open
                </a>
                {isMaster && (
                  <button
                    onClick={() => handlePhotoDelete(previewPhoto)}
                    className="inline-flex items-center gap-1 text-xs bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 px-3 py-1.5 rounded-xl"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
                <button onClick={() => setPreviewPhoto(null)} className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden bg-slate-950 border border-white/10 max-h-[70vh] flex items-center justify-center">
              <img src={previewPhoto.photoUrl} alt={previewPhoto.name} className="max-h-[68vh] object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
