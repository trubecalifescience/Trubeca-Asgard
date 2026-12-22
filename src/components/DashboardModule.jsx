import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  IndianRupee,
  Package,
  CheckCircle2,
  FileCheck2,
  Trophy,
  Pill,
  Clock,
  ArrowUpRight,
  Plus,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { db } from '../firebase';

const STATUS_COLORS = {
  Pending: '#f59e0b',
  'In Progress': '#38bdf8',
  Partial: '#a855f7',
  Shipped: '#06b6d4',
  Delivered: '#10b981',
  Cancelled: '#f43f5e',
};

function getPoTotal(p) {
  if (Array.isArray(p.items) && p.items.length > 0) {
    return (
      Math.round(
        p.items.reduce((s, it) => {
          const base = Number(it.qtyOrdered || 0) * Number(it.rate || 0);
          const dev = Number(it.devCharge || 0);
          const medGst = (base * Number(it.gstRate ?? 0)) / 100;
          const devGst = (dev * Number(it.devGstRate ?? it.gstRate ?? 0)) / 100;
          return s + base + dev + medGst + devGst;
        }, 0) * 100
      ) / 100
    );
  }
  return Number(p.totalAmount || 0);
}

function getPoPaid(p) {
  if (Array.isArray(p.payments) && p.payments.length > 0) {
    return p.payments.reduce((s, pay) => s + Number(pay.amount || 0), 0);
  }
  return Number(p.advancePaid || 0);
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardModule({ companyId, onNavigate }) {
  const [pos, setPos] = useState([]);
  const [customers, setCustomers] = useState([]);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const scopeList = companyId === 'both' ? ['trubeca', 'asgard'] : [companyId];
    const poMap = {};
    const custMap = {};
    const unsubs = [];

    scopeList.forEach((cid) => {
      unsubs.push(
        onSnapshot(collection(db, 'companies', cid, 'purchaseOrders'), (snap) => {
          poMap[cid] = snap.docs.map((d) => ({ id: `${cid}_${d.id}`, _company: cid, ...d.data() }));
          setPos(Object.values(poMap).flat());
        })
      );
      unsubs.push(
        onSnapshot(collection(db, 'companies', cid, 'customers'), (snap) => {
          custMap[cid] = snap.docs.map((d) => ({ id: `${cid}_${d.id}`, _company: cid, ...d.data() }));
          setCustomers(Object.values(custMap).flat());
        })
      );
    });

    return () => unsubs.forEach((u) => u());
  }, [companyId]);

  const totalPOValue = pos.reduce((acc, p) => acc + getPoTotal(p), 0);
  const totalPaid = pos.reduce((acc, p) => acc + getPoPaid(p), 0);
  const pendingBalance = Math.max(0, Math.round((totalPOValue - totalPaid) * 100) / 100);
  const paidPct = totalPOValue > 0 ? Math.min(100, Math.round((totalPaid / totalPOValue) * 100)) : 0;
  const duePct = totalPOValue > 0 ? Math.max(0, 100 - paidPct) : 0;
  const unpaidPosCount = pos.filter((p) => getPoTotal(p) - getPoPaid(p) > 0).length;

  const deliveredCount = pos.filter((p) => p.status === 'Delivered').length;
  const shippedCount = pos.filter((p) => p.status === 'Shipped' || p.shipped).length;
  const deliveryPct = pos.length > 0 ? Math.round((deliveredCount / pos.length) * 100) : 0;

  const requiredDocs = ['gst', 'dl', 'fssai'];
  const totalSlots = customers.length * requiredDocs.length;
  const filledSlots = customers.reduce((acc, c) => {
    const docs = c.docs || {};
    return acc + requiredDocs.filter((k) => Boolean(docs[k]?.url)).length;
  }, 0);
  const compliancePct = totalSlots > 0 ? Math.round((filledSlots / totalSlots) * 100) : 0;

  const statusData = Object.entries(
    pos.reduce((acc, p) => {
      const s = p.status || 'Pending';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const spendData = [...pos]
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 8)
    .reverse()
    .map((p) => ({
      name: p.poNumber || p.supplierName?.slice(0, 10) || 'PO',
      Total: getPoTotal(p),
      Paid: getPoPaid(p),
    }));

  const supplierTotals = {};
  pos.forEach((p) => {
    const key = (p.supplierName || 'Unknown').trim();
    if (!supplierTotals[key]) supplierTotals[key] = { value: 0, count: 0 };
    supplierTotals[key].value += getPoTotal(p);
    supplierTotals[key].count += 1;
  });
  const topSuppliers = Object.entries(supplierTotals)
    .sort((a, b) => b[1].value - a[1].value)
    .slice(0, 5);
  const maxSupVal = topSuppliers[0]?.[1]?.value || 1;

  const medTotals = {};
  pos.forEach((p) => {
    if (Array.isArray(p.items) && p.items.length > 0) {
      p.items.forEach((it) => {
        const key = (it.medicine || 'Unnamed').trim();
        if (!medTotals[key]) medTotals[key] = { qty: 0, value: 0 };
        medTotals[key].qty += Number(it.qtyOrdered || 0);
        medTotals[key].value += Number(it.qtyOrdered || 0) * Number(it.rate || 0) + Number(it.devCharge || 0);
      });
    } else if (p.medicine) {
      const key = p.medicine.trim();
      if (!medTotals[key]) medTotals[key] = { qty: 0, value: 0 };
      medTotals[key].qty += Number(p.qtyOrdered || 0);
      medTotals[key].value += Number(p.totalAmount || 0);
    }
  });
  const topMedicines = Object.entries(medTotals)
    .sort((a, b) => b[1].value - a[1].value)
    .slice(0, 5);
  const maxMedVal = topMedicines[0]?.[1]?.value || 1;

  const deliveryWatchlist = pos
    .filter((p) => p.expectedDeliveryDate && p.status !== 'Delivered' && p.status !== 'Cancelled')
    .sort((a, b) => String(a.expectedDeliveryDate).localeCompare(String(b.expectedDeliveryDate)))
    .slice(0, 5);

  const companyLabel =
    companyId === 'both' ? 'Combined Group' : companyId === 'asgard' ? 'Asgard Labs' : 'Trubeca Life Sciences';

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="glass-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-400 uppercase tracking-wider">{companyLabel} • Executive Overview</p>
          <h2 className="text-2xl font-bold text-white mt-1 tracking-tight">{getGreeting()}</h2>
          <p className="text-xs text-slate-400 mt-1">
            Tracking {pos.length} purchase orders, {customers.length} compliance profiles, and ₹{pendingBalance.toLocaleString('en-IN')} pending balance.
          </p>
        </div>
        {onNavigate && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onNavigate('pos')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-950/50 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Manage POs
            </button>
            <button
              onClick={() => onNavigate('customers')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2 text-xs font-medium text-slate-200 transition"
            >
              Compliance Vault <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 5 Executive KPI Cards (Including Dedicated Total Amount Due) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Total PO Volume</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <IndianRupee className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white mt-3 tabular-nums">
            ₹{totalPOValue.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5 flex items-center justify-between">
            <span>{pos.length} total orders</span>
            <span className="text-cyan-400">{shippedCount} shipped</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Amount Paid</span>
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-sky-400" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-sky-300 mt-3 tabular-nums">
            ₹{totalPaid.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 rounded-full" style={{ width: `${paidPct}%` }} />
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
            {paidPct}% of total PO value settled
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 border-amber-500/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-300">Total Amount Due</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-amber-400" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-amber-300 mt-3 tabular-nums">
            ₹{pendingBalance.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full" style={{ width: `${duePct}%` }} />
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5 flex justify-between tabular-nums">
            <span>{duePct}% pending</span>
            <span className="text-amber-200">{unpaidPosCount} POs due</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Delivered POs</span>
            <div className="w-8 h-8 rounded-xl bg-purple-500/15 flex items-center justify-center">
              <Package className="w-4 h-4 text-purple-400" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white mt-3 tabular-nums">
            {deliveredCount} <span className="text-sm font-medium text-slate-500">/ {pos.length}</span>
          </div>
          <div className="mt-2 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-purple-500 rounded-full" style={{ width: `${deliveryPct}%` }} />
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5 flex justify-between">
            <span>{deliveryPct}% completed</span>
            <span>{pos.filter((p) => p.status === 'Partial').length} partial</span>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Compliance Health</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <FileCheck2 className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white mt-3 tabular-nums">{compliancePct}%</div>
          <div className="mt-2 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${compliancePct}%` }} />
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5">
            GST • DL • FSSAI ({customers.length} customers)
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">PO Value vs Payments Settled</h3>
              <p className="text-[11px] text-slate-400">Most recent 8 purchase orders</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Total</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-sky-400" /> Paid</span>
            </div>
          </div>
          <div className="h-64">
            {spendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Create your first Purchase Order to visualize order spend vs payments.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={spendData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                    contentStyle={{
                      backgroundColor: '#0b1120',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '14px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Total" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Paid" fill="#38bdf8" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5 flex flex-col">
          <div className="mb-2">
            <h3 className="text-sm font-semibold text-white">PO Status Mix</h3>
            <p className="text-[11px] text-slate-400">Live pipeline distribution</p>
          </div>
          <div className="h-52 relative flex-1">
            {statusData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">No PO data yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={4}
                    stroke="none"
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1120',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2 justify-center">
            {statusData.map((s) => (
              <span
                key={s.name}
                className="text-[11px] flex items-center gap-1.5 text-slate-300 bg-slate-950/80 px-2.5 py-1 rounded-full border border-white/5"
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[s.name] || '#64748b' }} />
                {s.name}: <strong className="text-white">{s.value}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Leaderboards + Delivery Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-card rounded-3xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" /> Top Suppliers
          </h3>
          <div className="space-y-3">
            {topSuppliers.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">No supplier orders yet.</div>
            ) : (
              topSuppliers.map(([name, info], idx) => (
                <div key={name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-amber-500/15 text-amber-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-white font-medium truncate">{name}</span>
                      <span className="text-[10px] text-slate-500">({info.count} POs)</span>
                    </div>
                    <span className="font-semibold text-emerald-400 tabular-nums shrink-0 ml-2">
                      ₹{info.value.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full"
                      style={{ width: `${Math.max(8, Math.round((info.value / maxSupVal) * 100))}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Pill className="w-4 h-4 text-emerald-400" /> Top Medicines
          </h3>
          <div className="space-y-3">
            {topMedicines.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">No medicine line items yet.</div>
            ) : (
              topMedicines.map(([name, info], idx) => (
                <div key={name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-emerald-500/15 text-emerald-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-white font-medium truncate">{name}</span>
                    </div>
                    <span className="font-semibold text-sky-300 tabular-nums shrink-0 ml-2">
                      ₹{info.value.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-sky-400 rounded-full"
                        style={{ width: `${Math.max(8, Math.round((info.value / maxMedVal) * 100))}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 tabular-nums">{info.qty.toLocaleString('en-IN')} qty</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-400" /> Delivery Watchlist
          </h3>
          <div className="space-y-2.5">
            {deliveryWatchlist.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                No pending expected delivery dates.
              </div>
            ) : (
              deliveryWatchlist.map((p) => {
                const overdue = p.expectedDeliveryDate < today;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl p-3 border text-xs flex items-center justify-between gap-2 ${
                      overdue
                        ? 'bg-rose-500/10 border-rose-500/25'
                        : 'bg-slate-950/70 border-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{p.poNumber} • {p.supplierName}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                        {overdue && <AlertTriangle className="w-3 h-3 text-rose-400" />}
                        <span className={overdue ? 'text-rose-300 font-medium' : ''}>
                          {overdue ? 'Overdue: ' : 'Expected: '}{p.expectedDeliveryDate}
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 text-slate-200 shrink-0">
                      {p.status || 'Pending'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
