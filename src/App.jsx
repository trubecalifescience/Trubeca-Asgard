import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { LogOut, Users, Package, Truck } from 'lucide-react';
import { auth } from './firebase';
import { useAuthProfile } from './auth/useAuthProfile';
import LoginGate from './components/LoginGate';
import TeamAccessPanel from './components/TeamAccessPanel';
import CustomersModule from './components/CustomersModule';
import SuppliersModule from './components/SuppliersModule';
import PurchaseOrdersModule from './components/PurchaseOrdersModule';

export default function App() {
  const { user, profile, isMaster, loading, deniedReason } = useAuthProfile();
  const [companyId, setCompanyId] = useState('trubeca');
  const [tab, setTab] = useState('customers');

  const canSwitchCompany = isMaster || profile?.companyScope === 'both';
  const showCustomers = isMaster || Boolean(profile?.modules?.customers);
  const showPurchaseOrders = isMaster || Boolean(profile?.modules?.purchaseOrders);
  const showSuppliers = isMaster || Boolean(profile?.modules?.suppliers);

  useEffect(() => {
    if (!profile) return;
    if (profile.companyScope === 'asgard') setCompanyId('asgard');
    else if (profile.companyScope === 'trubeca') setCompanyId('trubeca');
  }, [profile]);

  useEffect(() => {
    if (!profile || isMaster) return;
    if (tab === 'customers' && !showCustomers) {
      setTab(showSuppliers ? 'suppliers' : showPurchaseOrders ? 'pos' : 'customers');
    } else if (tab === 'pos' && !showPurchaseOrders) {
      setTab(showCustomers ? 'customers' : 'suppliers');
    } else if (tab === 'suppliers' && !showSuppliers) {
      setTab(showCustomers ? 'customers' : 'pos');
    } else if (tab === 'team') {
      setTab(showCustomers ? 'customers' : 'suppliers');
    }
  }, [profile, isMaster, showCustomers, showPurchaseOrders, showSuppliers, tab]);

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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 sticky top-0 z-10 print:hidden">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={companyId === 'asgard' ? '/logo-asgrad.png' : '/logo-trubeca.png'}
              alt={companyId === 'asgard' ? 'Asgard Labs' : 'Trubeca Life Sciences'}
              className="w-8 h-8 rounded-lg object-contain bg-white p-0.5"
            />
            <div>
              <div className="font-semibold text-white">Trubeca & Asgard ERP</div>
              <div className="text-xs text-slate-400">
                {profile.email} • {isMaster ? 'MASTER ADMIN' : `EMPLOYEE (${(profile.companyScope || 'trubeca').toUpperCase()})`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSwitchCompany && (
              <select
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-1.5 text-sm"
              >
                <option value="trubeca">Trubeca Life Sciences</option>
                <option value="asgard">Asgard Labs</option>
              </select>
            )}

            {showCustomers && (
              <button
                onClick={() => setTab('customers')}
                className={`px-3 py-1.5 rounded-xl text-sm ${tab === 'customers' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                Customers & Docs
              </button>
            )}

            {showSuppliers && (
              <button
                onClick={() => setTab('suppliers')}
                className={`px-3 py-1.5 rounded-xl text-sm flex items-center gap-1 ${tab === 'suppliers' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                <Truck className="w-4 h-4" /> Suppliers
              </button>
            )}

            {showPurchaseOrders && (
              <button
                onClick={() => setTab('pos')}
                className={`px-3 py-1.5 rounded-xl text-sm flex items-center gap-1 ${tab === 'pos' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                <Package className="w-4 h-4" /> POs & Costs
              </button>
            )}

            {isMaster && (
              <button
                onClick={() => setTab('team')}
                className={`px-3 py-1.5 rounded-xl text-sm flex items-center gap-1 ${tab === 'team' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                <Users className="w-4 h-4" /> Team & Access
              </button>
            )}

            <button
              onClick={() => signOut(auth)}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6">
        {tab === 'customers' && showCustomers && (
          <CustomersModule
            companyId={companyId}
            isMaster={isMaster}
            canWrite={Boolean(profile.canWrite)}
          />
        )}
        {tab === 'suppliers' && showSuppliers && (
          <SuppliersModule companyId={companyId} isMaster={isMaster} />
        )}
        {tab === 'pos' && showPurchaseOrders && (
          <PurchaseOrdersModule companyId={companyId} isMaster={isMaster} />
        )}
        {tab === 'team' && isMaster && <TeamAccessPanel />}
      </main>
    </div>
  );
}
