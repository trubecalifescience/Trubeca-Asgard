import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Clock,
  CreditCard,
  Eye,
  Filter,
  IndianRupee,
  Package,
  RotateCcw,
  ShoppingCart,
} from 'lucide-react';
import { getCompanyMeta } from '../config/brand';
import {
  PAYMENT_COLORS,
  STATUS_COLORS,
  formatDate,
  formatINR,
  formatINRCompact,
  formatNumberIN,
  getEffectivePOValue,
  getPaymentStatus,
} from '../utils/format';

const DONUT_COLORS = {
  Ordered: '#0284c7',
  Shipped: '#f59e0b',
  'Partially Received': '#6366f1',
  Received: '#10b981',
  Cancelled: '#f43f5e',
};

export default function Dashboard({ workspace, pos, suppliers, onViewPO, onNavigateOrders }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [companyFilter, setCompanyFilter] = useState('ALL');

  const isCombined = workspace === 'combined';

  const filteredPOs = useMemo(() => {
    return pos.filter((po) => {
      if (isCombined && companyFilter !== 'ALL' && (po.company || 'trubeca') !== companyFilter) {
        return false;
      }
      if (startDate && po.poDate && po.poDate < startDate) return false;
      if (endDate && po.poDate && po.poDate > endDate) return false;
      if (supplierFilter !== 'ALL') {
        if (po.supplierId !== supplierFilter && po.supplierName !== supplierFilter) return false;
      }
      return true;
    });
  }, [pos, isCombined, companyFilter, startDate, endDate, supplierFilter]);

  const activePOs = useMemo(
    () => filteredPOs.filter((po) => po.status !== 'Cancelled'),
    [filteredPOs]
  );

  const metrics = useMemo(() => {
    let totalPurchaseValue = 0;
    let pendingCount = 0;
    let pendingValue = 0;
    let totalPaid = 0;
    let totalBalance = 0;
    for (const po of activePOs) {
      const val = getEffectivePOValue(po);
      const paid = Number(po.amountPaid) || 0;
      totalPurchaseValue += val;
      totalPaid += paid;
      totalBalance += Math.max(0, val - paid);
      if (po.status === 'Ordered' || po.status === 'Shipped' || po.status === 'Partially Received') {
        pendingCount += 1;
        pendingValue += val;
      }
    }
    return {
      totalPurchaseValue,
      totalPOs: filteredPOs.length,
      pendingCount,
      pendingValue,
      totalPaid,
      totalBalance,
      paidPercent:
        totalPurchaseValue > 0 ? Math.min(100, Math.round((totalPaid / totalPurchaseValue) * 100)) : 0,
    };
  }, [activePOs, filteredPOs]);

  const statusData = useMemo(() => {
    const counts = { Ordered: 0, Shipped: 0, Received: 0, 'Partially Received': 0, Cancelled: 0 };
    for (const po of filteredPOs) {
      if (counts[po.status] !== undefined) counts[po.status] += 1;
    }
    const base = ['Ordered', 'Shipped', 'Received'];
    const extras = ['Partially Received', 'Cancelled'].filter((s) => counts[s] > 0);
    return [...base, ...extras].map((name) => ({ name, value: counts[name], color: DONUT_COLORS[name] }));
  }, [filteredPOs]);

  const monthlySpend = useMemo(() => {
    const map = {};
    for (const po of activePOs) {
      if (!po.poDate) continue;
      const key = po.poDate.slice(0, 7);
      map[key] = (map[key] || 0) + getEffectivePOValue(po);
    }
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ym, spend]) => {
        const [y, m] = ym.split('-');
        const label = new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-IN', {
          month: 'short',
          year: '2-digit',
        });
        return { month: label, spend };
      });
  }, [activePOs]);

  const topSuppliers = useMemo(() => {
    const map = {};
    for (const po of activePOs) {
      const name = po.supplierName || 'Unknown Supplier';
      map[name] = (map[name] || 0) + getEffectivePOValue(po);
    }
    return Object.entries(map)
      .map(([name, spend]) => ({ name, spend }))
      .sort((a, b) => b.spend - a.spend)
      .slice(0, 5);
  }, [activePOs]);

  const topMedicines = useMemo(() => {
    const map = {};
    for (const po of activePOs) {
      for (const item of po.items || []) {
        const label = `${item.name}${item.packSize ? ` (${item.packSize})` : ''}`;
        const qty =
          po.status === 'Received' || po.status === 'Partially Received'
            ? Number(item.receivedQuantity ?? item.quantity) || 0
            : Number(item.quantity) || 0;
        map[label] = (map[label] || 0) + qty;
      }
    }
    return Object.entries(map)
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [activePOs]);

  const recentPOs = useMemo(() => {
    return [...filteredPOs]
      .sort((a, b) => (b.poDate || '').localeCompare(a.poDate || '') || (b.poNumber || '').localeCompare(a.poNumber || ''))
      .slice(0, 8);
  }, [filteredPOs]);

  const hasFilters = startDate || endDate || supplierFilter !== 'ALL' || (isCombined && companyFilter !== 'ALL');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mr-1 self-center">
          <Filter className="h-4 w-4 text-brand-600" />
          Filters
        </div>
        {isCombined && (
          <div className="flex-1 min-w-[140px]">
            <label className="block text-xs font-medium text-slate-500 mb-1">Company</label>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="ALL">Both Companies</option>
              <option value="trubeca">Trubeca™</option>
              <option value="asgard">Asgard</option>
            </select>
          </div>
        )}
        <div className="flex-1 min-w-[140px]">
          <label className="block text-xs font-medium text-slate-500 mb-1">From Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
        <div className="flex-1 min-w-[140px]">
          <label className="block text-xs font-medium text-slate-500 mb-1">To Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-medium text-slate-500 mb-1">Supplier</label>
          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="ALL">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              setSupplierFilter('ALL');
              setCompanyFilter('ALL');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Purchase Value
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatINR(metrics.totalPurchaseValue)}
          </div>
          <div className="mt-1 text-xs text-slate-500">{activePOs.length} active POs</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Purchase Orders
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-tealbrand-50 text-tealbrand-600">
              <ShoppingCart className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{formatNumberIN(metrics.totalPOs)}</div>
          <div className="mt-1 text-xs text-slate-500">
            {statusData.find((s) => s.name === 'Received')?.value || 0} received •{' '}
            {statusData.find((s) => s.name === 'Shipped')?.value || 0} shipped
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pending Deliveries
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{metrics.pendingCount}</span>
            <span className="text-sm font-medium text-slate-500">POs</span>
          </div>
          <div className="mt-1 text-xs font-medium text-amber-700">
            Value: {formatINR(metrics.pendingValue)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Paid vs Balance Due
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CreditCard className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div>
              <div className="text-[11px] text-slate-500">Paid</div>
              <div className="text-base font-bold text-emerald-700">{formatINR(metrics.totalPaid)}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500">Balance Due</div>
              <div className="text-base font-bold text-rose-600">{formatINR(metrics.totalBalance)}</div>
            </div>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-tealbrand-500 to-emerald-500 transition-all"
              style={{ width: `${metrics.paidPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="text-sm font-semibold text-slate-800">Purchase Orders by Status</h2>
          <p className="text-xs text-slate-500">Ordered, Shipped & Received breakdown</p>
          {filteredPOs.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              No purchase orders yet.
            </div>
          ) : (
            <div className="mt-3 flex flex-col items-center sm:flex-row">
              <div className="h-56 w-full sm:w-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData.filter((s) => s.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {statusData
                        .filter((s) => s.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip formatter={(val) => [`${val} POs`, 'Count']} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2.5 w-full sm:pl-4">
                {statusData.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="text-slate-700">{s.name}</span>
                    </div>
                    <span className="font-semibold text-slate-900">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="text-sm font-semibold text-slate-800">Monthly Purchase Spend</h2>
          <p className="text-xs text-slate-500">Total bill value across active POs</p>
          {monthlySpend.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              No spend data available.
            </div>
          ) : (
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySpend} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tickFormatter={formatINRCompact} tick={{ fontSize: 11, fill: '#64748b' }} width={64} />
                  <Tooltip formatter={(val) => [formatINR(val), 'Spend']} />
                  <Bar
                    dataKey="spend"
                    fill={workspace === 'asgard' ? '#1d4ed8' : '#008cc9'}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top 5 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-800">Top 5 Suppliers by Spend</h2>
          <p className="text-xs text-slate-500 mb-4">Ranked by total purchase value</p>
          {topSuppliers.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">No supplier data yet.</div>
          ) : (
            <div className="space-y-3.5">
              {topSuppliers.map((sup, idx) => {
                const pct = topSuppliers[0].spend > 0 ? Math.round((sup.spend / topSuppliers[0].spend) * 100) : 0;
                return (
                  <div key={sup.name}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="font-medium text-slate-800 truncate pr-3">
                        {idx + 1}. {sup.name}
                      </span>
                      <span className="font-semibold text-brand-700 shrink-0">{formatINR(sup.spend)}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-500 to-tealbrand-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Top 5 Medicines by Quantity</h2>
              <p className="text-xs text-slate-500">Total packs ordered / received</p>
            </div>
            <Package className="h-4 w-4 text-tealbrand-600" />
          </div>
          {topMedicines.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">No medicine items yet.</div>
          ) : (
            <div className="space-y-3.5">
              {topMedicines.map((med, idx) => {
                const pct = topMedicines[0].quantity > 0 ? Math.round((med.quantity / topMedicines[0].quantity) * 100) : 0;
                return (
                  <div key={med.name}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="font-medium text-slate-800 truncate pr-3">
                        {idx + 1}. {med.name}
                      </span>
                      <span className="font-semibold text-tealbrand-700 shrink-0">
                        {formatNumberIN(med.quantity)} packs
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-tealbrand-600 to-emerald-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent POs */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Recent Purchase Orders</h2>
            <p className="text-xs text-slate-500">Click any order to view details or print PDF</p>
          </div>
          <button
            type="button"
            onClick={onNavigateOrders}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            View all POs →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                {isCombined && <th className="px-4 py-3 text-left">Company</th>}
                <th className="px-4 py-3 text-left">PO Number</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Supplier</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Total Value</th>
                <th className="px-4 py-3 text-left">Payment</th>
                <th className="px-4 py-3 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {recentPOs.length === 0 ? (
                <tr>
                  <td colSpan={isCombined ? 8 : 7} className="px-4 py-8 text-center text-slate-400">
                    No purchase orders match the selected filters.
                  </td>
                </tr>
              ) : (
                recentPOs.map((po) => {
                  const val = getEffectivePOValue(po);
                  const payStatus = getPaymentStatus(val, po.amountPaid);
                  const cMeta = getCompanyMeta(po.company || 'trubeca');
                  return (
                    <tr
                      key={po.id}
                      onClick={() => onViewPO(po)}
                      className="cursor-pointer hover:bg-brand-50/40 transition-colors"
                    >
                      {isCombined && (
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cMeta.badgeClass}`}>
                            {cMeta.name}
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-3 font-semibold text-brand-700 whitespace-nowrap">{po.poNumber}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDate(po.poDate)}</td>
                      <td className="px-4 py-3 text-slate-800 max-w-[200px] truncate">{po.supplierName}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[po.status] || 'bg-slate-100 text-slate-700'}`}>
                          {po.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">{formatINR(val)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${PAYMENT_COLORS[payStatus]}`}>
                          {payStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewPO(po);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
