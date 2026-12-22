import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { UserPlus, Trash2, Info } from 'lucide-react';
import { db } from '../firebase';

export default function TeamAccessPanel() {
  const [members, setMembers] = useState([]);
  const [email, setEmail] = useState('');
  const [companyScope, setCompanyScope] = useState('trubeca');
  const [canWrite, setCanWrite] = useState(true);
  const [modules, setModules] = useState({ dashboard: true, customers: true, suppliers: false, purchaseOrders: false });

  useEffect(() => {
    return onSnapshot(collection(db, 'users'), (snap) => {
      setMembers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, []);

  const handleInvite = async (e) => {
    e.preventDefault();
    const clean = email.toLowerCase().trim();
    if (!clean) return;
    await setDoc(doc(db, 'users', clean), {
      email: clean,
      companyScope,
      canWrite,
      active: true,
      modules,
      updatedAt: new Date().toISOString(),
    });
    setEmail('');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-xs text-sky-200 flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <strong>How employee login works:</strong> Inviting an email here grants ERP permissions only.
          Employees with a Google account click <em>Continue with Google</em> (no password needed).
          For Email/Password login, create their account once in <strong>Firebase Console → Authentication → Users → Add user</strong> (or have them use <em>Forgot / set password?</em>).
        </div>
      </div>

      <form onSubmit={handleInvite} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="employee@company.com"
            className="sm:col-span-2 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
          />
          <select
            value={companyScope}
            onChange={(e) => setCompanyScope(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
          >
            <option value="trubeca">Trubeca Only</option>
            <option value="asgard">Asgard Only</option>
            <option value="both">Both Companies</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-slate-300">
          {['dashboard', 'customers', 'suppliers', 'purchaseOrders'].map((key) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={modules[key]}
                onChange={(e) => setModules({ ...modules, [key]: e.target.checked })}
                className="accent-emerald-500"
              />
              <span className="capitalize">{key}</span>
            </label>
          ))}
          <label className="flex items-center gap-2 cursor-pointer ml-auto">
            <input
              type="checkbox"
              checked={canWrite}
              onChange={(e) => setCanWrite(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>Can Upload / Add</span>
          </label>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-medium text-white"
        >
          <UserPlus className="w-4 h-4" /> Save Access
        </button>
      </form>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-900 text-slate-400 text-xs uppercase border-b border-slate-800">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Modules</th>
              <th className="px-4 py-3 text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-medium text-white">{m.email || m.id}</td>
                <td className="px-4 py-3 uppercase text-xs text-slate-300">{m.companyScope}</td>
                <td className="px-4 py-3 text-xs text-slate-400">
                  {Object.entries(m.modules || {}).filter(([, v]) => v).map(([k]) => k).join(', ')}
                </td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => deleteDoc(doc(db, 'users', m.id))} className="text-rose-400 hover:text-rose-300">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {members.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">No employees invited yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
