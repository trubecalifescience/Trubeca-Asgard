import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Plus, Upload, Eye, Trash2, CheckCircle2, XCircle, Search } from 'lucide-react';
import { db } from '../firebase';
import { DOC_TYPES, uploadCustomerDoc, deleteCustomerDoc } from '../services/customerDocs';

export default function CustomersModule({ companyId, isMaster, canWrite }) {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', contact: '', phone: '', gstNo: '', dlNo: '', fssaiNo: '' });
  const [uploading, setUploading] = useState('');

  useEffect(() => {
    return onSnapshot(collection(db, 'companies', companyId, 'customers'), (snap) => {
      setCustomers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, [companyId]);

  const handleAdd = async (e) => {
    e.preventDefault();
    await addDoc(collection(db, 'companies', companyId, 'customers'), {
      ...form,
      docs: {},
      createdAt: new Date().toISOString(),
    });
    setForm({ name: '', contact: '', phone: '', gstNo: '', dlNo: '', fssaiNo: '' });
    setShowAdd(false);
  };

  const handleFileUpload = async (customer, docKey, file) => {
    if (!file) return;
    setUploading(`${customer.id}_${docKey}`);
    try {
      const meta = await uploadCustomerDoc(companyId, customer.id, docKey, file);
      const nextDocs = { ...(customer.docs || {}), [docKey]: meta };
      await updateDoc(doc(db, 'companies', companyId, 'customers', customer.id), { docs: nextDocs });
    } finally {
      setUploading('');
    }
  };

  const handleDocDelete = async (customer, docKey) => {
    const existing = customer.docs?.[docKey];
    if (!existing) return;
    await deleteCustomerDoc(existing.path);
    const nextDocs = { ...(customer.docs || {}) };
    delete nextDocs[docKey];
    await updateDoc(doc(db, 'companies', companyId, 'customers', customer.id), { docs: nextDocs });
  };

  const handleDeleteCustomer = async (customerId) => {
    if (!confirm('Delete this customer record?')) return;
    await deleteDoc(doc(db, 'companies', companyId, 'customers', customerId));
  };

  const filtered = customers.filter((c) =>
    `${c.name || ''} ${c.contact || ''} ${c.phone || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers..."
            className="w-full rounded-xl bg-slate-900 border border-slate-800 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 outline-none"
          />
        </div>
        {(isMaster || canWrite) && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition"
          >
            <Plus className="w-4 h-4" /> Add Customer
          </button>
        )}
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required placeholder="Company / Customer Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="Contact Person" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="GST No." value={form.gstNo} onChange={(e) => setForm({ ...form, gstNo: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="DL No." value={form.dlNo} onChange={(e) => setForm({ ...form, dlNo: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <input placeholder="FSSAI No." value={form.fssaiNo} onChange={(e) => setForm({ ...form, fssaiNo: e.target.value })} className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium">Save Customer</button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-900 text-slate-400 text-xs uppercase border-b border-slate-800">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Contact</th>
              {DOC_TYPES.map((d) => (
                <th key={d.key} className="px-3 py-3 text-center">{d.short}</th>
              ))}
              {isMaster && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-slate-800/40 transition">
                <td className="px-4 py-3">
                  <div className="font-semibold text-white">{c.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {c.gstNo ? `GST: ${c.gstNo}` : ''} {c.fssaiNo ? `• FSSAI: ${c.fssaiNo}` : ''}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-300">
                  <div>{c.contact || '—'}</div>
                  <div className="text-xs text-slate-500">{c.phone || ''}</div>
                </td>
                {DOC_TYPES.map((d) => {
                  const fileMeta = c.docs?.[d.key];
                  const isBusy = uploading === `${c.id}_${d.key}`;
                  return (
                    <td key={d.key} className="px-3 py-3 text-center">
                      {fileMeta?.url ? (
                        <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-1 text-xs text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <a href={fileMeta.url} target="_blank" rel="noreferrer" className="hover:underline" title="View document">
                            <Eye className="w-3.5 h-3.5" />
                          </a>
                          {isMaster && (
                            <button onClick={() => handleDocDelete(c, d.key)} className="text-rose-400 hover:text-rose-300" title="Remove">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ) : (isMaster || canWrite) ? (
                        <label className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1 text-xs text-slate-300 transition">
                          <Upload className="w-3 h-3" />
                          <span>{isBusy ? '...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            className="hidden"
                            disabled={isBusy}
                            onChange={(e) => handleFileUpload(c, d.key, e.target.files?.[0])}
                          />
                        </label>
                      ) : (
                        <XCircle className="w-4 h-4 text-slate-600 inline" />
                      )}
                    </td>
                  );
                })}
                {isMaster && (
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => handleDeleteCustomer(c.id)} className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No customers found. Click "Add Customer" to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
