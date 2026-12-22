import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { UserPlus, Trash2, Info, Sparkles } from 'lucide-react';
import { db } from '../firebase';
import { ROLE_PRESETS } from '../config/masters';

export default function TeamAccessPanel({ notify }) {
  const [invites, setInvites] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [companyScope, setCompanyScope] = useState('trubeca');
  const [canWrite, setCanWrite] = useState(true);
  const [modules, setModules] = useState({
    dashboard: true,
    customers: true,
    medicines: true,
    suppliers: false,
    purchaseOrders: false,
  });

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'invites'), (snap) => {
      setInvites(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const u2 = onSnapshot(collection(db, 'users'), (snap) => {
      setActiveUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => {
      u1();
      u2();
    };
  }, []);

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

  const handleInvite = async (e) => {
    e.preventDefault();
    const clean = email.toLowerCase().trim();
    if (!clean) return;
    await setDoc(doc(db, 'invites', clean), {
      email: clean,
      companyScope,
      canWrite,
      active: true,
      modules,
      updatedAt: new Date().toISOString(),
    });
    setEmail('');
    notify?.(`Access granted for ${clean}`);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-sky-500/25 bg-sky-500/10 p-4 text-xs text-sky-200 flex items-start gap-2.5 leading-relaxed">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
        <div>
          <strong>Employee sign-in guide:</strong> Inviting an email below grants ERP access permissions.
          Employees using Gmail simply click <em>Continue with Google</em> (no password needed).
          For Email/Password login, add their email once in <strong>Firebase Console → Authentication → Users → Add user</strong> (or have them click <em>Forgot / set password?</em> on the login screen).
        </div>
      </div>

      <form onSubmit={handleInvite} className="glass-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">Invite Team Member</h3>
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
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="employee@gmail.com"
            className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm focus:border-emerald-500 outline-none"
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
          {['dashboard', 'customers', 'medicines', 'suppliers', 'purchaseOrders'].map((key) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={modules[key]}
                onChange={(e) => setModules({ ...modules, [key]: e.target.checked })}
                className="accent-emerald-500 w-3.5 h-3.5"
              />
              <span className="capitalize">{key}</span>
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
          <UserPlus className="w-4 h-4" /> Save Invite & Permissions
        </button>
      </form>

      <div className="glass-card rounded-3xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-white/5 text-xs font-semibold text-slate-300">
          Invited Emails ({invites.length}) • Active Signed-In Accounts ({activeUsers.length})
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-950/60 text-slate-400 text-[11px] uppercase border-b border-white/5">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Company Scope</th>
              <th className="px-4 py-3">Allowed Modules</th>
              <th className="px-4 py-3 text-right">Revoke</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {invites.map((m) => (
              <tr key={m.id} className="hover:bg-white/[0.03]">
                <td className="px-4 py-3 font-medium text-white text-xs">{m.email || m.id}</td>
                <td className="px-4 py-3 uppercase text-[11px] text-emerald-300 font-semibold">{m.companyScope}</td>
                <td className="px-4 py-3 text-xs text-slate-400">
                  {Object.entries(m.modules || {}).filter(([, v]) => v).map(([k]) => k).join(', ')}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={async () => {
                      await deleteDoc(doc(db, 'invites', m.id));
                      notify?.(`Revoked invite for ${m.email || m.id}`);
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {invites.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500 text-xs">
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
