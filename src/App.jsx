import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Pill,
  Truck,
  Package,
  Shield,
  LogOut,
  Layers,
  Grid,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderArchive,
  X,
} from 'lucide-react';
import { auth } from './firebase';
import { useAuthProfile } from './auth/useAuthProfile';
import { runMasterExport } from './utils/masterExport';
import LoginGate from './components/LoginGate';
import CompanySelector from './components/CompanySelector';
import DashboardModule from './components/DashboardModule';
import CustomersModule from './components/CustomersModule';
import EmployeesModule from './components/EmployeesModule';
import MedicinesModule from './components/MedicinesModule';
import SuppliersModule from './components/SuppliersModule';
import PurchaseOrdersModule from './components/PurchaseOrdersModule';
import TeamAccessPanel from './components/TeamAccessPanel';

const THEME = {
  trubeca: {
    label: 'Trubeca Life Sciences',
    glow: 'from-emerald-500/10 via-transparent to-transparent',
    activeNav: 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/60',
    badge: 'text-emerald-400',
  },
  asgard: {
    label: 'Asgard Labs',
    glow: 'from-sky-500/10 via-transparent to-transparent',
    activeNav: 'bg-sky-600 text-white shadow-lg shadow-sky-950/60',
    badge: 'text-sky-400',
  },
  both: {
    label: 'Combined Group',
    glow: 'from-purple-500/10 via-transparent to-transparent',
    activeNav: 'bg-purple-600 text-white shadow-lg shadow-purple-950/60',
    badge: 'text-purple-400',
  },
};

