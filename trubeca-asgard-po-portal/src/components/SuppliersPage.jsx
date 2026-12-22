import React, { useMemo, useState } from 'react';
import { Building2, Edit3, Mail, MapPin, Phone, Plus, Search, Trash2, User, X } from 'lucide-react';
import { getCompanyMeta } from '../config/brand';
import { formatINR, getEffectivePOValue } from '../utils/format';

export default function SuppliersPage({ workspace, suppliers, pos, onAddSupplier, onUpdateSupplier, onDeleteSupplier }) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    company: workspace === 'asgard' ? 'asgard' : 'trubeca',
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
  });
  const [errors, setErrors] = useState({});

  const supplierStats = useMemo(() => {
    const map = {};
    for (const po of pos) {
      if (po.status === 'Cancelled') continue;
      const key = po.supplierId || po.supplierName;
      if (!map[key]) map[key] = { count: 0, spend: 0 };
      map[key].count += 1;
      map[key].spend += getEffectivePOValue(po);
    }
    return map;
  }, [pos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (workspace !== 'combined' && s.company && s.company !== workspace) return false;
      if (!q) return true;
      return (
        s.name?.toLowerCase().includes(q) ||
        s.contactPerson?.toLowerCase().includes(q) ||
        s.phone?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q)
      );
    });
  }, [suppliers, workspace, search]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      company: workspace === 'asgard' ? 'asgard' : 'trubeca',
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setForm({
      company: sup.company || 'trubeca',
      name: sup.name || '',
      contactPerson: sup.contactPerson || '',
      phone: sup.phone || '',
      email: sup.email || '',
      address: sup.address || '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const nextErr = {};
    if (!form.name.trim()) nextErr.name = 'Supplier name is required.';
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;

    const payload = {
      ...(editing || {}),
      id: editing ? editing.id : `sup-${Date.now()}`,
      company: form.company,
      name: form.name.trim(),
      contactPerson: form.contactPerson.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
    };
    if (editing) onUpdateSupplier(payload);
    else onAddSupplier(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Suppliers ({filtered.length})</h2>
          <p className="text-xs text-slate-500">Manage manufacturers and suppliers</p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-600 to-tealbrand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Add Supplier
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search suppliers..."
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Building2 className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-600">No suppliers added yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => {
            const st = supplierStats[s.id] || supplierStats[s.name] || { count: 0, spend: 0 };
            const cMeta = getCompanyMeta(s.company || 'trubeca');
            return (
              <div key={s.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-slate-900">{s.name}</h3>
                      {workspace === 'combined' && (
                        <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cMeta.badgeClass}`}>
                          {cMeta.name}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => openEdit(s)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-700">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => onDeleteSupplier(s)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    {s.contactPerson && <div className="flex items-center gap-2"><User className="h-3.5 w-3.5 text-slate-400" />{s.contactPerson}</div>}
                    {s.phone && <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400" />{s.phone}</div>}
                    {s.email && <div className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-slate-400" /><span className="truncate">{s.email}</span></div>}
                    {s.address && <div className="flex items-start gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400 mt-0.5" />{s.address}</div>}
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-500">{st.count} Active POs</span>
                  <span className="font-bold text-brand-700">{formatINR(st.spend)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-brand-700 px-5 py-3.5 text-white">
              <h3 className="font-bold">{editing ? 'Edit Supplier' : 'Add Supplier'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-white/80 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              {workspace === 'combined' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
                  <select value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="trubeca">Trubeca™</option>
                    <option value="asgard">Asgard</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier Name *</label>
                <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
                <input type="text" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                <textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm">Cancel</button>
                <button type="submit" className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
