import { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { UserPlus, Trash2, Info, Sparkles, Pencil, ShieldOff, ShieldCheck, X } from 'lucide-react';
import { db } from '../firebase';
import { ROLE_PRESETS } from '../config/masters';

const DEFAULT_MODULES = {
  dashboard: true,
  customers: true,
  medicines: true,
  suppliers: false,
  purchaseOrders: false,
};

const MODULE_LABELS = {
  dashboard: 'Dashboard',
  customers: 'Customers',
  medicines: 'Medicines',
  suppliers: 'Suppliers',
  purchaseOrders: 'POs',
};

export default function TeamAccessPanel({ notify }) {
  const [invites, setInvites] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);

  const [editingMember, setEditingMember] = useState(null);
  const [email, setEmail] = useState('');
  const [companyScope, setCompanyScope] = useState('trubeca');
  const [canWrite, setCanWrite] = useState(true);
  const [active, setActive] = useState(true);
  const [modules, setModules] = useState({ ...DEFAULT_MODULES });

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'invites'), (snap) => {
      setInvites(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const u2 = onSnapshot(collection(db, 'users'), (snap) => {
      setActiveUsers(snap.docs.map((d) => ({ uid: d.id, ...d.data() })));
    });
    return () => {
      u1();
      u2();
    };
  }, []);

  // Merge active users + pending invites by email so each person appears once
  const teamList = useMemo(() => {
    const map = new Map();

    invites.forEach((inv) => {
      const key = (inv.email || inv.id || '').toLowerCase().trim();
      if (!key) return;
      map.set(key, {
        email: key,
        inviteId: inv.id,
        uid: null,
        role: 'employee',
        active: inv.active !== false,
        companyScope: inv.companyScope || 'trubeca',
        canWrite: Boolean(inv.canWrite),
        modules: { ...DEFAULT_MODULES, ...(inv.modules || {}) },
        status: 'Invited',
      });
    });

    activeUsers.forEach((u) => {
      const key = (u.email || '').toLowerCase().trim();
      if (!key) return;
      const existing = map.get(key);
      map.set(key, {
        email: key,
        inviteId: existing?.inviteId || key,
        uid: u.uid,
        role: u.role || 'employee',
        active: u.active !== false,
        companyScope: u.companyScope || existing?.companyScope || 'trubeca',
        canWrite: Boolean(u.canWrite),
        modules: { ...DEFAULT_MODULES, ...(u.modules || {}) },
        status: u.active === false ? 'Paused' : 'Active',
      });
    });

    return Array.from(map.values()).sort((a, b) => a.email.localeCompare(b.email));
  }, [invites, activeUsers]);

  const resetForm = () => {
    setEditingMember(null);
    setEmail('');
    setCompanyScope('trubeca');
    setCanWrite(true);
    setActive(true);
    setModules({ ...DEFAULT_MODULES });
  };

  const startEdit = (member) => {
    setEditingMember(member);
    setEmail(member.email);
    setCompanyScope(member.companyScope || 'trubeca');
    setCanWrite(Boolean(member.canWrite));
    setActive(member.active !== false);
    setModules({ ...DEFAULT_MODULES, ...(member.modules || {}) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyPreset = (presetKey) => {
    const p = ROLE_PRESETS[presetKey];
    if (!p) return;
    setCompanyScope(p.companyScope);
    setCanWrite(Boolean(p.canWrite));
    setModules({
      dashboard: true,
      customers: Boolean(p.modules.customers),
      medicines: Boolean(p.modules.medicines),
      suppliers: Boolean(p.modules.suppliers),
      purchaseOrders: Boolean(p.modules.purchaseOrders),
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const clean = email.toLowerCase().trim();
    if (!clean) return;

    const payload = {
      email: clean,
      companyScope,
      canWrite,
      active,
      modules,
      updatedAt: new Date().toISOString(),
    };

    // Always update invites/{email}
    await setDoc(doc(db, 'invites', clean), payload, { merge: true });

    // If this person already signed in (has a users/{uid} doc), update it too
    const matchedUser = activeUsers.find((u) => (u.email || '').toLowerCase().trim() === clean);
    if (matchedUser?.uid) {
      await updateDoc(doc(db, 'users', matchedUser.uid), {
        companyScope,
        canWrite,
        active,
        modules,
        updatedAt: new Date().toISOString(),
      });
    }

    notify?.(editingMember ? `Updated access for ${clean}` : `Access granted for ${clean}`);
    resetForm();
  };

  const handleToggleActive = async (member) => {
    const nextActive = !member.active;
    await setDoc(doc(db, 'invites', member.email), { active: nextActive, updatedAt: new Date().toISOString() }, { merge: true });
    if (member.uid) {
      await updateDoc(doc(db, 'users', member.uid), { active: nextActive, updatedAt: new Date().toISOString() });
    }
    notify?.(nextActive ? `Restored access for ${member.email}` : `Paused access for ${member.email}`);
  };

  const handleRevoke = async (member) => {
    if (!confirm(`Remove all portal access for ${member.email}?`)) return;
    if (member.inviteId) {
      await deleteDoc(doc(db, 'invites', member.inviteId));
    }
    if (member.uid) {
      await deleteDoc(doc(db, 'users', member.uid));
    }
    if (editingMember?.email === member.email) resetForm();
    notify?.(`Revoked access for ${member.email}`);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-sky-500/25 bg-sky-500/10 p-4 text-xs text-sky-200 flex items-start gap-2.5 leading-relaxed">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
        <div>
          <strong>Employee sign-in guide:</strong> Inviting an email below grants ERP access permissions.
          Employees using Gmail simply click <em>Continue with Google</em> (no password needed).
          You can click <strong>Edit</strong> on any team member below to change their company scope or module permissions anytime.
        </div>
      </div>

      {/* Invite / Edit Permissions Form */}
      <form onSubmit={handleSave} className="glass-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-white">
              {editingMember ? `Editing Access: ${editingMember.email}` : 'Invite Team Member'}
            </h3>
            {editingMember && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] bg-white/5 hover:bg-white/10 text-slate-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Cancel Edit
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(ROLE_PRESETS).map(([key, p]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className="text-[11px] bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3 text-emerald-400" /> {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="email"
            required
            disabled={Boolean(editingMember)}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="employee@gmail.com"
            className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm focus:border-emerald-500 outline-none disabled:opacity-60"
          />
          <select
            value={companyScope}
            onChange={(e) => setCompanyScope(e.target.value)}
            className="rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm focus:border-emerald-500 outline-none"
          >
            <option value="trubeca">Trubeca Only</option>
            <option value="asgard">Asgard Only</option>
            <option value="both">Both Companies</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-slate-300 pt-1">
          {Object.entries(MODULE_LABELS).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(modules[key])}
                onChange={(e) => setModules({ ...modules, [key]: e.target.checked })}
                className="accent-emerald-500 w-3.5 h-3.5"
              />
              <span>{label}</span>
            </label>
          ))}
          <label className="flex items-center gap-2 cursor-pointer sm:ml-auto text-emerald-300 font-medium">
            <input
              type="checkbox"
              checked={canWrite}
              onChange={(e) => setCanWrite(e.target.checked)}
              className="accent-emerald-500 w-3.5 h-3.5"
            />
            <span>Can Add / Upload Docs</span>
          </label>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40"
        >
          <UserPlus className="w-4 h-4" /> {editingMember ? 'Update Permissions' : 'Save Invite & Permissions'}
        </button>
      </form>

      {/* Unified Team & Access Directory */}
      <div className="glass-card rounded-3xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-white/5 flex items-center justify-between text-xs font-semibold text-slate-300">
          <span>All Portal Access ({teamList.length})</span>
          <span className="text-[11px] font-normal text-slate-500">
            Master Admins always retain full access
          </span>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-950/60 text-slate-400 text-[11px] uppercase border-b border-white/5">
            <tr>
              <th className="px-4 py-3">User Email</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Company Scope</th>
              <th className="px-4 py-3">Allowed Modules & Rights</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {teamList.map((m) => (
              <tr key={m.email} className={`hover:bg-white/[0.03] ${!m.active ? 'opacity-60' : ''}`}>
                <td className="px-4 py-3 font-medium text-white text-xs">{m.email}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      m.status === 'Active'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : m.status === 'Paused'
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {m.status}
                  </span>
                </td>
                <td className="px-4 py-3 uppercase text-[11px] text-sky-300 font-semibold whitespace-nowrap">
                  {m.companyScope === 'both' ? 'Both Companies' : m.companyScope}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(m.modules || {})
                      .filter(([, v]) => v)
                      .map(([k]) => (
                        <span
                          key={k}
                          className="text-[10px] bg-white/5 border border-white/10 text-slate-300 px-2 py-0.5 rounded-md"
                        >
                          {MODULE_LABELS[k] || k}
                        </span>
                      ))}
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-md border ${
                        m.canWrite
                          ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                          : 'bg-slate-800 border-white/10 text-slate-400'
                      }`}
                    >
                      {m.canWrite ? 'Add/Upload' : 'View Only'}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                  <button
                    onClick={() => startEdit(m)}
                    className="p-1.5 rounded-lg hover:bg-sky-500/20 text-sky-400"
                    title="Edit access permissions"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleToggleActive(m)}
                    className={`p-1.5 rounded-lg ${
                      m.active
                        ? 'hover:bg-amber-500/20 text-amber-400'
                        : 'hover:bg-emerald-500/20 text-emerald-400'
                    }`}
                    title={m.active ? 'Pause access' : 'Restore access'}
                  >
                    {m.active ? <ShieldOff className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => handleRevoke(m)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                    title="Revoke access completely"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {teamList.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500 text-xs">
                  No employees invited yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