export default function App() {
  const { user, profile, isMaster, loading, deniedReason } = useAuthProfile();
  const [companyId, setCompanyId] = useState(null);
  const [operationalCompany, setOperationalCompany] = useState('trubeca');
  const [tab, setTab] = useState('dashboard');
  const [toast, setToast] = useState('');
  const [poDraftSupplier, setPoDraftSupplier] = useState(null);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

  const canSwitchCompany = isMaster || profile?.companyScope === 'both';
  const showDashboard = isMaster || Boolean(profile?.modules?.dashboard ?? true);
  const showCustomers = isMaster || Boolean(profile?.modules?.customers);
  const showMedicines = isMaster || Boolean(profile?.modules?.medicines ?? true);
  const showSuppliers = isMaster || Boolean(profile?.modules?.suppliers);
  const showPurchaseOrders = isMaster || Boolean(profile?.modules?.purchaseOrders);

  useEffect(() => {
    if (!profile) return;
    if (profile.companyScope === 'asgard') setCompanyId('asgard');
    else if (profile.companyScope === 'trubeca') setCompanyId('trubeca');
  }, [profile]);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  };

  const handleMasterExport = async (mode) => {
    setExportBusy(true);
    setExportStatus('Starting export...');
    try {
      const res = await runMasterExport({
        mode,
        onProgress: (msg) => setExportStatus(msg),
      });
      if (res.mediaFailedCount > 0) {
        notify(`Export complete! (${res.mediaFailedCount} files linked via URL — enable Storage CORS to embed offline)`);
      } else {
        notify(mode === 'zip' ? 'Full Backup ZIP downloaded!' : 'Master Excel downloaded!');
      }
      setExportModalOpen(false);
    } catch (err) {
      alert(`Export failed: ${err?.message || 'Unexpected error'}`);
    } finally {
      setExportBusy(false);
      setExportStatus('');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#060913] text-slate-400 text-sm">
        Loading workspace...
      </div>
    );
  }

  if (!user || !profile) {
    return <LoginGate deniedReason={deniedReason} />;
  }

  if (canSwitchCompany && !companyId) {
    return (
      <CompanySelector
        profile={profile}
        isMaster={isMaster}
        onSelect={(id) => {
          setCompanyId(id);
          if (id === 'trubeca' || id === 'asgard') setOperationalCompany(id);
        }}
        onSignOut={() => signOut(auth)}
      />
    );
  }

  const activeCompany = companyId || 'trubeca';
  const targetCompany = activeCompany === 'both' ? operationalCompany : activeCompany;
  const theme = THEME[activeCompany] || THEME.trubeca;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: showDashboard },
    { id: 'pos', label: 'POs & Costs', icon: Package, show: showPurchaseOrders },
    { id: 'customers', label: 'Customers & Docs', icon: Users, show: showCustomers },
    { id: 'employees', label: 'Sales Executives', icon: UserCheck, show: showCustomers || isMaster },
    { id: 'medicines', label: 'Medicines', icon: Pill, show: showMedicines },
    { id: 'suppliers', label: 'Suppliers', icon: Truck, show: showSuppliers },
    { id: 'team', label: 'Team & Access', icon: Shield, show: isMaster },
  ].filter((n) => n.show);

  const currentNav = navItems.find((n) => n.id === tab) || navItems[0];

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col md:flex-row relative">
      <div className={`pointer-events-none fixed inset-0 bg-gradient-to-br ${theme.glow}`} />

      <aside className="relative z-10 w-full md:w-64 bg-[#090e1c]/90 backdrop-blur-xl border-b md:border-b-0 md:border-r border-white/[0.06] p-4 flex flex-col gap-5 shrink-0 no-print">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow">
              {activeCompany === 'both' ? (
                <Layers className="w-5 h-5 text-purple-700" />
              ) : (
                <img
                  src={activeCompany === 'asgard' ? '/logo-asgrad.png' : '/logo-trubeca.png'}
                  alt={activeCompany}
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-white text-sm truncate">{theme.label}</div>
              <div className={`text-[10px] font-semibold tracking-wider uppercase ${theme.badge}`}>
                {isMaster ? 'Master Admin' : 'Employee'}
              </div>
            </div>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="md:hidden p-2 rounded-xl bg-white/5 text-slate-300 hover:text-rose-300"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {canSwitchCompany && (
          <div className="flex items-center gap-1.5">
            <select
              value={activeCompany}
              onChange={(e) => {
                const v = e.target.value;
                setCompanyId(v);
                if (v === 'trubeca' || v === 'asgard') setOperationalCompany(v);
              }}
              className="flex-1 rounded-xl bg-slate-950/90 border border-white/10 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 outline-none"
            >
              <option value="trubeca">Trubeca Life Sciences</option>
              <option value="asgard">Asgard Labs</option>
              <option value="both">Combined Group</option>
            </select>
            <button
              onClick={() => setCompanyId(null)}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white"
              title="Workspace Chooser"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <nav className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
                  active ? theme.activeNav : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3 pt-4 border-t border-white/[0.06]">
          {isMaster && (
            <button
              onClick={() => setExportModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 px-3.5 py-2.5 text-xs font-semibold transition"
            >
              <Download className="w-4 h-4" /> Master Excel Export
            </button>
          )}
          <div className="hidden md:flex items-center justify-between">
            <div className="text-[11px] text-slate-400 truncate pr-2">{profile.email}</div>
            <button
              onClick={() => signOut(auth)}
              className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-[#060913]/80 backdrop-blur-xl border-b border-white/[0.06] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5">
            <h1 className="text-base font-bold text-white tracking-tight">{currentNav?.label}</h1>
            <span className="text-[11px] text-slate-500">•</span>
            <span className={`text-xs font-medium ${theme.badge}`}>{theme.label}</span>
          </div>

          {activeCompany === 'both' && tab !== 'dashboard' && tab !== 'team' && (
            <div className="inline-flex items-center rounded-xl bg-slate-900 border border-white/10 p-0.5 text-xs">
              <button
                onClick={() => setOperationalCompany('trubeca')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  operationalCompany === 'trubeca' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Trubeca
              </button>
              <button
                onClick={() => setOperationalCompany('asgard')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  operationalCompany === 'asgard' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Asgard
              </button>
            </div>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            {tab === 'dashboard' && showDashboard && (
              <DashboardModule companyId={activeCompany} onNavigate={(nextTab) => setTab(nextTab)} />
            )}
            {tab === 'pos' && showPurchaseOrders && (
              <PurchaseOrdersModule
                companyId={targetCompany}
                isMaster={isMaster}
                notify={notify}
                preselectedSupplier={poDraftSupplier}
                onClearPreselected={() => setPoDraftSupplier(null)}
              />
            )}
            {tab === 'customers' && showCustomers && (
              <CustomersModule
                companyId={targetCompany}
                isMaster={isMaster}
                canWrite={Boolean(profile.canWrite)}
                notify={notify}
              />
            )}
            {tab === 'employees' && (showCustomers || isMaster) && (
              <EmployeesModule companyId={targetCompany} isMaster={isMaster} notify={notify} />
            )}
            {tab === 'medicines' && showMedicines && (
              <MedicinesModule companyId={targetCompany} isMaster={isMaster} notify={notify} />
            )}
            {tab === 'suppliers' && showSuppliers && (
              <SuppliersModule
                companyId={targetCompany}
                isMaster={isMaster}
                notify={notify}
                onCreatePo={(supplier) => {
                  setPoDraftSupplier(supplier);
                  setTab('pos');
                }}
              />
            )}
            {tab === 'team' && isMaster && <TeamAccessPanel notify={notify} />}
          </div>
        </main>
      </div>

      {/* Master Export Modal */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 no-print"
          onClick={() => !exportBusy && setExportModalOpen(false)}
        >
          <div
            className="w-full max-w-lg glass-card rounded-3xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Master Export (Both Companies)</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Exports all Trubeca & Asgard POs, Customers, Sales Executives, Suppliers, Medicines, Team Access, and Photos.
                </p>
              </div>
              {!exportBusy && (
                <button
                  onClick={() => setExportModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {exportBusy ? (
              <div className="rounded-2xl bg-slate-950/80 border border-emerald-500/30 p-5 text-center space-y-2">
                <div className="text-sm font-semibold text-emerald-300 animate-pulse">{exportStatus}</div>
                <p className="text-[11px] text-slate-400">Please keep this tab open until the download starts.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => handleMasterExport('xlsx')}
                  className="rounded-2xl bg-slate-950/80 hover:bg-emerald-600/15 border border-white/10 hover:border-emerald-500/40 p-4 text-left space-y-2 transition"
                >
                  <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
                  <div className="text-sm font-bold text-white">Master Excel (.xlsx)</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    10-sheet Excel workbook with embedded photo thumbnails & clickable links to every file.
                  </p>
                </button>

                <button
                  onClick={() => handleMasterExport('zip')}
                  className="rounded-2xl bg-slate-950/80 hover:bg-sky-600/15 border border-white/10 hover:border-sky-500/40 p-4 text-left space-y-2 transition"
                >
                  <FolderArchive className="w-6 h-6 text-sky-400" />
                  <div className="text-sm font-bold text-white">Full Backup (.zip)</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Master Excel + every original customer PDF/photo & medicine photo organized in folders.
                  </p>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 border border-emerald-500/40 px-4 py-3 text-xs font-semibold text-emerald-300 shadow-2xl no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
