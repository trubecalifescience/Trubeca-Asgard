import { useEffect, useState } from 'react';
import { collection, doc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { UserPlus, Trash2, Shield } from 'lucide-react';
import { db } from '../firebase';
import { DEFAULT_MODULES, ROLE_PRESETS } from '../config/masters';

const MODULE_LABELS = {
  customers: 'Customers & Docs',
  rates: 'Selling Rates',
  medicines: 'Catalog',
  purchaseOrders: 'POs & Costs',
  suppliers: 'Suppliers',
  trash: 'Trash',
};

export default function TeamAccessPanel() {
  const [invites, setInvites] = useState([]);
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [companyScope, setCompanyScope] = useState('trubeca');
  const [modules, setModules] = useState({ ...DEFAULT_MODULES });
  const [canWrite, setCanWrite] = useState(true);
  const [status, setStatus] = useState('');

  async function loadAll() {
    const [invSnap, usrSnap] = await Promise.all([
      getDocs(collection(db, 'invites')),
      getDocs(collection(db, 'users')),
    ]);
    setInvites(invSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    setUsers(
      usrSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((u) => u.role !== 'master')
    );
  }

  useEffect(() => {
    loadAll();
  }, []);

  function applyPreset(presetKey) {
    const preset = ROLE_PRESETS[presetKey];
    if (!preset) return;
    setCompanyScope(preset.companyScope);
    setModules({ ...preset.modules });
    setCanWrite(preset.canWrite);
  }

  async function handleInvite(e) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    await setDoc(doc(db, 'invites', cleanEmail), {
      email: cleanEmail,
      name: name.trim() || cleanEmail.split('@')[0],
      role: 'employee',
      active: true,
      companyScope,
      modules,
      canWrite,
      canDelete: false,
      invitedAt: serverTimestamp(),
    });

    setEmail('');
    setName('');
    setStatus(`Saved invite for ${cleanEmail}`);
    await loadAll();
  }

  async function updateUserAccess(userId, patch) {
    await updateDoc(doc(db, 'users', userId), patch);
    setStatus('Updated active employee permissions.');
    await loadAll();
  }

  async function handleRevokeInvite(id) {
    await deleteDoc(doc(db, 'invites', id));
    await loadAll();
  }

  function toggleMod(key) {
    setModules((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleInvite} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-white font-semibold">
            <UserPlus className="w-5 h-5 text-emerald-400" />
            <h2>Invite Employee & Set Permissions</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(ROLE_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="email"
            required
            placeholder="employee@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
          <input
            type="text"
            placeholder="Employee Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
          <select
            value={companyScope}
            onChange={(e) => setCompanyScope(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          >
            <option value="trubeca">Trubeca Only</option>
            <option value="asgard">Asgard Only</option>
            <option value="both">Both Companies</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-4 text-sm text-slate-300">
          {Object.entries(MODULE_LABELS).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={Boolean(modules[key])} onChange={() => toggleMod(key)} />
              <span>{label}</span>
            </label>
          ))}
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={canWrite} onChange={(e) => setCanWrite(e.target.checked)} />
            <span>Add / Edit Customers (No Delete)</span>
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500"
          >
            Save Invite
          </button>
          {status && <span className="text-sm text-emerald-400">{status}</span>}
        </div>
      </form>

      {/* Active Employees Live Permission Editor */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2 text-white font-semibold">
          <Shield className="w-5 h-5 text-emerald-400" />
          <h3>Active Employee Accounts (Live Access Controls)</h3>
        </div>
        {users.length === 0 ? (
          <p className="text-sm text-slate-400">No invited employees have signed in yet.</p>
        ) : (
          <div className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-medium text-white">{u.name || u.email}</div>
                  <div className="text-xs text-slate-400">{u.email}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={u.companyScope || 'trubeca'}
                    onChange={(e) => updateUserAccess(u.id, { companyScope: e.target.value })}
                    className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-white"
                  >
                    <option value="trubeca">Trubeca Only</option>
                    <option value="asgard">Asgard Only</option>
                    <option value="both">Both Companies</option>
                  </select>

                  {Object.entries(MODULE_LABELS).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-1 px-2 py-1 rounded bg-slate-900 text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(u.modules?.[key])}
                        onChange={(e) =>
                          updateUserAccess(u.id, {
                            modules: { ...(u.modules || {}), [key]: e.target.checked },
                          })
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}

                  <label className="flex items-center gap-1 px-2 py-1 rounded bg-slate-900 text-emerald-300">
                    <input
                      type="checkbox"
                      checked={u.active !== false}
                      onChange={(e) => updateUserAccess(u.id, { active: e.target.checked })}
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Invites */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-950 text-slate-400">
            <tr>
              <th className="p-3">Invited Email</th>
              <th className="p-3">Company Scope</th>
              <th className="p-3">POs / Costs</th>
              <th className="p-3">Revoke</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {invites.map((inv) => (
              <tr key={inv.id}>
                <td className="p-3">
                  <div className="text-white font-medium">{inv.name}</div>
                  <div className="text-xs text-slate-400">{inv.email}</div>
                </td>
                <td className="p-3 uppercase text-xs text-slate-300">{inv.companyScope}</td>
                <td className="p-3 text-xs">{inv.modules?.purchaseOrders ? 'Visible' : 'Hidden'}</td>
                <td className="p-3">
                  <button
                    onClick={() => handleRevokeInvite(inv.id)}
                    className="text-rose-400 hover:text-rose-300"
                    title="Revoke invite"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
