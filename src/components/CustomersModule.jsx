import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import {
  Plus,
  Upload,
  Eye,
  Trash2,
  CheckCircle2,
  XCircle,
  Search,
  Pencil,
  X,
  ExternalLink,
  FileCheck2,
  Mail,
  Percent,
  Phone,
  StickyNote,
} from 'lucide-react';
import { db } from '../firebase';
import { DOC_TYPES, uploadCustomerDoc, deleteCustomerDoc } from '../services/customerDocs';

const emptyContact = () => ({ label: '', phone: '' });

function normalizeContacts(c) {
  if (Array.isArray(c.contacts) && c.contacts.length > 0) return c.contacts;
  if (c.phone || c.contact) return [{ label: c.contact || 'Primary', phone: c.phone || '' }];
  return [emptyContact()];
}

export default function CustomersModule({ companyId, isMaster, canWrite, notify }) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    customerCode: '',
    name: '',
    email: '',
    city: '',
    discountPct: '',
    gstNo: '',
    dlNo: '',
    fssaiNo: '',
    panNo: '',
    aadhaarNo: '',
    notes: '',
    contacts: [emptyContact()],
  });
  const [uploading, setUploading] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);

  useEffect(() => {
    return onSnapshot(collection(db, 'companies', activeCompany, 'customers'), (snap) => {
      setCustomers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, [activeCompany]);

  const generateCustomerCode = () => {
    const prefix = activeCompany === 'asgard' ? 'ASG-CUST' : 'TRB-CUST';
    const existingNums = customers
      .map((c) => {
        const m = String(c.customerCode || '').match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => !Number.isNaN(n));
    const nextNum = Math.max(customers.length, ...existingNums, 0) + 1;
    return `${prefix}-${String(nextNum).padStart(3, '0')}`;
  };

  const openNew = () => {
    setEditingId(null);
    setForm({
      customerCode: generateCustomerCode(),
      name: '',
      email: '',
      city: '',
      discountPct: '',
      gstNo: '',
      dlNo: '',
      fssaiNo: '',
      panNo: '',
      aadhaarNo: '',
      notes: '',
      contacts: [emptyContact()],
    });
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingId(c.id);
    setForm({
      customerCode: c.customerCode || generateCustomerCode(),
      name: c.name || '',
      email: c.email || '',
      city: c.city || '',
      discountPct: c.discountPct ?? '',
      gstNo: c.gstNo || '',
      dlNo: c.dlNo || '',
      fssaiNo: c.fssaiNo || '',
      panNo: c.panNo || '',
      aadhaarNo: c.aadhaarNo || '',
      notes: c.notes || '',
      contacts: normalizeContacts(c),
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
      customerCode: form.customerCode.trim() || generateCustomerCode(),
      name: form.name.trim(),
      email: form.email.trim(),
      city: form.city.trim(),
      discountPct: form.discountPct !== '' ? Number(form.discountPct) : 0,
      gstNo: form.gstNo.trim(),
      dlNo: form.dlNo.trim(),
      fssaiNo: form.fssaiNo.trim(),
      panNo: form.panNo.trim().toUpperCase(),
      aadhaarNo: form.aadhaarNo.trim(),
      notes: form.notes.trim(),
      contacts: cleanedContacts,
      contact: primary.label,
      phone: primary.phone,
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      await updateDoc(doc(db, 'companies', activeCompany, 'customers', editingId), payload);
      notify?.('Customer updated');
    } else {
      await addDoc(collection(db, 'companies', activeCompany, 'customers'), {
        ...payload,
        docs: {},
        createdAt: new Date().toISOString(),
      });
      notify?.('Customer added');
    }
    setModalOpen(false);
  };

  const handleFileUpload = async (customer, docKey, file) => {
    if (!file) return;
    setUploading(`${customer.id}_${docKey}`);
    try {
      const meta = await uploadCustomerDoc(activeCompany, customer.id, docKey, file);
      const nextDocs = { ...(customer.docs || {}), [docKey]: meta };
      await updateDoc(doc(db, 'companies', activeCompany, 'customers', customer.id), { docs: nextDocs });
      notify?.(`${docKey.toUpperCase()} uploaded for ${customer.name}`);
    } catch (err) {
      alert(`Upload failed: ${err?.message || 'Check Firebase Storage rules'}`);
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
    await updateDoc(doc(db, 'companies', activeCompany, 'customers', customer.id), { docs: nextDocs });
    notify?.(`${docKey.toUpperCase()} document removed`);
  };

  const handleDeleteCustomer = async (customer) => {
    if (!confirm(`Delete ${customer.name}?`)) return;
    await deleteDoc(doc(db, 'companies', activeCompany, 'customers', customer.id));
    notify?.('Customer deleted');
  };

  const filtered = customers.filter((c) => {
    const contactText = normalizeContacts(c)
      .map((x) => `${x.label} ${x.phone}`)
      .join(' ');
    return `${c.customerCode || ''} ${c.name || ''} ${c.email || ''} ${contactText} ${c.city || ''} ${c.gstNo || ''} ${c.panNo || ''} ${c.notes || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  const compliantCount = customers.filter(
    (c) => c.docs?.gst?.url && c.docs?.dl?.url && c.docs?.fssai?.url
  ).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="glass-card rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400">Total Customers</div>
            <div className="text-xl font-bold text-white tabular-nums">{customers.length}</div>
          </div>
          <FileCheck2 className="w-5 h-5 text-slate-500" />
        </div>
        <div className="glass-card rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400">Fully Compliant (GST + DL + FSSAI)</div>
            <div className="text-xl font-bold text-emerald-400 tabular-nums">{compliantCount}</div>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-500/70" />
        </div>
        <div className="glass-card rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400">Pending Compliance Docs</div>
            <div className="text-xl font-bold text-amber-300 tabular-nums">{Math.max(0, customers.length - compliantCount)}</div>
          </div>
          <Upload className="w-5 h-5 text-amber-400/70" />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, customer, email, GST, notes..."
            className="w-full rounded-2xl bg-slate-900/90 border border-white/10 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 outline-none"
          />
        </div>
        {(isMaster || canWrite) && (
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40"
          >
            <Plus className="w-4 h-4" /> Add Customer
          </button>
        )}
      </div>

      <div className="glass-card rounded-3xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-950/60 text-slate-400 text-[11px] uppercase tracking-wider border-b border-white/5">
            <tr>
              <th className="px-4 py-3.5">Customer, Unique ID & Notes</th>
              <th className="px-4 py-3.5">Contacts & Email</th>
              <th className="px-3 py-3.5 text-center">Disc %</th>
              {DOC_TYPES.map((d) => (
                <th key={d.key} className="px-2.5 py-3.5 text-center">{d.short}</th>
              ))}
              {isMaster && <th className="px-4 py-3.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((c) => {
              const contactList = normalizeContacts(c).filter((x) => x.label || x.phone);
              const displayId = c.customerCode || `ID-${c.id.slice(0, 6).toUpperCase()}`;
              return (
                <tr key={c.id} className="hover:bg-white/[0.03] transition">
                  <td className="px-4 py-3 max-w-md">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                        {displayId}
                      </span>
                      <span className="font-semibold text-white">{c.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
                      {c.city && <span>{c.city}</span>}
                      {c.gstNo && <span className="font-mono text-slate-300">GST: {c.gstNo}</span>}
                      {c.dlNo && <span className="font-mono">DL: {c.dlNo}</span>}
                      {c.fssaiNo && <span className="font-mono">FSSAI: {c.fssaiNo}</span>}
                      {c.panNo && <span className="font-mono text-sky-300">PAN: {c.panNo}</span>}
                      {c.aadhaarNo && <span className="font-mono text-purple-300">Aadhaar: {c.aadhaarNo}</span>}
                    </div>
                    {c.notes && (
                      <div className="mt-1.5 text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1 flex items-start gap-1.5">
                        <StickyNote className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
                        <span className="whitespace-pre-wrap break-words">{c.notes}</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs space-y-1">
                    {contactList.length > 0 ? (
                      contactList.map((ct, i) => (
                        <div key={i} className="flex items-center gap-1.5 text-slate-300 whitespace-nowrap">
                          <Phone className="w-3 h-3 text-slate-500" />
                          <span className="text-slate-400">{ct.label || 'Contact'}:</span>
                          <span className="font-mono text-slate-200">{ct.phone || '—'}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-slate-500">—</div>
                    )}
                    {c.email && (
                      <div className="flex items-center gap-1.5 text-[11px] text-sky-300">
                        <Mail className="w-3 h-3" /> {c.email}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center whitespace-nowrap">
                    {Number(c.discountPct || 0) > 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full tabular-nums">
                        {c.discountPct}%
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    )}
                  </td>
                  {DOC_TYPES.map((d) => {
                    const fileMeta = c.docs?.[d.key];
                    const isBusy = uploading === `${c.id}_${d.key}`;
                    return (
                      <td key={d.key} className="px-2.5 py-3 text-center">
                        {fileMeta?.url ? (
                          <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-1 text-xs text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            <button
                              onClick={() => setPreviewDoc({ ...fileMeta, title: `${c.name} — ${d.label}` })}
                              className="hover:text-white"
                              title="Preview document"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {isMaster && (
                              <button onClick={() => handleDocDelete(c, d.key)} className="text-rose-400 hover:text-rose-300" title="Remove">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ) : isMaster || canWrite ? (
                          <label className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 px-2 py-1 text-[11px] text-slate-300 transition">
                            <Upload className="w-3 h-3" />
                            <span>{isBusy ? '...' : 'Add'}</span>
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
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                      <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400" title="Edit customer">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDeleteCustomer(c)} className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400" title="Delete customer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-slate-500 text-xs">
                  No customers found. Click <strong>Add Customer</strong> to build your compliance vault.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="w-full max-w-2xl glass-card rounded-3xl p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">{editingId ? 'Edit Customer' : 'Add New Customer'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Unique Customer ID</label>
                <input
                  required
                  value={form.customerCode}
                  onChange={(e) => setForm({ ...form, customerCode: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono text-emerald-300"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Party / Company Name *</label>
                <input
                  required
                  placeholder="Party / Company Name *"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3.5" />
                <input type="email" placeholder="Customer Email ID" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl bg-slate-950 border border-white/10 pl-9 pr-3.5 py-2.5 text-sm" />
              </div>
              <div className="relative">
                <Percent className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-3.5" />
                <input type="number" step="any" min="0" max="100" placeholder="Discount Given (%)" value={form.discountPct} onChange={(e) => setForm({ ...form, discountPct: e.target.value })} className="w-full rounded-xl bg-slate-950 border border-white/10 pl-9 pr-3.5 py-2.5 text-sm" />
              </div>
              <input placeholder="City / State" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm" />
              <input placeholder="GST Number" value={form.gstNo} onChange={(e) => setForm({ ...form, gstNo: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono" />
              <input placeholder="Drug License (DL) No." value={form.dlNo} onChange={(e) => setForm({ ...form, dlNo: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono" />
              <input placeholder="FSSAI License No." value={form.fssaiNo} onChange={(e) => setForm({ ...form, fssaiNo: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono" />
              <input placeholder="PAN Card Number (e.g. ABCDE1234F)" value={form.panNo} onChange={(e) => setForm({ ...form, panNo: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono uppercase" />
              <input placeholder="Aadhaar Number" value={form.aadhaarNo} onChange={(e) => setForm({ ...form, aadhaarNo: e.target.value })} className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono" />
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Customer Notes</label>
                <textarea
                  rows={3}
                  placeholder="Special credit terms, transport preference, remarks..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm focus:border-emerald-500 outline-none"
                />
              </div>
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
                    placeholder="Name / Role (e.g. Owner / Accounts)"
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
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">
                {editingId ? 'Save Changes' : 'Save Customer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* In-App Document Lightbox Preview */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setPreviewDoc(null)}>
          <div className="w-full max-w-3xl glass-card rounded-3xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white truncate pr-4">{previewDoc.title}</h4>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-xl text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Original
                </a>
                <button onClick={() => setPreviewDoc(null)} className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden bg-slate-950 border border-white/10 max-h-[70vh] flex items-center justify-center">
              {previewDoc.type?.includes('pdf') || previewDoc.url?.toLowerCase().includes('.pdf') ? (
                <iframe src={previewDoc.url} title={previewDoc.title} className="w-full h-[65vh]" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.title} className="max-h-[68vh] object-contain" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
