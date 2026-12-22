import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Cloud,
  CloudOff,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  ShoppingCart,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getCompanyMeta } from '../config/brand';

export default function Layout({
  workspace,
  userEmail,
  syncStatus,
  trashCount,
  activeTab,
  onTabChange,
  onSwitchWorkspace,
  onSignOut,
  hasSample,
  onClearSample,
  onExportExcel,
  onExportCSV,
  onImportFile,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const fileInputRef = useRef(null);
  const meta = getCompanyMeta(workspace);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: 'Purchase Orders', icon: ShoppingCart },
    { id: 'medicines', label: 'Medicines', icon: Pill },
    { id: 'suppliers', label: 'Suppliers', icon: Building2 },
    {
      id: 'trash',
      label: 'Recently Deleted',
      icon: Trash2,
      badge: trashCount > 0 ? trashCount : null,
    },
  ];

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
      e.target.value = '';
    }
  };

  const SidebarContent = () => (
    <div className={`flex h-full flex-col bg-gradient-to-b ${meta.sidebarBg} text-white`}>
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-3 min-w-0">
          {workspace === 'combined' ? (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15 text-xs font-extrabold">
              T+A
            </div>
          ) : (
            <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg bg-white px-1.5 py-1 shadow-sm">
              <img src={meta.logoPath} alt={meta.name} className="max-h-8 w-auto object-contain" />
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-base font-bold tracking-tight text-white">{meta.name}</div>
            <div className="truncate text-[11px] font-medium text-sky-200">PO Portal</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Switch Company Button */}
      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={() => {
            onSwitchWorkspace();
            setMobileOpen(false);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Switch Company ({workspace === 'combined' ? 'Combined' : meta.name})
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onTabChange(item.id);
                setMobileOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                active
                  ? `bg-gradient-to-r ${meta.activeNav} text-white shadow-md`
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== null && item.badge !== undefined && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-2">
        <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-sky-200">
          Backup & Data
        </div>
        <button
          type="button"
          onClick={onExportExcel}
          className="flex w-full items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
        >
          <FileSpreadsheet className="h-4 w-4 text-tealbrand-500" />
          Export All (.xlsx)
        </button>
        <button
          type="button"
          onClick={onExportCSV}
          className="flex w-full items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
        >
          <Download className="h-4 w-4 text-sky-300" />
          Export POs (.csv)
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
        >
          <Upload className="h-4 w-4 text-amber-300" />
          Import Excel / CSV
        </button>
        {hasSample && (
          <button
            type="button"
            onClick={onClearSample}
            className="flex w-full items-center gap-2 rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
          >
            <Trash2 className="h-4 w-4" />
            Clear sample data
          </button>
        )}
      </div>

      {/* User Footer */}
      <div className="border-t border-white/10 px-3 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="truncate text-[11px] text-slate-300" title={userEmail}>
            {userEmail}
          </span>
          <button
            type="button"
            onClick={onSignOut}
            className="shrink-0 rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <div className="px-1 text-[10px] text-slate-400">{meta.footerText}</div>
      </div>
    </div>
  );

  const currentNav = navItems.find((n) => n.id === activeTab);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleFileChange}
        className="hidden"
      />

      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 shadow-xl no-print">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw]">
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              {workspace !== 'combined' && (
                <img src={meta.logoPath} alt={meta.name} className="hidden sm:block h-7 w-auto object-contain" />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm sm:text-base truncate">{meta.name}</span>
                  <span className="text-slate-300">/</span>
                  <h1 className="text-sm sm:text-base font-semibold text-brand-700 truncate">
                    {currentNav?.label || 'PO Portal'}
                  </h1>
                </div>
                <p className="hidden md:block text-xs text-slate-500 truncate">{meta.tagline}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                syncStatus === 'cloud'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : syncStatus === 'saving'
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-slate-200 bg-slate-100 text-slate-600'
              }`}
              title="Cloud sync status"
            >
              {syncStatus === 'local' ? (
                <CloudOff className="h-3.5 w-3.5" />
              ) : (
                <Cloud className="h-3.5 w-3.5" />
              )}
              {syncStatus === 'saving'
                ? 'Saving...'
                : syncStatus === 'cloud'
                ? 'Synced'
                : 'Local'}
            </span>
            <button
              type="button"
              onClick={onSwitchWorkspace}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Switch
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>

        <footer className="border-t border-slate-200 bg-white px-6 py-3.5 text-center text-xs text-slate-500 no-print">
          {meta.footerText}
        </footer>
      </div>
    </div>
  );
}
