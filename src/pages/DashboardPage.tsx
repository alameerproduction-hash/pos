import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  DollarSign,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { initializeStarterCatalog } from '../lib/seed';
import { formatCurrency, formatDateKey, formatDateTime, formatNumber } from '../lib/format';
import { PageRoute } from '../types';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Modal,
  PageHeader,
  StatusText,
  Surface,
} from '../components/ui/Primitives';

export function DashboardPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { profile } = useAuth();
  const { settings, orders, expenses, ingredients, products, activeShift, openShift, closeShift } =
    useData();
  const { notify } = useToast();

  const [seeding, setSeeding] = useState(false);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shiftAmount, setShiftAmount] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');

  const currency = settings.currency || 'PKR';
  const tz = settings.timezone || 'Asia/Karachi';
  const todayKey = formatDateKey(new Date(), tz);

  const metrics = useMemo(() => {
    const validPaid = orders.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled');
    const todayOrders = orders.filter((o) => formatDateKey(o.createdAt, tz) === todayKey);
    const todayPaid = todayOrders.filter(
      (o) => o.paymentStatus === 'paid' && o.status !== 'cancelled'
    );

    const todaySales = todayPaid.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const totalRevenue = validPaid.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const totalCost = validPaid.reduce((s, o) => s + (Number(o.costTotal) || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const netProfit = totalRevenue - totalCost - totalExpenses;
    const avgOrder = validPaid.length > 0 ? totalRevenue / validPaid.length : 0;

    const pendingCount = orders.filter((o) =>
      ['new', 'preparing', 'ready', 'held'].includes(o.status)
    ).length;
    const completedCount = orders.filter((o) => o.status === 'completed').length;
    const cancelledCount = orders.filter((o) => o.status === 'cancelled').length;

    // Best-selling products
    const productMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of validPaid) {
      for (const item of o.items) {
        const cur = productMap.get(item.productId) || { name: item.name, qty: 0, revenue: 0 };
        cur.qty += item.quantity;
        cur.revenue += item.lineTotal;
        productMap.set(item.productId, cur);
      }
    }
    const bestSellers = Array.from(productMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Last 7 days daily revenue series
    const days: { key: string; label: string; sales: number; orders: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = formatDateKey(d, tz);
      const label = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: tz }).format(d);
      days.push({ key, label, sales: 0, orders: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const o of validPaid) {
      const k = formatDateKey(o.createdAt, tz);
      const slot = dayMap.get(k);
      if (slot) {
        slot.sales += Number(o.grandTotal) || 0;
        slot.orders += 1;
      }
    }

    return {
      todaySales,
      todayOrderCount: todayOrders.length,
      totalRevenue,
      netProfit,
      avgOrder,
      pendingCount,
      completedCount,
      cancelledCount,
      bestSellers,
      chartDays: days,
    };
  }, [orders, expenses, todayKey, tz]);

  const lowStock = useMemo(
    () => ingredients.filter((i) => Number(i.currentStock) <= Number(i.minStock)),
    [ingredients]
  );

  const recentOrders = useMemo(() => orders.slice(0, 8), [orders]);

  const handleLoadStarter = async () => {
    setSeeding(true);
    try {
      await initializeStarterCatalog();
      notify('Starter catalog loaded', 'success', 'Categories, signature menu items, tables & ingredients created.');
    } catch (err) {
      notify('Failed to load starter catalog', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSeeding(false);
    }
  };

  const handleShiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(shiftAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      notify('Enter a valid cash amount', 'error');
      return;
    }
    if (activeShift) {
      await closeShift(activeShift.id, amount, shiftNotes);
      notify('Cash drawer shift closed', 'success');
    } else {
      await openShift(amount, shiftNotes);
      notify('Cash drawer shift opened', 'success');
    }
    setShiftAmount('');
    setShiftNotes('');
    setShiftModalOpen(false);
  };

  const kpis = [
    {
      label: "Today's Sales",
      value: formatCurrency(metrics.todaySales, currency),
      meta: `${metrics.todayOrderCount} orders today`,
      icon: DollarSign,
      accent: 'text-[#D4AF37]',
    },
    {
      label: 'Total Revenue',
      value: formatCurrency(metrics.totalRevenue, currency),
      meta: `${metrics.completedCount} completed`,
      icon: TrendingUp,
      accent: 'text-emerald-500',
    },
    {
      label: 'Net Profit',
      value: formatCurrency(metrics.netProfit, currency),
      meta: 'After COGS & expenses',
      icon: Wallet,
      accent: metrics.netProfit >= 0 ? 'text-[#2563EB] dark:text-blue-400' : 'text-[#E63946]',
    },
    {
      label: 'Average Order Value',
      value: formatCurrency(metrics.avgOrder, currency),
      meta: `${metrics.pendingCount} active · ${metrics.cancelledCount} cancelled`,
      icon: ShoppingBag,
      accent: 'text-neutral-500 dark:text-neutral-300',
    },
  ];

  const statusTone = (status: string): 'blue' | 'amber' | 'green' | 'red' | 'neutral' => {
    if (status === 'new') return 'blue';
    if (status === 'preparing') return 'amber';
    if (status === 'ready' || status === 'completed') return 'green';
    if (status === 'cancelled') return 'red';
    return 'neutral';
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Executive Overview"
        subtitle={`Live restaurant operations · ${settings.timezone}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setShiftAmount(activeShift ? String(activeShift.expectedCash) : '');
                setShiftModalOpen(true);
              }}
              className={btnSecondaryClass}
            >
              <Clock className="h-4 w-4" />
              {activeShift ? 'Close Shift' : 'Open Shift'}
            </button>
            <button type="button" onClick={() => onNavigate('pos')} className={btnPrimaryClass}>
              Launch POS
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        }
      />

      {/* Explicit starter menu setup prompt when catalog is empty (Owner only, zero fake sales) */}
      {profile?.role === 'owner' && products.length === 0 && (
        <Surface className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#D4AF37]/35 bg-[#D4AF37]/[0.06]">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#111114] dark:text-white">
                Ready to configure your menu?
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Populate starter categories (Burgers, Pizza, Rice, BBQ, Drinks, Deals), 6 signature dishes with studio photos, 8 tables, and sample ingredients. No fake sales or orders are added.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleLoadStarter()}
            className={btnPrimaryClass}
          >
            {seeding ? 'Setting up…' : 'Load Starter Catalog'}
          </button>
        </Surface>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.04 }}
            >
              <Surface className="p-5 h-full flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    {kpi.label}
                  </span>
                  <Icon className={`h-4 w-4 shrink-0 ${kpi.accent}`} />
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-semibold tracking-tight font-mono tabular-nums text-[#111114] dark:text-white">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{kpi.meta}</p>
                </div>
              </Surface>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Surface className="lg:col-span-7 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#111114] dark:text-white">
                Daily Revenue
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Last 7 days</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#9F7A13] dark:text-[#D4AF37]">
              {formatCurrency(
                metrics.chartDays.reduce((s, d) => s + d.sales, 0),
                currency
              )}
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.chartDays}>
                <defs>
                  <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#D4AF37" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="label" tick={{ fill: '#8E8E93', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#8E8E93', fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141418',
                    border: '1px solid rgba(212,175,55,0.35)',
                    borderRadius: 10,
                    color: '#fff',
                    fontSize: 12,
                  }}
                  formatter={(v: unknown) => [formatCurrency(Number(v), currency), 'Revenue']}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#D4AF37"
                  strokeWidth={2}
                  fill="url(#goldFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        <Surface className="lg:col-span-5 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#111114] dark:text-white">
                Orders Volume
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Completed paid tickets</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-neutral-500">
              {metrics.chartDays.reduce((s, d) => s + d.orders, 0)} orders
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.chartDays}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="label" tick={{ fill: '#8E8E93', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#8E8E93', fontSize: 11 }} axisLine={false} tickLine={false} width={32} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141418',
                    border: '1px solid rgba(37,99,235,0.4)',
                    borderRadius: 10,
                    color: '#fff',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="orders" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Surface>
      </div>

      {/* Bottom Operational Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Recent Transactions */}
        <Surface className="lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.07] dark:border-white/[0.07] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111114] dark:text-white">
              Recent Transactions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#9F7A13] dark:text-[#D4AF37] hover:underline cursor-pointer"
            >
              View Reports
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="No transactions yet"
              description="Orders created through the POS terminal will appear here in real time."
              action={
                <button type="button" onClick={() => onNavigate('pos')} className={btnPrimaryClass}>
                  Create First Order
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.06] text-xs text-neutral-500 text-left">
                    <th className="py-3 px-5 font-medium">Invoice</th>
                    <th className="py-3 px-3 font-medium">Type</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-3 font-medium">Time</th>
                    <th className="py-3 px-5 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                  {recentOrders.map((o) => (
                    <tr
                      key={o.id}
                      className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3 px-5 font-mono text-xs font-medium">{o.orderNumber}</td>
                      <td className="py-3 px-3 text-xs capitalize text-neutral-600 dark:text-neutral-400">
                        {o.orderType.replace('_', '-')}
                      </td>
                      <td className="py-3 px-3">
                        <StatusText label={o.status} tone={statusTone(o.status)} />
                      </td>
                      <td className="py-3 px-3 text-xs text-neutral-500 whitespace-nowrap">
                        {formatDateTime(o.createdAt, tz)}
                      </td>
                      <td className="py-3 px-5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(o.grandTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>

        {/* Right Side: Best Sellers + Low Stock */}
        <div className="lg:col-span-5 space-y-4">
          <Surface className="p-5">
            <h2 className="text-sm font-semibold text-[#111114] dark:text-white mb-4">
              Best-Selling Products
            </h2>
            {metrics.bestSellers.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4">
                No completed sales yet to rank products.
              </p>
            ) : (
              <div className="space-y-3">
                {metrics.bestSellers.map((item, i) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <span className="font-mono text-xs text-[#D4AF37] w-5 shrink-0">
                        0{i + 1}
                      </span>
                      <span className="truncate font-medium">{item.name}</span>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <span className="text-xs text-neutral-500 mr-2">{item.qty} sold</span>
                      <span className="text-xs font-semibold">
                        {formatCurrency(item.revenue, currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Surface>

          <Surface className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className={`h-4 w-4 ${lowStock.length > 0 ? 'text-[#E63946]' : 'text-emerald-500'}`} />
                <h2 className="text-sm font-semibold text-[#111114] dark:text-white">
                  Low-Stock Alerts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs text-[#9F7A13] dark:text-[#D4AF37] hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            {lowStock.length === 0 ? (
              <p className="text-xs text-neutral-500 py-2">
                All tracked ingredients are above minimum threshold.
              </p>
            ) : (
              <div className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                {lowStock.slice(0, 5).map((ing) => (
                  <div key={ing.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium truncate">{ing.name}</span>
                    <span className="text-xs font-mono tabular-nums text-[#E63946] whitespace-nowrap">
                      {formatNumber(ing.currentStock)} / {formatNumber(ing.minStock)} {ing.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>
      </div>

      {/* Open / Close Shift Modal */}
      <Modal
        open={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        title={activeShift ? 'Close Cash Drawer Shift' : 'Open Cash Drawer Shift'}
        subtitle={
          activeShift
            ? `Expected cash: ${formatCurrency(activeShift.expectedCash, currency)} · ${activeShift.totalOrders} orders`
            : 'Record the starting cash float in the register.'
        }
      >
        <form onSubmit={(e) => void handleShiftSubmit(e)} className="space-y-4">
          <Field
            label={activeShift ? `Counted Closing Cash (${currency})` : `Opening Float (${currency})`}
            required
          >
            <input
              type="number"
              min="0"
              step="any"
              required
              value={shiftAmount}
              onChange={(e) => setShiftAmount(e.target.value)}
              className={`${inputClass} font-mono tabular-nums`}
              placeholder="0"
            />
          </Field>
          <Field label="Notes">
            <textarea
              rows={2}
              value={shiftNotes}
              onChange={(e) => setShiftNotes(e.target.value)}
              className={inputClass}
              placeholder="Optional drawer note…"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShiftModalOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass}>
              {activeShift ? 'Confirm & Close Shift' : 'Open Shift'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
