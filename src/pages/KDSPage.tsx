import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, CheckCircle2, ChefHat, Clock, Flame, Play, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { elapsedMinutes, formatShortTime } from '../lib/format';
import { Order, OrderStatus } from '../types';
import { btnSecondaryClass, EmptyState, PageHeader, Surface } from '../components/ui/Primitives';

const LANES: { status: OrderStatus; title: string; colorClass: string; borderClass: string }[] = [
  { status: 'new', title: 'Incoming Tickets', colorClass: 'text-[#2563EB] dark:text-blue-400', borderClass: 'border-[#2563EB]/35' },
  { status: 'preparing', title: 'Preparing', colorClass: 'text-orange-600 dark:text-orange-400', borderClass: 'border-orange-500/35' },
  { status: 'ready', title: 'Ready to Pass', colorClass: 'text-emerald-600 dark:text-emerald-400', borderClass: 'border-emerald-500/35' },
  { status: 'cancelled', title: 'Cancelled', colorClass: 'text-[#E63946]', borderClass: 'border-[#E63946]/35' },
];

export function KDSPage() {
  const { orders, settings, updateOrderStatus, updateOrderMeta } = useData();
  const { notify } = useToast();
  const [filterStatus, setFilterStatus] = useState<'active' | 'all'>('active');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [, setTick] = useState(0);
  const prevNewCountRef = useRef(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 15000);
    return () => window.clearInterval(id);
  }, []);

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'new').length,
    [orders]
  );

  useEffect(() => {
    if (soundEnabled && newOrdersCount > prevNewCountRef.current) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.36);
      } catch {
        // audio blocked before user gesture
      }
    }
    prevNewCountRef.current = newOrdersCount;
  }, [newOrdersCount, soundEnabled]);

  const visibleLanes = filterStatus === 'active' ? LANES.slice(0, 3) : LANES;

  const grouped = useMemo(() => {
    const map: Record<string, Order[]> = { new: [], preparing: [], ready: [], cancelled: [] };
    for (const o of orders) {
      if (o.status === 'confirmed') {
        map.new.push(o);
      } else if (o.status in map) {
        map[o.status].push(o);
      }
    }
    // Sort priority tickets first, then FIFO oldest first
    Object.values(map).forEach((arr) =>
      arr.sort((a, b) => {
        if (Boolean(a.isPriority) !== Boolean(b.isPriority)) {
          return a.isPriority ? -1 : 1;
        }
        return (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0);
      })
    );
    return map;
  }, [orders]);

  const advanceOrder = async (order: Order, nextStatus: OrderStatus) => {
    try {
      await updateOrderStatus(order.id, nextStatus);
      notify(`${order.orderNumber} marked ${nextStatus}`, 'success');
    } catch (err) {
      notify('Could not update ticket', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const togglePriority = async (order: Order) => {
    try {
      const next = !order.isPriority;
      await updateOrderMeta(order.id, { isPriority: next });
      notify(
        next ? `${order.orderNumber} escalated to priority` : `${order.orderNumber} set to normal priority`,
        next ? 'info' : 'success'
      );
    } catch (err) {
      notify('Could not update priority', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-5 max-w-[1600px] mx-auto">
      <PageHeader
        title="Kitchen Display System"
        subtitle="Real-time tickets with priority escalation and live prep timers"
        actions={
          <>
            <div className="flex items-center gap-1 p-1 rounded-xl glass-surface">
              <button
                type="button"
                onClick={() => setFilterStatus('active')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  filterStatus === 'active'
                    ? 'bg-white dark:bg-[#1E202B] text-[#0E0F14] dark:text-[#F0D67D] shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Active Kitchen
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  filterStatus === 'all'
                    ? 'bg-white dark:bg-[#1E202B] text-[#0E0F14] dark:text-[#F0D67D] shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Include Cancelled
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={btnSecondaryClass}
            >
              {soundEnabled ? <Bell className="h-4 w-4 text-[#D4AF37]" /> : <BellOff className="h-4 w-4" />}
              {soundEnabled ? 'Alerts On' : 'Muted'}
            </button>
          </>
        }
      />

      <div
        className={`grid grid-cols-1 gap-4 items-start ${
          visibleLanes.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
        }`}
      >
        {visibleLanes.map((lane) => {
          const list = grouped[lane.status] || [];
          return (
            <div key={lane.status} className="space-y-3">
              <div className="flex items-center justify-between px-2 py-1.5 rounded-xl glass-surface">
                <h2 className={`font-display text-xs font-extrabold uppercase tracking-wider ${lane.colorClass}`}>
                  {lane.title}
                </h2>
                <span className="num-font text-xs font-extrabold text-neutral-500">
                  {list.length}
                </span>
              </div>

              {list.length === 0 ? (
                <Surface className="p-6">
                  <EmptyState
                    icon={ChefHat}
                    title="Clear"
                    description={`No ${lane.title.toLowerCase()} tickets.`}
                  />
                </Surface>
              ) : (
                list.map((order) => {
                  const mins = elapsedMinutes(order.createdAt);
                  const overdue = mins >= 20 && (order.status === 'new' || order.status === 'preparing');
                  const isUrgent = Boolean(order.isPriority);
                  return (
                    <motion.div
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`rounded-2xl glass-surface border p-4 space-y-3 transition-all ${
                        isUrgent
                          ? 'border-[#E63946]/70 shadow-[0_0_24px_-6px_rgba(230,57,70,0.45)]'
                          : lane.borderClass
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-black/[0.06] dark:border-white/[0.07]">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="num-font text-lg font-extrabold text-[#0E0F14] dark:text-white">
                              {order.orderNumber}
                            </span>
                            <span className="text-[11px] font-semibold text-neutral-500 capitalize">
                              · {order.tableName || order.orderType.replace('_', '-')}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 mt-0.5">
                            {formatShortTime(order.createdAt, settings.timezone)} · {order.cashierName}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {order.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => void togglePriority(order)}
                              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                                isUrgent
                                  ? 'bg-[#E63946] text-white shadow-[0_0_12px_rgba(230,57,70,0.55)]'
                                  : 'bg-black/[0.05] dark:bg-white/[0.07] text-neutral-400 hover:text-[#E63946]'
                              }`}
                              title={isUrgent ? 'Remove priority' : 'Mark as priority'}
                              aria-label="Toggle priority"
                            >
                              <Zap className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 num-font text-xs font-bold ${
                              overdue || isUrgent ? 'text-[#E63946]' : lane.colorClass
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" />
                            {mins}m
                          </span>
                        </div>
                      </div>

                      {isUrgent && (
                        <div className="rounded-lg bg-[#E63946]/12 border border-[#E63946]/30 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-[#E63946] flex items-center gap-1.5">
                          <Flame className="h-3 w-3" />
                          Rush Priority Ticket
                        </div>
                      )}

                      <div className="space-y-2">
                        {order.items.map((item) => (
                          <div key={item.lineId} className="text-sm flex items-start gap-2.5">
                            <span className="num-font text-xs font-extrabold px-1.5 py-0.5 rounded-md bg-black/[0.06] dark:bg-white/10 shrink-0 mt-0.5">
                              {item.quantity}x
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold leading-snug text-xs sm:text-sm">{item.name}</p>
                              {(item.variantName || (item.addOns && item.addOns.length > 0)) && (
                                <p className="text-[11px] text-neutral-500">
                                  {[item.variantName, ...(item.addOns || []).map((a) => `+ ${a.name}`)]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              )}
                              {item.note && (
                                <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                                  Note: {item.note}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {order.notes && (
                        <div className="rounded-xl bg-amber-500/12 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                          {order.notes}
                        </div>
                      )}

                      {(order.status === 'new' || order.status === 'confirmed') && (
                        <button
                          type="button"
                          onClick={() => void advanceOrder(order, 'preparing')}
                          className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1d4fd8] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Accept &amp; Start Preparing
                        </button>
                      )}

                      {order.status === 'preparing' && (
                        <button
                          type="button"
                          onClick={() => void advanceOrder(order, 'ready')}
                          className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <Flame className="h-3.5 w-3.5" />
                          Mark Ready
                        </button>
                      )}

                      {order.status === 'ready' && (
                        <button
                          type="button"
                          onClick={() =>
                            void advanceOrder(
                              order,
                              order.orderType === 'delivery' ? 'out_for_delivery' : 'completed'
                            )
                          }
                          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {order.orderType === 'delivery' ? 'Send Out for Delivery' : 'Complete Ticket'}
                        </button>
                      )}
                    </motion.div>
                  );
                })
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
