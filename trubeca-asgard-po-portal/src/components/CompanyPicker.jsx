import React from 'react';
import { ArrowRight, Layers, LogOut } from 'lucide-react';
import { formatINR, getEffectivePOValue } from '../utils/format';

export default function CompanyPicker({ userEmail, pos, medicinesTrubeca, medicinesAsgard, onSelect, onSignOut }) {
  const calcStats = (filterFn) => {
    const list = pos.filter((p) => p.status !== 'Cancelled' && filterFn(p));
    const total = list.reduce((s, p) => s + getEffectivePOValue(p), 0);
    return { count: list.length, total };
  };

  const truStats = calcStats((p) => (p.company || 'trubeca') === 'trubeca');
  const asgStats = calcStats((p) => p.company === 'asgard');
  const allStats = calcStats(() => true);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-50 via-sky-50/40 to-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-6 py-4 backdrop-blur">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Select Purchase Order Portal</h1>
          <p className="text-xs text-slate-500">Signed in as <span className="font-semibold text-slate-700">{userEmail}</span></p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center p-6">
        <div className="w-full max-w-5xl">
          <div className="mb-8 text-center">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Which workspace do you want to open?
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              You can switch between Trubeca™, Asgard, and Combined views anytime from the sidebar.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Trubeca™ Card */}
            <button
              type="button"
              onClick={() => onSelect('trubeca')}
              className="group flex flex-col justify-between rounded-2xl border-2 border-sky-200 bg-white p-6 text-left shadow-sm hover:border-brand-500 hover:shadow-xl transition-all"
            >
              <div>
                <div className="flex h-16 items-center justify-start rounded-xl bg-sky-50 px-4">
                  <img src="/logo-trubeca.png" alt="Trubeca™" className="max-h-11 w-auto object-contain" />
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-900">Trubeca™ PO Portal</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Lifesciences purchase orders, suppliers, PDFs & {medicinesTrubeca.length}-medicine catalog.
                </p>
              </div>
              <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{truStats.count} active POs</span>
                  <span className="font-bold text-brand-700">{formatINR(truStats.total)}</span>
                </div>
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 group-hover:translate-x-1 transition-transform">
                  Open Trubeca™ <ArrowRight className="h-4 w-4" />
                </div>
              </div>
            </button>

            {/* Asgard Card */}
            <button
              type="button"
              onClick={() => onSelect('asgard')}
              className="group flex flex-col justify-between rounded-2xl border-2 border-indigo-200 bg-white p-6 text-left shadow-sm hover:border-blue-700 hover:shadow-xl transition-all"
            >
              <div>
                <div className="flex h-16 items-center justify-start rounded-xl bg-slate-50 px-4">
                  <img src="/logo-asgard.png" alt="Asgard" className="max-h-12 w-auto object-contain" />
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-900">Asgard PO Portal</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Asgard purchase orders, suppliers, PDFs & {medicinesAsgard.length} medicines.
                </p>
              </div>
              <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{asgStats.count} active POs</span>
                  <span className="font-bold text-blue-700">{formatINR(asgStats.total)}</span>
                </div>
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 group-hover:translate-x-1 transition-transform">
                  Open Asgard <ArrowRight className="h-4 w-4" />
                </div>
              </div>
            </button>

            {/* Combined Card */}
            <button
              type="button"
              onClick={() => onSelect('combined')}
              className="group flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-gradient-to-b from-slate-900 to-blue-950 p-6 text-left text-white shadow-sm hover:border-tealbrand-500 hover:shadow-xl transition-all"
            >
              <div>
                <div className="flex h-16 items-center gap-3 rounded-xl bg-white/10 px-4">
                  <Layers className="h-7 w-7 text-tealbrand-500" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    All Companies
                  </span>
                </div>
                <h3 className="mt-5 text-xl font-bold text-white">Combined PO Portal</h3>
                <p className="mt-1 text-xs text-slate-300">
                  Unified dashboard, analytics & purchase orders across both Trubeca™ and Asgard.
                </p>
              </div>
              <div className="mt-6 space-y-3 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{allStats.count} total active POs</span>
                  <span className="font-bold text-tealbrand-500">{formatINR(allStats.total)}</span>
                </div>
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-tealbrand-500 group-hover:translate-x-1 transition-transform">
                  Open Combined <ArrowRight className="h-4 w-4" />
                </div>
              </div>
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-3.5 text-center text-xs text-slate-500">
        © 2026 Trubeca™ & Asgard. All rights reserved.
      </footer>
    </div>
  );
}
