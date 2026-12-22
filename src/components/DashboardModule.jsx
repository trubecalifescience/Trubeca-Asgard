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
import { Package, IndianRupee, CheckCircle2, FileCheck2, AlertCircle } from 'lucide-react';
import { db } from '../firebase';

const STATUS_COLORS = {
  Pending: '#f59e0b',
  'In Progress': '#38bdf8',
  Partial: '#a855f7',
  Delivered: '#10b981',
  Cancelled: '#f43f5e',
};

export default function DashboardModule({ companyId }) {
  const [pos, setPos] = useState([]);
  const [customers, setCustomers] = useState([]);

  useEffect(() => {
    const unsubPo = onSnapshot(collection(db, 'companies', companyId, 'purchaseOrders'), (snap) => {
      setPos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const unsubCust = onSnapshot(collection(db, 'companies', companyId, 'customers'), (snap) => {
      setCustomers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => {
      unsubPo();
      unsubCust();
    };
  }, [companyId]);

  const totalPOValue = pos.reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);
  const totalAdvance = pos.reduce((acc, p) => acc + Number(p.advancePaid || 0), 0);
  const pendingBalance = Math.max(0, totalPOValue - totalAdvance);
  const deliveredCount = pos.filter((p) => p.status === 'Delivered').length;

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

  const spendData = pos.slice(0, 8).map((p) => ({
    name: p.poNumber || p.supplierName?.slice(0, 10) || 'PO',
    Total: Number(p.totalAmount || 0),
    Advance: Number(p.advancePaid || 0),
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Total PO Value</span>
            <IndianRupee className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white">₹{totalPOValue.toLocaleString('en-IN')}</div>
          <div className="text-xs text-slate-500 mt-1">{pos.length} active purchase orders</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Advance Paid</span>
            <CheckCircle2 className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-sky-300">₹{totalAdvance.toLocaleString('en-IN')}</div>
          <div className="text-xs text-slate-500 mt-1">Balance: ₹{pendingBalance.toLocaleString('en-IN')}</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Delivered POs</span>
            <Package className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-white">{deliveredCount} / {pos.length}</div>
          <div className="text-xs text-slate-500 mt-1">
            {pos.filter((p) => p.status === 'Partial').length} partially delivered
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Compliance Docs</span>
            <FileCheck2 className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white">{compliancePct}%</div>
          <div className="text-xs text-slate-500 mt-1">GST / DL / FSSAI across {customers.length} customers</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-semibold text-white mb-4">PO Value vs Advance Paid</h3>
          <div className="h-64">
            {spendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 gap-2">
                <AlertCircle className="w-4 h-4" /> Create a Purchase Order to populate this chart.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={spendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                  />
                  <Bar dataKey="Total" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Advance" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-semibold text-white mb-4">PO Status Breakdown</h3>
          <div className="h-64">
            {statusData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No PO data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex flex-wrap gap-2 mt-2 justify-center">
            {statusData.map((s) => (
              <span key={s.name} className="text-[11px] flex items-center gap-1.5 text-slate-300 bg-slate-950 px-2 py-0.5 rounded-full border border-slate-800">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[s.name] || '#64748b' }} />
                {s.name}: {s.value}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
