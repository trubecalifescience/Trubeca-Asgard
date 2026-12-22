import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { LayoutDashboard, Users, Truck, Package, Shield, LogOut } from 'lucide-react';
import { auth } from './firebase';
import { useAuthProfile } from './auth/useAuthProfile';
import LoginGate from './components/LoginGate';
import DashboardModule from './components/DashboardModule';
import CustomersModule from './components/CustomersModule';
import SuppliersModule from './components/SuppliersModule';
import PurchaseOrdersModule from './components/PurchaseOrdersModule';
import TeamAccessPanel from './components/TeamAccessPanel';

export default function App() {
  const { user, profile, isMaster, loading, deniedReason } = useAuthProfile();
  const [companyId, setCompanyId] = useState('trubeca');
  const [tab, setTab] = useState('dashboard');

  const canSwitchCompany = isMaster || profile?.companyScope === 'both';
  const showDashboard = isMaster || Boolean(profile?.modules?.dashboard ?? true);
  const showCustomers = isMaster || Boolean(profile?.modules?.customers);
  const showSuppliers = isMaster || Boolean(profile?.modules?.suppliers);
  const showPurchaseOrders = isMaster || Boolean(profile?.modules?.purchaseOrders);

  useEffect(() => {
    if (!profile) return;
    if (profile.companyScope === 'asgard') setCompanyId('asgard');
    else if (profile.companyScope === 'trubeca') setCompanyId('trubeca');
  }, [profile]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400">
        Loading workspace...
      </div>
    );
  }

  if (!user || !profile) {
    return <LoginGate deniedReason={deniedReason} />;
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: showDashboard },
    { id: 'customers', label: 'Customers & Docs', icon: Users, show: showCustomers },
    { id: 'suppliers', label: 'Suppliers', icon: Truck, show: showSuppliers },
    { id: 'pos', label: 'POs & Costs', icon: Package, show: showPurchaseOrders },
    { id: 'team', label: 'Team & Access', icon: Shield, show: isMaster },
  ].filter((n) => n.show);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-slate-900/90 border-b md:border-b-0 md:border-r border-slate-800 p-4 flex flex-col gap-5 shrink-0">
        <div className="flex items-center gap-3">
          <img
            src={companyId === 'asgard' ? '/logo-asgrad.png' : '/logo-trubeca.png'}
            alt={companyId === 'asgard' ? 'Asgard Labs' : 'Trubeca Life Sciences'}
            className="w-10 h-10 rounded-xl object-contain bg-white p-1"
          />
          <div className="min-w-0">
            <div className="font-bold text-white truncate">
              {companyId === 'asgard' ? 'Asgard Labs' : 'Trubeca Life Sciences'}
            </div>
            <div className="text-[11px] text-emerald-400 font-medium">
              {isMaster ? 'MASTER ADMIN' : 'EMPLOYEE'}
            </div>
          </div>
        </div>

        {canSwitchCompany && (
          <select
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 outline-none"
          >
            <option value="trubeca">Switch: Trubeca Life Sciences</option>
            <option value="asgard">Switch: Asgard Labs</option>
          </select>
        )}

        <nav className="flex md:flex-col gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/30'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto hidden md:flex items-center justify-between pt-4 border-t border-slate-800">
          <div className="text-[11px] text-slate-400 truncate pr-2">{profile.email}</div>
          <button
            onClick={() => signOut(auth)}
            className="p-2 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          {tab === 'dashboard' && showDashboard && <DashboardModule companyId={companyId} />}
          {tab === 'customers' && showCustomers && (
            <CustomersModule companyId={companyId} isMaster={isMaster} canWrite={Boolean(profile.canWrite)} />
          )}
          {tab === 'suppliers' && showSuppliers && (
            <SuppliersModule companyId={companyId} isMaster={isMaster} />
          )}
          {tab === 'pos' && showPurchaseOrders && (
            <PurchaseOrdersModule companyId={companyId} isMaster={isMaster} />
          )}
          {tab === 'team' && isMaster && <TeamAccessPanel />}
        </div>
      </main>
    </div>
  );
}
