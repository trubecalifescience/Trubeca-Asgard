import { useEffect, useState } from 'react';
import { collection, addDoc, getDocs, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { Plus, Trash2, Phone } from 'lucide-react';
import { db } from '../firebase';

export default function SuppliersModule({ companyId, isMaster }) {
  const [suppliers, setSuppliers] = useState([]);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [gstin, setGstin] = useState('');
  const [contacts, setContacts] = useState([{ phone: '', designation: '' }]);

  async function loadSuppliers() {
    const snap = await getDocs(collection(db, 'companies', companyId, 'suppliers'));
    setSuppliers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }

  useEffect(() => {
    loadSuppliers();
  }, [companyId]);

  function addContactRow() {
    setContacts((prev) => [...prev, { phone: '', designation: '' }]);
  }

  function updateContact(idx, field, value) {
    setContacts((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c)));
  }

  function removeContact(idx) {
    setContacts((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!isMaster) return;

    await addDoc(collection(db, 'companies', companyId, 'suppliers'), {
      name: name.trim(),
      city: city.trim(),
      gstin: gstin.trim(),
      contacts: contacts.filter((c) => c.phone.trim()),
      createdAt: serverTimestamp(),
    });

    setName('');
    setCity('');
    setGstin('');
    setContacts([{ phone: '', designation: '' }]);
    await loadSuppliers();
  }

  async function handleDelete(id) {
    if (!isMaster) return;
    await deleteDoc(doc(db, 'companies', companyId, 'suppliers', id));
    await loadSuppliers();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <h2 className="text-white font-semibold">Add Supplier ({companyId.toUpperCase()})</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="Supplier Firm Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
          <input
            placeholder="City / Location"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
          <input
            placeholder="GSTIN"
            value={gstin}
            onChange={(e) => setGstin(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Phone Numbers & Designations</span>
            <button
              type="button"
              onClick={addContactRow}
              className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Another Number
            </button>
          </div>

          {contacts.map((c, idx) => (
            <div key={idx} className="grid sm:grid-cols-12 gap-2 items-center">
              <input
                placeholder="Phone Number"
                value={c.phone}
                onChange={(e) => updateContact(idx, 'phone', e.target.value)}
                className="sm:col-span-5 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              />
              <input
                placeholder="Designation (e.g. Designer, Factory Head)"
                value={c.designation}
                onChange={(e) => updateContact(idx, 'designation', e.target.value)}
                className="sm:col-span-6 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              />
              {contacts.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeContact(idx)}
                  className="sm:col-span-1 text-rose-400 hover:text-rose-300 flex justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500"
        >
          Save Supplier
        </button>
      </form>

      <div className="grid md:grid-cols-2 gap-4">
        {suppliers.map((s) => (
          <div key={s.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-white font-semibold">{s.name}</h3>
                <p className="text-xs text-slate-400">
                  {s.city || '—'} • GST: {s.gstin || '—'}
                </p>
              </div>
              {isMaster && (
                <button onClick={() => handleDelete(s.id)} className="text-rose-400 hover:text-rose-300">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="space-y-1 pt-1">
              {(s.contacts || []).map((c, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="font-medium text-white">{c.phone}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {c.designation || 'General'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
