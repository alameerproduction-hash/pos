import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useData } from '../context/DataContext';
import { exportToCsv, formatCurrency, formatDateKey, formatNumber } from '../lib/format';
import { btnPrimaryClass, btnSecondaryClass, inputClass, PageHeader, Surface } from '../components/ui/Primitives';

export function ReportsPage() {
  const { orders, expenses, ingredients, settings } = useData();
  const currency = settings.currency || 'PKR';
  const tz = settings.timezone || 'Asia/Karachi';

  const today = formatDateKey(new Date(), tz);
  const thirtyAgo = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return formatDateKey(d, tz);
  })();

  const [startDate, setStartDate] = useState(thirtyAgo);
  const [endDate, setEndDate] = useState(today);

  const report = useMemo(() => {
    const inRangeOrders = orders.filter((o) => {
      const k = formatDateKey(o.createdAt, tz);
      return k >= startDate && k <= endDate;
    });
    const paid = inRangeOrders.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled');
    const refundedOrCancelled = inRangeOrders.filter((o) => o.status === 'cancelled' || o.paymentStatus === 'refunded');

    const grossSales = paid.reduce((s, o) => s + (Number(o.subtotal) || 0), 0);
    const totalDiscounts = paid.reduce(
      (s, o) => s + (Number(o.itemDiscountTotal) || 0) + (Number(o.orderDiscount) || 0),
      0
    );
    const totalTax = paid.reduce((s, o) => s + (Number(o.taxAmount) || 0), 0);
    const refundTotal = refundedOrCancelled.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const netSales = Math.max(0, grossSales - totalDiscounts);
    const cogs = paid.reduce((s, o) => s + (Number(o.costTotal) || 0), 0);
    const grossProfit = netSales - cogs;

    const rangeExpenses = expenses.filter(
      (e) => e.expenseDate >= startDate && e.expenseDate <= endDate
    );
    const totalExpenses = rangeExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const netProfit = grossProfit - totalExpenses;

    const inventoryValuation = ingredients.reduce(
      (s, i) => s + Math.max(0, Number(i.currentStock) || 0) * (Number(i.unitCost) || 0),
      0
    );

    // Category sales breakdown
    const catMap = new Map<string, number>();
    const prodMap = new Map<string, { name: string; qty: number; revenue: number }>();
    const payMap = new Map<string, number>();
    const staffMap = new Map<string, { name: string; orders: number; sales: number }>();

    for (const o of paid) {
      for (const item of o.items) {
        catMap.set(item.categoryName, (catMap.get(item.categoryName) || 0) + item.lineTotal);
        const p = prodMap.get(item.productId) || { name: item.name, qty: 0, revenue: 0 };
        p.qty += item.quantity;
        p.revenue += item.lineTotal;
        prodMap.set(item.productId, p);
      }
      for (const pay of o.payments || []) {
        payMap.set(pay.method, (payMap.get(pay.method) || 0) + pay.amount);
      }
      const st = staffMap.get(o.cashierId) || { name: o.cashierName, orders: 0, sales: 0 };
      st.orders += 1;
      st.sales += o.grandTotal;
      staffMap.set(o.cashierId, st);
    }

    return {
      orderCount: paid.length,
      grossSales,
      totalDiscounts,
      totalTax,
      refundTotal,
      netSales,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      inventoryValuation,
      categories: Array.from(catMap.entries()).map(([name, revenue]) => ({ name, revenue })).sort((a, b) => b.revenue - a.revenue),
      products: Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue),
      payments: Array.from(payMap.entries()).map(([method, amount]) => ({ method, amount })),
      staff: Array.from(staffMap.values()).sort((a, b) => b.sales - a.sales),
      paid,
    };
  }, [orders, expenses, ingredients, startDate, endDate, tz]);

  const handleExportCsv = () => {
    exportToCsv(
      `mudassar-kitchen-sales-${startDate}-to-${endDate}.csv`,
      ['Invoice', 'Date', 'Type', 'Cashier', 'Subtotal', 'Discounts', 'Tax', 'Grand Total', 'COGS'],
      report.paid.map((o) => [
        o.invoiceNumber,
        formatDateKey(o.createdAt, tz),
        o.orderType,
        o.cashierName,
        o.subtotal,
        (o.itemDiscountTotal ?? 0) + (o.orderDiscount ?? 0),
        o.taxAmount ?? 0,
        o.grandTotal,
        o.costTotal ?? 0,
      ])
    );
  };

  return (
    <div id="printable-report" className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Reports & Profit / Loss"
        subtitle={`Financial analysis from ${startDate} to ${endDate}`}
        actions={
          <>
            <button type="button" onClick={handleExportCsv} className={btnSecondaryClass}>
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button type="button" onClick={() => window.print()} className={btnPrimaryClass}>
              <Printer className="h-4 w-4" />
              Print / PDF
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-500">From</span>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={`${inputClass} py-1.5 w-40 font-mono text-xs`} />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-500">To</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={`${inputClass} py-1.5 w-40 font-mono text-xs`} />
        </div>
      </div>

      {/* P&L Waterfall KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Gross Sales', value: report.grossSales, sub: `${report.orderCount} paid orders` },
          { label: 'Net Sales', value: report.netSales, sub: `Discounts: ${formatCurrency(report.totalDiscounts, currency)}` },
          { label: 'Gross Profit', value: report.grossProfit, sub: `COGS: ${formatCurrency(report.cogs, currency)}` },
          { label: 'Net Profit', value: report.netProfit, sub: `Expenses: ${formatCurrency(report.totalExpenses, currency)}` },
        ].map((item) => (
          <Surface key={item.label} className="p-5">
            <p className="text-xs text-neutral-500">{item.label}</p>
            <p className={`mt-2 text-2xl font-mono font-semibold tabular-nums ${item.label === 'Net Profit' ? (item.value >= 0 ? 'text-emerald-500' : 'text-[#E63946]') : ''}`}>
              {formatCurrency(item.value, currency)}
            </p>
            <p className="mt-1 text-xs text-neutral-500">{item.sub}</p>
          </Surface>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Surface className="lg:col-span-7 p-5">
          <h2 className="text-sm font-semibold mb-4">Category Sales</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.categories}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="name" tick={{ fill: '#8E8E93', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#8E8E93', fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#141418', border: '1px solid rgba(212,175,55,0.35)', borderRadius: 10, color: '#fff', fontSize: 12 }}
                  formatter={(v: unknown) => [formatCurrency(Number(v), currency), 'Revenue']}
                />
                <Bar dataKey="revenue" fill="#D4AF37" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        <Surface className="lg:col-span-5 p-5 space-y-4">
          <h2 className="text-sm font-semibold">Summary Breakdown</h2>
          <div className="space-y-2.5 text-sm font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="font-sans text-neutral-500">Tax Collected</span>
              <span>{formatCurrency(report.totalTax, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-neutral-500">Refunds / Cancelled</span>
              <span className="text-[#E63946]">{formatCurrency(report.refundTotal, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-neutral-500">Current Inventory Value</span>
              <span>{formatCurrency(report.inventoryValuation, currency)}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-black/[0.07] dark:border-white/[0.07]">
            <h3 className="text-xs font-semibold text-neutral-500 mb-2">Payment Methods</h3>
            {report.payments.length === 0 ? (
              <p className="text-xs text-neutral-500">No payments in range.</p>
            ) : (
              <div className="space-y-1.5 text-xs font-mono tabular-nums">
                {report.payments.map((p) => (
                  <div key={p.method} className="flex justify-between">
                    <span className="uppercase font-sans text-neutral-500">{p.method.replace('_', ' ')}</span>
                    <span className="font-semibold">{formatCurrency(p.amount, currency)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Surface>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Surface className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-black/[0.07] dark:border-white/[0.07]">
            <h2 className="text-sm font-semibold">Product Sales</h2>
          </div>
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.05] max-h-72 overflow-y-auto">
            {report.products.length === 0 ? (
              <p className="p-5 text-xs text-neutral-500">No product sales recorded in this range.</p>
            ) : (
              report.products.map((p) => (
                <div key={p.name} className="px-5 py-3 flex justify-between text-sm">
                  <span className="font-medium truncate">{p.name}</span>
                  <span className="font-mono text-xs tabular-nums shrink-0">
                    {formatNumber(p.qty)} sold · {formatCurrency(p.revenue, currency)}
                  </span>
                </div>
              ))
            )}
          </div>
        </Surface>

        <Surface className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-black/[0.07] dark:border-white/[0.07]">
            <h2 className="text-sm font-semibold">Cashier / Staff Activity</h2>
          </div>
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.05] max-h-72 overflow-y-auto">
            {report.staff.length === 0 ? (
              <p className="p-5 text-xs text-neutral-500">No staff sales recorded in this range.</p>
            ) : (
              report.staff.map((st) => (
                <div key={st.name} className="px-5 py-3 flex justify-between text-sm">
                  <span className="font-medium">{st.name}</span>
                  <span className="font-mono text-xs tabular-nums">
                    {st.orders} orders · {formatCurrency(st.sales, currency)}
                  </span>
                </div>
              ))
            )}
          </div>
        </Surface>
      </div>
    </div>
  );
}
