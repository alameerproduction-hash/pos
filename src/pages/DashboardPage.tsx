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
  CreditCard,
  DollarSign,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FULL_CATALOG_COUNT, initializeStarterCatalog } from '../lib/seed';
import { formatCurrency, formatDateKey, formatDateTime, formatNumber } from '../lib/format';
import { PageRoute } from '../types';
import {
  AnimatedCounter,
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
  const {
    settings,
    orders,
    expenses,
    ingredients,
    products,
    customers,
    activeShift,
    openShift,
    closeShift,
  } = useData();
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

    const dailyRevenue = todayPaid.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const totalSales = validPaid.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const totalCost = validPaid.reduce((s, o) => s + (Number(o.costTotal) || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const netProfit = totalSales - totalCost - totalExpenses;

    const pendingCount = orders.filter((o) =>
      ['new', 'confirmed', 'preparing', 'ready', 'held', 'out_for_delivery'].includes(o.status)
    ).length;
    const completedCount = orders.filter((o) => o.status === 'completed' || o.status === 'delivered').length;
    const cancelledCount = orders.filter((o) => o.status === 'cancelled').length;

    // Weekly (last 7 days) & Monthly revenue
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
    const weeklyRevenue = days.reduce((s, d) => s + d.sales, 0);

    const monthPrefix = todayKey.slice(0, 7);
    const monthlyRevenue = validPaid
      .filter((o) => formatDateKey(o.createdAt, tz).startsWith(monthPrefix))
      .reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);

    // Department-wise sales (Dine-in vs Takeaway vs Delivery)
    const deptMap = {
      dine_in: { label: 'Dine-in', amount: 0, count: 0, color: 'bg-[#D4AF37]' },
      takeaway: { label: 'Takeaway', amount: 0, count: 0, color: 'bg-[#2563EB]' },
      delivery: { label: 'Delivery', amount: 0, count: 0, color: 'bg-emerald-500' },
    };
    for (const o of validPaid) {
      const slot = deptMap[o.orderType] || deptMap.takeaway;
      slot.amount += Number(o.grandTotal) || 0;
      slot.count += 1;
    }

    // Payment method breakdown
    const payMap = {
      cash: { label: 'Cash', amount: 0, color: 'bg-emerald-500' },
      card: { label: 'Card', amount: 0, color: 'bg-[#2563EB]' },
      bank_transfer: { label: 'Bank Transfer', amount: 0, color: 'bg-[#D4AF37]' },
    };
    for (const o of validPaid) {
      if (o.payments && o.payments.length > 0) {
        for (const p of o.payments) {
          if (p.method in payMap) payMap[p.method].amount += Number(p.amount) || 0;
        }
      } else {
        payMap.cash.amount += Number(o.grandTotal) || 0;
      }
    }
    const payTotal = payMap.cash.amount + payMap.card.amount + payMap.bank_transfer.amount;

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

    const repeatCustomers = customers.filter((c) => (Number(c.totalOrders) || 0) > 1).length;
    const totalCustomerSpent = customers.reduce((s, c) => s + (Number(c.totalSpent) || 0), 0);

    return {
      totalSales,
      dailyRevenue,
      weeklyRevenue,
      monthlyRevenue,
      netProfit,
      totalOrders: orders.length,
      todayOrderCount: todayOrders.length,
      pendingCount,
      completedCount,
      cancelledCount,
      departments: Object.values(deptMap),
      payments: Object.values(payMap),
      payTotal,
      bestSellers,
      chartDays: days,
      repeatCustomers,
      totalCustomerSpent,
    };
  }, [orders, expenses, customers, todayKey, tz]);

  const lowStock = useMemo(
    () => ingredients.filter((i) => Number(i.currentStock) <= Number(i.minStock)),
    [ingredients]
  );

  const recentOrders = useMemo(() => orders.slice(0, 7), [orders]);

  const handleLoadCatalog = async () => {
    setSeeding(true);
    try {
      const res = await initializeStarterCatalog();
      notify(
        '14-category catalog loaded',
        'success',
        `${res.categoriesCount} categories & ${res.productsCount} sample dishes ready to customize.`
      );
    } catch (err) {
      notify('Failed to load catalog', 'error', err instanceof Error ? err.message : undefined);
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
      label: 'Total Sales',
      val: metrics.totalSales,
      fmt: (n: number) => formatCurrency(Math.round(n), currency),
      meta: `${formatNumber(metrics.completedCount)} completed orders`,
      icon: DollarSign,
      accent: 'text-[#D4AF37]',
    },
    {
      label: 'Daily Revenue',
      val: metrics.dailyRevenue,
      fmt: (n: number) => formatCurrency(Math.round(n), currency),
      meta: `${formatNumber(metrics.todayOrderCount)} orders today`,
      icon: TrendingUp,
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Weekly Revenue',
      val: metrics.weeklyRevenue,
      fmt: (n: number) => formatCurrency(Math.round(n), currency),
      meta: 'Last 7 days paid tickets',
      icon: Wallet,
      accent: 'text-[#2563EB] dark:text-blue-400',
    },
    {
      label: 'Monthly Revenue',
      val: metrics.monthlyRevenue,
      fmt: (n: number) => formatCurrency(Math.round(n), currency),
      meta: `Net profit ${formatCurrency(metrics.netProfit, currency)}`,
      icon: ShoppingBag,
      accent: metrics.netProfit >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[#E63946]',
    },
  ];

  const statusTone = (status: string): 'blue' | 'amber' | 'green' | 'red' | 'neutral' => {
    if (status === 'new' || status === 'out_for_delivery') return 'blue';
    if (status === 'preparing' || status === 'confirmed') return 'amber';
    if (status === 'ready' || status === 'completed' || status === 'delivered') return 'green';
    if (status === 'cancelled') return 'red';
    return 'neutral';
  };

  return (
    <div className="space-y-5 max-w-[1520px] mx-auto">
      <PageHeader
        title="Executive Command"
        subtitle={`Live restaurant analytics · ${settings.timezone}`}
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
              Open POS
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        }
      />

      {/* Explicit empty-catalog setup prompt for Owner (zero fake orders/sales) */}
      {profile?.role === 'owner' && products.length === 0 && (
        <Surface className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 glow-border-gold">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-[#0E0F14] dark:text-white">
                Initialize your 14-Category Restaurant Catalog
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Loads {FULL_CATALOG_COUNT} dishes across Burgers, Pizza, BBQ, Karahi, Biryani, Fast Food, Drinks &amp; Desserts plus 8 dining tables. Sample PKR prices are editable starting points — no fake orders or sales are added.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleLoadCatalog()}
            className={btnPrimaryClass}
          >
            {seeding ? 'Loading Catalog…' : 'Load 14-Category Catalog'}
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
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: idx * 0.045 }}
            >
              <Surface interactive className="p-5 h-full flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    {kpi.label}
                  </span>
                  <div className={`w-8 h-8 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center ${kpi.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-extrabold tracking-tight text-[#0E0F14] dark:text-white">
                    <AnimatedCounter value={kpi.val} formatter={kpi.fmt} />
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                    {kpi.meta}
                  </p>
                </div>
              </Surface>
            </motion.div>
          );
        })}
      </div>

      {/* Order Lifecycle & Customer Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Surface className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-neutral-500">Total Orders</p>
            <p className="text-xl font-extrabold mt-0.5">
              <AnimatedCounter value={metrics.totalOrders} formatter={(n) => formatNumber(Math.round(n))} />
            </p>
          </div>
          <ShoppingBag className="h-4 w-4 text-[#D4AF37] shrink-0" />
        </Surface>
        <Surface className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-neutral-500">Pending / Active</p>
            <p className="text-xl font-extrabold mt-0.5 text-[#2563EB] dark:text-blue-400">
              <AnimatedCounter value={metrics.pendingCount} formatter={(n) => formatNumber(Math.round(n))} />
            </p>
          </div>
          <Clock className="h-4 w-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
        </Surface>
        <Surface className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-neutral-500">Completed / Cancelled</p>
            <p className="text-xl font-extrabold mt-0.5 num-font">
              <span className="text-emerald-600 dark:text-emerald-400">{metrics.completedCount}</span>
              <span className="text-neutral-400 text-sm mx-1">/</span>
              <span className="text-[#E63946]">{metrics.cancelledCount}</span>
            </p>
          </div>
          <UtensilsCrossed className="h-4 w-4 text-emerald-500 shrink-0" />
        </Surface>
        <Surface className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-neutral-500">Customers · Repeat</p>
            <p className="text-xl font-extrabold mt-0.5 num-font">
              {customers.length}
              <span className="text-xs font-semibold text-neutral-500 ml-1.5">
                ({metrics.repeatCustomers} repeat)
              </span>
            </p>
          </div>
          <Users className="h-4 w-4 text-amber-500 shrink-0" />
        </Surface>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Surface className="lg:col-span-7 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-[#0E0F14] dark:text-white">
                Revenue Trend (7 Days)
              </h2>
              <p className="text-[11px] text-neutral-500">Paid &amp; completed tickets</p>
            </div>
            <span className="text-xs num-font font-bold text-[#9F7A13] dark:text-[#F0D67D]">
              {formatCurrency(metrics.weeklyRevenue, currency)}
            </span>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.chartDays}>
                <defs>
                  <linearGradient id="mkGoldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#D4AF37" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="label" tick={{ fill: '#8E8E93', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#8E8E93', fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12131A',
                    border: '1px solid rgba(212,175,55,0.4)',
                    borderRadius: 12,
                    color: '#fff',
                    fontSize: 12,
                  }}
                  formatter={(v: unknown) => [formatCurrency(Number(v), currency), 'Revenue']}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#D4AF37"
                  strokeWidth={2.5}
                  fill="url(#mkGoldFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        <Surface className="lg:col-span-5 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-[#0E0F14] dark:text-white">
                Orders Volume
              </h2>
              <p className="text-[11px] text-neutral-500">Completed paid tickets</p>
            </div>
            <span className="text-xs num-font font-bold text-neutral-500">
              {metrics.chartDays.reduce((s, d) => s + d.orders, 0)} orders
            </span>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.chartDays}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="label" tick={{ fill: '#8E8E93', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#8E8E93', fontSize: 11 }} axisLine={false} tickLine={false} width={32} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12131A',
                    border: '1px solid rgba(37,99,235,0.45)',
                    borderRadius: 12,
                    color: '#fff',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="orders" fill="#2563EB" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Surface>
      </div>

      {/* Department-Wise Sales & Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Surface className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#D4AF37]" />
              <h2 className="font-display text-sm font-bold text-[#0E0F14] dark:text-white">
                Department-Wise Sales
              </h2>
            </div>
            <span className="text-[11px] text-neutral-500">Dine-in · Takeaway · Delivery</span>
          </div>
          <div className="space-y-3.5">
            {metrics.departments.map((dept) => {
              const pct = metrics.totalSales > 0 ? (dept.amount / metrics.totalSales) * 100 : 0;
              return (
                <div key={dept.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0E0F14] dark:text-neutral-100">
                      {dept.label}{' '}
                      <span className="text-neutral-500 font-normal num-font">
                        ({dept.count} orders)
                      </span>
                    </span>
                    <span className="num-font font-bold">
                      {formatCurrency(dept.amount, currency)}{' '}
                      <span className="text-neutral-500 font-normal">({pct.toFixed(0)}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${dept.color} transition-all duration-500`}
                      style={{ width: `${Math.max(pct, dept.amount > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Surface>

        <Surface className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#2563EB] dark:text-blue-400" />
              <h2 className="font-display text-sm font-bold text-[#0E0F14] dark:text-white">
                Payment Breakdown
              </h2>
            </div>
            <span className="text-[11px] text-neutral-500">Cash · Card · Bank</span>
          </div>
          <div className="space-y-3.5">
            {metrics.payments.map((pay) => {
              const pct = metrics.payTotal > 0 ? (pay.amount / metrics.payTotal) * 100 : 0;
              return (
                <div key={pay.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0E0F14] dark:text-neutral-100">
                      {pay.label}
                    </span>
                    <span className="num-font font-bold">
                      {formatCurrency(pay.amount, currency)}{' '}
                      <span className="text-neutral-500 font-normal">({pct.toFixed(0)}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pay.color} transition-all duration-500`}
                      style={{ width: `${Math.max(pct, pay.amount > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Surface>
      </div>

      {/* Bottom Operational Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Surface className="lg:col-span-7 overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.07] dark:border-white/[0.08] flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#0E0F14] dark:text-white">
              Recent Transactions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-bold text-[#9F7A13] dark:text-[#F0D67D] hover:underline cursor-pointer"
            >
              All Orders
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="No transactions yet"
              description="Orders billed at the Front Desk POS will stream here live."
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
                  <tr className="border-b border-black/[0.06] dark:border-white/[0.07] text-[11px] uppercase tracking-wider text-neutral-500 text-left">
                    <th className="py-3 px-5 font-semibold">Order</th>
                    <th className="py-3 px-3 font-semibold">Type</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-3 font-semibold">Time</th>
                    <th className="py-3 px-5 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                  {recentOrders.map((o) => (
                    <tr
                      key={o.id}
                      className="hover:bg-black/[0.025] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3 px-5 num-font text-xs font-bold">{o.orderNumber}</td>
                      <td className="py-3 px-3 text-xs capitalize text-neutral-600 dark:text-neutral-300">
                        {o.orderType.replace('_', '-')}
                      </td>
                      <td className="py-3 px-3">
                        <StatusText label={o.status} tone={statusTone(o.status)} />
                      </td>
                      <td className="py-3 px-3 text-[11px] text-neutral-500 whitespace-nowrap">
                        {formatDateTime(o.createdAt, tz)}
                      </td>
                      <td className="py-3 px-5 text-right num-font text-xs font-bold whitespace-nowrap">
                        {formatCurrency(o.grandTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>

        <div className="lg:col-span-5 space-y-4">
          <Surface className="p-5">
            <h2 className="font-display text-sm font-bold text-[#0E0F14] dark:text-white mb-4">
              Best-Selling Products
            </h2>
            {metrics.bestSellers.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4">
                No completed sales yet to rank top dishes.
              </p>
            ) : (
              <div className="space-y-3">
                {metrics.bestSellers.map((item, i) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <span className="num-font text-xs font-bold text-[#D4AF37] w-5 shrink-0">
                        0{i + 1}
                      </span>
                      <span className="truncate font-semibold">{item.name}</span>
                    </div>
                    <div className="text-right shrink-0 num-font">
                      <span className="text-[11px] text-neutral-500 mr-2">{item.qty} sold</span>
                      <span className="text-xs font-bold">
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
                <h2 className="font-display text-sm font-bold text-[#0E0F14] dark:text-white">
                  Low-Stock Alerts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-bold text-[#9F7A13] dark:text-[#F0D67D] hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            {lowStock.length === 0 ? (
              <p className="text-xs text-neutral-500 py-2">
                All tracked ingredients are above minimum threshold.
              </p>
            ) : (
              <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {lowStock.slice(0, 5).map((ing) => (
                  <div key={ing.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold truncate">{ing.name}</span>
                    <span className="text-xs num-font font-bold text-[#E63946] whitespace-nowrap">
                      {formatNumber(ing.currentStock)} / {formatNumber(ing.minStock)} {ing.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>
      </div>

      {/* Shift Modal */}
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
              className={`${inputClass} num-font`}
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
