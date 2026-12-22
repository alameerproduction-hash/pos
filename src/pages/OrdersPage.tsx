import React, { useMemo, useState } from 'react';
import {
  Bike,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Flame,
  Globe,
  MapPin,
  Phone,
  Printer,
  RotateCcw,
  Search,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../lib/format';
import { ORDER_STATUS_META, Order, OrderStatus } from '../types';
import { ReceiptModal } from '../components/pos/ReceiptModal';
import {
  btnDangerClass,
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  inputClass,
  PageHeader,
  StatusText,
  Surface,
} from '../components/ui/Primitives';

const FILTER_TABS: { id: 'all' | 'online' | OrderStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'online', label: 'Online' },
  { id: 'new', label: 'New' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'out_for_delivery', label: 'Out for Delivery' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

function nextActionForOrder(order: Order): { status: OrderStatus; label: string } | null {
  switch (order.status) {
    case 'new':
      return { status: 'confirmed', label: 'Confirm' };
    case 'confirmed':
      return { status: 'preparing', label: 'Start Preparing' };
    case 'preparing':
      return { status: 'ready', label: 'Mark Ready' };
    case 'ready':
      return order.orderType === 'delivery'
        ? { status: 'out_for_delivery', label: 'Dispatch' }
        : { status: 'completed', label: 'Complete' };
    case 'out_for_delivery':
      return { status: 'delivered', label: 'Mark Delivered' };
    case 'delivered':
      return { status: 'completed', label: 'Complete' };
    default:
      return null;
  }
}

export function OrdersPage() {
  const { profile } = useAuth();
  const { orders, settings, updateOrderStatus, completeOrderPayment, refundOrder } = useData();
  const { notify, confirm } = useToast();

  const [tab, setTab] = useState<'all' | 'online' | OrderStatus>('all');
  const [search, setSearch] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  const currency = settings.currency || 'PKR';
  const tz = settings.timezone || 'Asia/Karachi';
  const isManagerOrOwner = profile?.role === 'owner' || profile?.role === 'manager';

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: orders.length, online: 0 };
    for (const o of orders) {
      if (o.orderSource === 'online') map.online += 1;
      map[o.status] = (map[o.status] || 0) + 1;
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab === 'online' && o.orderSource !== 'online') return false;
      if (tab !== 'all' && tab !== 'online' && o.status !== tab) return false;
      if (q) {
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.invoiceNumber.toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q) ||
          (o.customerPhone || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, tab, search]);

  const handleAdvance = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await updateOrderStatus(order.id, nextStatus);
      notify(`${order.orderNumber} updated to ${ORDER_STATUS_META[nextStatus].label}`, 'success');
    } catch (err) {
      notify('Could not update order', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleMarkPaid = async (order: Order) => {
    const ok = await confirm({
      title: `Settle ${order.orderNumber}?`,
      message: `Mark ${formatCurrency(order.grandTotal, currency)} as paid and complete this order.`,
      confirmLabel: 'Confirm Paid',
    });
    if (!ok) return;
    await completeOrderPayment(order.id, {
      payments: [{ method: 'cash', amount: order.grandTotal }],
      cashReceived: order.grandTotal,
      changeDue: 0,
    });
    notify(`${order.orderNumber} marked paid`, 'success');
  };

  const handleCancel = async (order: Order) => {
    const ok = await confirm({
      title: `Cancel ${order.orderNumber}?`,
      message: 'This cancels the order and updates the customer tracker.',
      confirmLabel: 'Cancel Order',
      danger: true,
    });
    if (!ok) return;
    await updateOrderStatus(order.id, 'cancelled', `Cancelled by ${profile?.fullName}`);
    notify(`${order.orderNumber} cancelled`, 'info');
  };

  const handleRefund = async (order: Order) => {
    const ok = await confirm({
      title: `Refund ${order.orderNumber}?`,
      message: `This marks ${formatCurrency(order.grandTotal, currency)} as refunded and cancels the order.`,
      confirmLabel: 'Issue Refund',
      danger: true,
    });
    if (!ok) return;
    await refundOrder(order.id, `Refunded by ${profile?.fullName}`);
    notify(`${order.orderNumber} refunded`, 'info');
  };

  return (
    <div className="space-y-6 max-w-[1480px] mx-auto">
      <PageHeader
        title="Orders Management"
        subtitle="Track, confirm, dispatch, settle, and refund all restaurant orders"
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, name, phone…"
              className={`${inputClass} pl-9 py-2`}
            />
          </div>
        }
      />

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTER_TABS.map((t) => {
          const active = tab === t.id;
          const cnt = counts[t.id] || 0;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'gold-btn'
                  : 'bg-white dark:bg-[#141418] border border-black/[0.08] dark:border-white/[0.08] text-neutral-600 dark:text-neutral-300 hover:border-[#D4AF37]/40'
              }`}
            >
              <span>{t.label}</span>
              {cnt > 0 && <span className="font-mono opacity-80">{cnt}</span>}
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      {filtered.length === 0 ? (
        <Surface>
          <EmptyState
            icon={ClipboardList}
            title="No matching orders"
            description="Online customer orders and POS tickets will appear here in real time."
          />
        </Surface>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((order) => {
            const nextAct = nextActionForOrder(order);
            const meta = ORDER_STATUS_META[order.status] || { label: order.status, tone: 'neutral' as const };
            const isOnline = order.orderSource === 'online';
            const totalSaved = (order.itemDiscountTotal || 0) + (order.orderDiscount || 0);
            return (
              <Surface key={order.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-black/[0.06] dark:border-white/[0.06]">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-base font-bold text-[#111114] dark:text-white">
                          {order.orderNumber}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                          {isOnline ? (
                            <>
                              <Globe className="h-3.5 w-3.5 text-[#2563EB] dark:text-blue-400" />
                              Online
                            </>
                          ) : (
                            <>
                              <Store className="h-3.5 w-3.5 text-[#D4AF37]" />
                              POS
                            </>
                          )}
                        </span>
                        <span className="text-[11px] text-neutral-500 capitalize">
                          · {order.tableName || order.orderType.replace('_', '-')}
                        </span>
                        {order.isPriority && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#E63946] bg-[#E63946]/12 px-2 py-0.5 rounded-lg">
                            <Flame className="h-3 w-3" />
                            Priority
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {formatDateTime(order.createdAt, tz)} · {order.invoiceNumber}
                      </p>
                    </div>
                    <div className="text-right">
                      <StatusText
                        label={meta.label}
                        tone={meta.tone === 'gold' ? 'amber' : meta.tone}
                      />
                      <p className="text-[11px] uppercase tracking-wider font-mono mt-1 text-neutral-500">
                        {order.paymentStatus}
                      </p>
                    </div>
                  </div>

                  {/* Customer / Delivery Info */}
                  {(order.customerName || order.customerPhone || order.deliveryAddress) && (
                    <div className="rounded-xl bg-black/[0.025] dark:bg-white/[0.03] p-3 text-xs space-y-1">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        {order.customerName && (
                          <span className="font-semibold text-[#111114] dark:text-white">
                            {order.customerName}
                          </span>
                        )}
                        {order.customerPhone && (
                          <span className="inline-flex items-center gap-1 font-mono text-neutral-500">
                            <Phone className="h-3 w-3" />
                            {order.customerPhone}
                          </span>
                        )}
                      </div>
                      {order.deliveryAddress && (
                        <p className="flex items-start gap-1.5 text-neutral-600 dark:text-neutral-300">
                          <MapPin className="h-3.5 w-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                          <span>{order.deliveryAddress}</span>
                        </p>
                      )}
                      {order.riderName && (
                        <p className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <Bike className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Rider: {order.riderName}
                            {order.riderPhone ? ` · ${order.riderPhone}` : ''}
                          </span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Items Summary */}
                  <div className="space-y-1 text-xs">
                    {order.items.slice(0, 5).map((item) => (
                      <div key={item.lineId} className="flex justify-between gap-2">
                        <span className="text-neutral-700 dark:text-neutral-200 truncate">
                          <span className="font-mono font-semibold mr-1.5">{item.quantity}×</span>
                          {item.name}
                          {item.variantName ? ` (${item.variantName})` : ''}
                        </span>
                        <span className="font-mono tabular-nums text-neutral-500 shrink-0">
                          {formatCurrency(item.lineTotal, currency)}
                        </span>
                      </div>
                    ))}
                    {order.items.length > 5 && (
                      <p className="text-[11px] text-neutral-400">
                        + {order.items.length - 5} more items
                      </p>
                    )}
                  </div>

                  {/* Financial Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.06] text-xs font-mono tabular-nums">
                    <div className="text-neutral-500 space-x-3">
                      <span>Sub: {formatCurrency(order.subtotal, currency)}</span>
                      {totalSaved > 0 && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          Disc: −{formatCurrency(totalSaved, currency)}
                        </span>
                      )}
                      {(order.deliveryChargeAmount ?? 0) > 0 && (
                        <span>Del: {formatCurrency(order.deliveryChargeAmount ?? 0, currency)}</span>
                      )}
                    </div>
                    <span className="text-sm font-bold text-[#9F7A13] dark:text-[#E8C96A]">
                      {formatCurrency(order.grandTotal, currency)}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className={btnSecondaryClass}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Receipt
                    </button>

                    {order.paymentStatus === 'unpaid' &&
                      order.status !== 'cancelled' &&
                      (profile?.role !== 'kitchen') && (
                        <button
                          type="button"
                          onClick={() => void handleMarkPaid(order)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-3 py-2 text-xs font-semibold cursor-pointer transition-colors"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Mark Paid
                        </button>
                      )}

                    {isManagerOrOwner &&
                      order.paymentStatus === 'paid' &&
                      order.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => void handleRefund(order)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 dark:border-white/15 hover:border-[#E63946]/50 text-[#E63946] px-3 py-2 text-xs font-semibold cursor-pointer transition-colors"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Refund
                        </button>
                      )}

                    {isManagerOrOwner &&
                      order.status !== 'completed' &&
                      order.status !== 'cancelled' &&
                      order.paymentStatus !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => void handleCancel(order)}
                          className={btnDangerClass}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                  </div>

                  {nextAct && (
                    <button
                      type="button"
                      onClick={() => void handleAdvance(order, nextAct.status)}
                      className={btnPrimaryClass}
                    >
                      {nextAct.status === 'out_for_delivery' ? (
                        <Truck className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {nextAct.label}
                    </button>
                  )}
                </div>
              </Surface>
            );
          })}
        </div>
      )}

      <ReceiptModal
        order={receiptOrder}
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
