import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bike,
  CheckCircle2,
  CreditCard,
  Flame,
  MapPin,
  PackageCheck,
  Phone,
  Printer,
  Search,
  Truck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateKey, formatDateTime, formatNumber } from '../lib/format';
import { ORDER_STATUS_META, Order, OrderStatus } from '../types';
import { ReceiptModal } from '../components/pos/ReceiptModal';
import {
  AnimatedCounter,
  btnDangerClass,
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

type DeliveryTab = 'active' | 'out_for_delivery' | 'delivered' | 'history';

function nextDeliveryAction(order: Order): { status: OrderStatus; label: string } | null {
  switch (order.status) {
    case 'new':
      return { status: 'confirmed', label: 'Confirm' };
    case 'confirmed':
      return { status: 'preparing', label: 'Start Prep' };
    case 'preparing':
      return { status: 'ready', label: 'Mark Ready' };
    case 'ready':
      return { status: 'out_for_delivery', label: 'Dispatch' };
    case 'out_for_delivery':
      return { status: 'delivered', label: 'Mark Delivered' };
    case 'delivered':
      return { status: 'completed', label: 'Complete' };
    default:
      return null;
  }
}

export function DeliveryPage() {
  const { profile } = useAuth();
  const { orders, settings, updateOrderStatus, updateOrderMeta, completeOrderPayment } = useData();
  const { notify, confirm } = useToast();

  const [tab, setTab] = useState<DeliveryTab>('active');
  const [search, setSearch] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [riderModalOrder, setRiderModalOrder] = useState<Order | null>(null);
  const [riderName, setRiderName] = useState('');
  const [riderPhone, setRiderPhone] = useState('');
  const [savingRider, setSavingRider] = useState(false);

  const currency = settings.currency || 'PKR';
  const tz = settings.timezone || 'Asia/Karachi';
  const todayKey = formatDateKey(new Date(), tz);
  const isManagerOrOwner = profile?.role === 'owner' || profile?.role === 'manager';

  const deliveryOrders = useMemo(
    () => orders.filter((o) => o.orderType === 'delivery'),
    [orders]
  );

  const stats = useMemo(() => {
    const active = deliveryOrders.filter((o) =>
      ['new', 'confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(o.status)
    ).length;
    const out = deliveryOrders.filter((o) => o.status === 'out_for_delivery').length;
    const deliveredToday = deliveryOrders.filter(
      (o) =>
        (o.status === 'delivered' || o.status === 'completed') &&
        formatDateKey(o.createdAt, tz) === todayKey
    ).length;
    const feesCollected = deliveryOrders
      .filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled')
      .reduce((sum, o) => sum + (Number(o.deliveryChargeAmount) || 0), 0);
    return { active, out, deliveredToday, feesCollected };
  }, [deliveryOrders, tz, todayKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deliveryOrders
      .filter((o) => {
        if (tab === 'active') {
          if (!['new', 'confirmed', 'preparing', 'ready', 'out_for_delivery'].includes(o.status)) {
            return false;
          }
        } else if (tab === 'out_for_delivery') {
          if (o.status !== 'out_for_delivery') return false;
        } else if (tab === 'delivered') {
          if (o.status !== 'delivered' && o.status !== 'completed') return false;
        }
        if (q) {
          return (
            o.orderNumber.toLowerCase().includes(q) ||
            o.invoiceNumber.toLowerCase().includes(q) ||
            (o.customerName || '').toLowerCase().includes(q) ||
            (o.customerPhone || '').toLowerCase().includes(q) ||
            (o.deliveryAddress || '').toLowerCase().includes(q) ||
            (o.riderName || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isPriority) !== Boolean(b.isPriority)) {
          return a.isPriority ? -1 : 1;
        }
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      });
  }, [deliveryOrders, tab, search]);

  const openRiderModal = (order: Order) => {
    setRiderModalOrder(order);
    setRiderName(order.riderName || '');
    setRiderPhone(order.riderPhone || '');
  };

  const handleSaveRider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!riderModalOrder) return;
    setSavingRider(true);
    try {
      await updateOrderMeta(riderModalOrder.id, {
        riderName: riderName.trim(),
        riderPhone: riderPhone.trim(),
      });
      notify(`Rider updated for ${riderModalOrder.orderNumber}`, 'success');
      setRiderModalOrder(null);
    } catch (err) {
      notify('Could not assign rider', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingRider(false);
    }
  };

  const handleAdvance = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await updateOrderStatus(order.id, nextStatus);
      notify(`${order.orderNumber} marked ${ORDER_STATUS_META[nextStatus].label}`, 'success');
    } catch (err) {
      notify('Could not update status', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleMarkPaid = async (order: Order) => {
    const ok = await confirm({
      title: `Settle ${order.orderNumber}?`,
      message: `Confirm cash on delivery collection of ${formatCurrency(order.grandTotal, currency)}.`,
      confirmLabel: 'Confirm Paid',
    });
    if (!ok) return;
    await completeOrderPayment(order.id, {
      payments: [{ method: 'cash', amount: order.grandTotal }],
      cashReceived: order.grandTotal,
      changeDue: 0,
    });
    notify(`${order.orderNumber} settled`, 'success');
  };

  const handleCancel = async (order: Order) => {
    const ok = await confirm({
      title: `Cancel delivery ${order.orderNumber}?`,
      message: 'This cancels the delivery ticket permanently.',
      confirmLabel: 'Cancel Order',
      danger: true,
    });
    if (!ok) return;
    await updateOrderStatus(order.id, 'cancelled', `Cancelled by ${profile?.fullName}`);
    notify(`${order.orderNumber} cancelled`, 'info');
  };

  const kpis = [
    {
      label: 'Active Deliveries',
      val: stats.active,
      fmt: (n: number) => formatNumber(Math.round(n)),
      icon: Truck,
      accent: 'text-[#D4AF37]',
    },
    {
      label: 'Out for Delivery',
      val: stats.out,
      fmt: (n: number) => formatNumber(Math.round(n)),
      icon: Bike,
      accent: 'text-[#2563EB] dark:text-blue-400',
    },
    {
      label: 'Delivered Today',
      val: stats.deliveredToday,
      fmt: (n: number) => formatNumber(Math.round(n)),
      icon: PackageCheck,
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Delivery Fees Collected',
      val: stats.feesCollected,
      fmt: (n: number) => formatCurrency(Math.round(n), currency),
      icon: CreditCard,
      accent: 'text-amber-600 dark:text-amber-400',
    },
  ];

  const tabs: { id: DeliveryTab; label: string; count: number }[] = [
    { id: 'active', label: 'Active', count: stats.active },
    { id: 'out_for_delivery', label: 'Out for Delivery', count: stats.out },
    {
      id: 'delivered',
      label: 'Delivered',
      count: deliveryOrders.filter((o) => o.status === 'delivered' || o.status === 'completed').length,
    },
    { id: 'history', label: 'All History', count: deliveryOrders.length },
  ];

  return (
    <div className="space-y-6 max-w-[1480px] mx-auto">
      <PageHeader
        title="Delivery Management"
        subtitle="Dispatch orders, assign riders, monitor delivery fees, and track drop-off status"
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order #, address, rider…"
              className={`${inputClass} pl-9 py-2`}
            />
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: idx * 0.04 }}
            >
              <Surface interactive className="p-4 sm:p-5 h-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] sm:text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    {kpi.label}
                  </span>
                  <Icon className={`h-4 w-4 shrink-0 ${kpi.accent}`} />
                </div>
                <p className="mt-3 text-xl sm:text-2xl font-extrabold text-[#0E0F14] dark:text-white tracking-tight">
                  <AnimatedCounter value={kpi.val} formatter={kpi.fmt} />
                </p>
              </Surface>
            </motion.div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-all ${
              tab === t.id
                ? 'gold-btn'
                : 'glass-surface text-neutral-600 dark:text-neutral-300 hover:border-[#D4AF37]/45'
            }`}
          >
            <span>{t.label}</span>
            <span className="num-font opacity-80">{t.count}</span>
          </button>
        ))}
      </div>

      {/* Delivery Orders Grid */}
      {filtered.length === 0 ? (
        <Surface>
          <EmptyState
            icon={Truck}
            title="No delivery orders found"
            description="Create a delivery ticket from Front Desk POS to track addresses, riders, and dispatch status here."
          />
        </Surface>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((order) => {
            const meta = ORDER_STATUS_META[order.status] || {
              label: order.status,
              tone: 'neutral' as const,
            };
            const nextAct = nextDeliveryAction(order);
            return (
              <Surface
                key={order.id}
                interactive
                className={`p-5 flex flex-col justify-between gap-4 ${
                  order.isPriority ? 'glow-border-gold border-[#E63946]/55' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-black/[0.06] dark:border-white/[0.07]">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="num-font text-base font-extrabold text-[#0E0F14] dark:text-white">
                          {order.orderNumber}
                        </span>
                        {order.isPriority && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#E63946] bg-[#E63946]/12 px-2 py-0.5 rounded-lg">
                            <Flame className="h-3 w-3" />
                            Priority
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {formatDateTime(order.createdAt, tz)} ·{' '}
                        <span className="num-font">{order.invoiceNumber}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <StatusText label={meta.label} tone={meta.tone} />
                      <p className="text-[10px] uppercase tracking-wider num-font font-semibold mt-0.5 text-neutral-500">
                        {order.paymentStatus}
                      </p>
                    </div>
                  </div>

                  {/* Customer & Address */}
                  <div className="rounded-xl bg-black/[0.03] dark:bg-white/[0.04] p-3.5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0E0F14] dark:text-white">
                        {order.customerName || 'Walk-in Delivery'}
                      </span>
                      {order.customerPhone && (
                        <span className="inline-flex items-center gap-1 num-font text-neutral-500 dark:text-neutral-300">
                          <Phone className="h-3 w-3" />
                          {order.customerPhone}
                        </span>
                      )}
                    </div>
                    <p className="flex items-start gap-1.5 text-neutral-600 dark:text-neutral-300">
                      <MapPin className="h-3.5 w-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                      <span>{order.deliveryAddress || 'No address specified yet'}</span>
                    </p>
                  </div>

                  {/* Rider Assignment Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/[0.07] dark:border-white/[0.08] px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserCheck
                        className={`h-4 w-4 shrink-0 ${
                          order.riderName ? 'text-emerald-500' : 'text-neutral-400'
                        }`}
                      />
                      {order.riderName ? (
                        <div className="min-w-0">
                          <span className="font-bold text-[#0E0F14] dark:text-white truncate">
                            {order.riderName}
                          </span>
                          {order.riderPhone && (
                            <span className="ml-2 num-font text-neutral-500">
                              {order.riderPhone}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-neutral-500">No rider assigned</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openRiderModal(order)}
                      className="text-[11px] font-bold text-[#9F7A13] dark:text-[#F0D67D] hover:underline cursor-pointer shrink-0"
                    >
                      {order.riderName ? 'Change Rider' : 'Assign Rider'}
                    </button>
                  </div>

                  {/* Totals Line */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs num-font">
                    <div className="text-neutral-500 space-x-3">
                      <span>{order.items.length} items</span>
                      <span>
                        Fee: {formatCurrency(order.deliveryChargeAmount || 0, currency)}
                      </span>
                    </div>
                    <span className="text-sm font-extrabold text-[#9F7A13] dark:text-[#F0D67D]">
                      {formatCurrency(order.grandTotal, currency)}
                    </span>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.07]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className={btnSecondaryClass}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Receipt
                    </button>
                    {order.paymentStatus === 'unpaid' && order.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => void handleMarkPaid(order)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-3 py-2 text-xs font-bold cursor-pointer transition-colors"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Mark Paid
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

      {/* Assign Rider Modal */}
      <Modal
        open={!!riderModalOrder}
        onClose={() => setRiderModalOrder(null)}
        title={`Assign Rider · ${riderModalOrder?.orderNumber || ''}`}
        subtitle={riderModalOrder?.deliveryAddress || 'Enter rider details for dispatch tracking.'}
      >
        <form onSubmit={(e) => void handleSaveRider(e)} className="space-y-4">
          <Field label="Rider Name" required>
            <input
              type="text"
              required
              value={riderName}
              onChange={(e) => setRiderName(e.target.value)}
              className={inputClass}
              placeholder="e.g. Ali Hassan"
            />
          </Field>
          <Field label="Rider Phone">
            <input
              type="tel"
              value={riderPhone}
              onChange={(e) => setRiderPhone(e.target.value)}
              className={`${inputClass} num-font`}
              placeholder="+92 300 0000000"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRiderModalOrder(null)}
              className={btnSecondaryClass}
            >
              Cancel
            </button>
            <button type="submit" disabled={savingRider} className={btnPrimaryClass}>
              {savingRider ? 'Saving…' : 'Save Rider'}
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        order={receiptOrder}
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
