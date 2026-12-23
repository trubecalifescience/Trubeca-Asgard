import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Plus, Trash2, Pencil, Search, X, UserCheck, Phone, Users } from 'lucide-react';
import { db } from '../firebase';

export default function EmployeesModule({ companyId, isMaster, notify }) {
  const activeCompany = companyId === 'both' ? 'trubeca' : companyId;
  const [salesExecs, setSalesExecs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedExec, setSelectedExec] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', designation: 'Sales Executive' });

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'companies', activeCompany, 'employees'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      setSalesExecs(list);
    });
    const u2 = onSnapshot(collection(db, 'companies', activeCompany, 'customers'), (snap) => {
      setCustomers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => {
      u1();
      u2();
    };
  }, [activeCompany]);

  const getExecCustomers = (exec) => {
    const execName = (exec.name || '').trim().toLowerCase();
    return customers.filter(
      (c) =>
        (c.salesExecutiveId && c.salesExecutiveId === exec.id) ||
        (c.salesExecutive && c.salesExecutive.trim().toLowerCase() === execName)
    );
  };

  const openNew = () => {
    setEditingId(null);
    setForm({ name: '', phone: '', designation: 'Sales Executive' });
    setModalOpen(true);
  };

  const openEdit = (exec, e) => {
    e?.stopPropagation();
    setEditingId(exec.id);
    setForm({
      name: exec.name || '',
      phone: exec.phone || '',
      designation: exec.designation || 'Sales Executive',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      designation: form.designation.trim() || 'Sales Executive',
      updatedAt: new Date().toISOString(),
    };
    if (editingId) {
      await updateDoc(doc(db, 'companies', activeCompany, 'employees', editingId), payload);
      notify?.('Sales Executive updated');
    } else {
      await addDoc(collection(db, 'companies', activeCompany, 'employees'), {
        ...payload,
        createdAt: new Date().toISOString(),
      });
      notify?.('Sales Executive added');
    }
    setModalOpen(false);
  };

  const filtered = salesExecs.filter((exec) =>
    `${exec.name || ''} ${exec.phone || ''} ${exec.designation || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const selectedCustomers = selectedExec ? getExecCustomers(selectedExec) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sales executives..."
            className="w-full rounded-2xl bg-slate-900/90 border border-white/10 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 outline-none"
          />
        </div>
        {isMaster && (
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40"
          >
            <Plus className="w-4 h-4" /> Add Sales Executive
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((exec) => {
          const execCusts = getExecCustomers(exec);
          return (
            <div
              key={exec.id}
              onClick={() => setSelectedExec(exec)}
              className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-emerald-500/40 cursor-pointer transition group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-white text-sm truncate group-hover:text-emerald-300 transition">
                      {exec.name}
                    </h3>
                    <div className="text-[11px] text-slate-400 truncate">
                      {exec.designation || 'Sales Executive'}
                    </div>
                    {exec.phone && (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 font-mono">
                        <Phone className="w-3 h-3" /> {exec.phone}
                      </div>
                    )}
                  </div>
                </div>
                {isMaster && (
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button onClick={(e) => openEdit(exec, e)} className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400" title="Edit sales executive">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (confirm(`Delete sales executive ${exec.name}?`)) {
                          await deleteDoc(doc(db, 'companies', activeCompany, 'employees', exec.id));
                          notify?.('Sales Executive removed');
                        }
                      }}
                      className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                      title="Delete sales executive"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-sky-400" /> Customers Brought
                </span>
                <span className="text-lg font-extrabold text-emerald-400 tabular-nums">
                  {execCusts.length}
                </span>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full glass-card rounded-3xl text-center text-slate-500 py-12 text-xs">
            No sales executives added yet. Add Sales Executives here so they appear in the Customer dropdown.
          </div>
        )}
      </div>

      {/* Sales Executive Customers List Modal */}
      {selectedExec && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedExec(null)}
        >
          <div
            className="w-full max-w-2xl glass-card rounded-3xl p-6 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">{selectedExec.name}</h3>
                <p className="text-xs text-slate-400">
                  {selectedExec.designation || 'Sales Executive'} • {selectedCustomers.length} Customers Brought
                </p>
              </div>
              <button onClick={() => setSelectedExec(null)} className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {selectedCustomers.length > 0 ? (
                selectedCustomers.map((c) => {
                  const dealText =
                    (c.dealGiven && String(c.dealGiven).trim()) ||
                    (Number(c.discountPct || 0) > 0 ? `${c.discountPct}% Disc` : '');
                  return (
                    <div key={c.id} className="flex items-center justify-between rounded-2xl bg-slate-950/70 border border-white/5 px-4 py-3 text-xs">
                      <div>
                        <div className="font-semibold text-white flex items-center gap-2">
                          {c.customerCode && (
                            <span className="font-mono text-[10px] bg-emerald-500/15 text-emerald-300 px-1.5 py-0.5 rounded">
                              {c.customerCode}
                            </span>
                          )}
                          {c.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {c.city || '—'} {c.gstNo ? `• GST: ${c.gstNo}` : ''}
                        </div>
                      </div>
                      {dealText && (
                        <span className="text-[11px] font-bold bg-amber-500/15 text-amber-300 px-2 py-0.5 rounded-full">
                          {dealText}
                        </span>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="text-center text-slate-500 py-8 text-xs">
                  No customers assigned to {selectedExec.name} yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Sales Executive Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-md glass-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingId ? 'Edit Sales Executive' : 'Add Sales Executive'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                required
                placeholder="Sales Executive Full Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Designation (e.g. Sales Executive / MR)"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm"
              />
              <input
                type="tel"
                placeholder="Mobile Number (optional)"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs font-medium">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">
                {editingId ? 'Save Changes' : 'Add Sales Executive'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
