import { Layers, ArrowRight, LogOut, Pill, ShieldCheck } from 'lucide-react';
import { SEED_MEDICINES } from '../data/seedMedicines';

export default function CompanySelector({ profile, isMaster, onSelect, onSignOut }) {
  const trubecaCount = (SEED_MEDICINES.trubeca || []).length;
  const asgardCount = (SEED_MEDICINES.asgard || []).length;

  const cards = [
    {
      id: 'trubeca',
      title: 'Trubeca Life Sciences',
      subtitle: 'Pharma distribution, compliance vault, purchase orders & cost analytics.',
      meta: `${trubecaCount} Preloaded Products`,
      glow: 'group-hover:shadow-emerald-500/15',
      border: 'border-emerald-500/20 hover:border-emerald-400/60',
      badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      gradient: 'from-emerald-500/15 via-teal-500/5 to-transparent',
      logo: '/logo-trubeca.png',
    },
    {
      id: 'asgard',
      title: 'Asgard Labs',
      subtitle: 'Formulations catalog, supplier dispatch tracking & PO ledger.',
      meta: `${asgardCount} Preloaded Products`,
      glow: 'group-hover:shadow-sky-500/15',
      border: 'border-sky-500/20 hover:border-sky-400/60',
      badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      gradient: 'from-sky-500/15 via-indigo-500/5 to-transparent',
      logo: '/logo-asgrad.png',
    },
    {
      id: 'both',
      title: 'Combined Group View',
      subtitle: 'Consolidated executive KPIs, top suppliers & top medicines across both entities.',
      meta: `${trubecaCount + asgardCount} Total Products`,
      glow: 'group-hover:shadow-purple-500/15',
      border: 'border-purple-500/20 hover:border-purple-400/60',
      badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
      gradient: 'from-purple-500/15 via-fuchsia-500/5 to-transparent',
      isCombined: true,
    },
  ];

  return (
    <div className="min-h-screen bg-[#060913] relative overflow-hidden text-slate-100 flex flex-col justify-center p-6">
      <div className="pointer-events-none absolute -top-40 left-1/3 w-[640px] h-[420px] rounded-full bg-emerald-500/10 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 right-1/4 w-[600px] h-[400px] rounded-full bg-purple-500/10 blur-[130px]" />

      <div className="relative max-w-5xl w-full mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> {isMaster ? 'Master Admin' : 'Team Member'}
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-3 tracking-tight">
              Select your workspace
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Signed in as <span className="text-slate-200 font-medium">{profile.email}</span>
            </p>
          </div>
          <button
            onClick={onSignOut}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/80 hover:bg-slate-800 px-4 py-2.5 text-xs font-medium text-slate-300 transition"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {cards.map((c) => (
            <button
              key={c.id}
              onClick={() => onSelect(c.id)}
              className={`group relative overflow-hidden text-left glass-card rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl ${c.border} ${c.glow}`}
            >
              <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br opacity-80 ${c.gradient}`} />
              <div className="relative flex flex-col h-full">
                <div className="flex items-center justify-between mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-white p-2 flex items-center justify-center shadow-lg">
                    {c.isCombined ? (
                      <Layers className="w-7 h-7 text-purple-700" />
                    ) : (
                      <img src={c.logo} alt={c.title} className="w-full h-full object-contain" />
                    )}
                  </div>
                  <span className={`inline-flex items-center gap-1 text-[11px] font-medium border px-2.5 py-1 rounded-full ${c.badge}`}>
                    <Pill className="w-3 h-3" /> {c.meta}
                  </span>
                </div>

                <h2 className="text-xl font-bold text-white tracking-tight">{c.title}</h2>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed flex-1">{c.subtitle}</p>

                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-xs font-semibold text-white">
                  <span>Open Workspace</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
