import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, CheckCircle2, ChefHat, Clock, Flame, Play } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { elapsedMinutes, formatShortTime } from '../lib/format';
import { Order, OrderStatus } from '../types';
import { btnSecondaryClass, EmptyState, PageHeader, Surface } from '../components/ui/Primitives';

const LANES: { status: OrderStatus; title: string; colorClass: string; borderClass: string }[] = [
  { status: 'new', title: 'New Orders', colorClass: 'text-[#2563EB] dark:text-blue-400', borderClass: 'border-[#2563EB]/35' },
  { status: 'preparing', title: 'Preparing', colorClass: 'text-orange-600 dark:text-orange-400', borderClass: 'border-orange-500/35' },
  { status: 'ready', title: 'Ready to Serve', colorClass: 'text-emerald-600 dark:text-emerald-400', borderClass: 'border-emerald-500/35' },
  { status: 'cancelled', title: 'Cancelled', colorClass: 'text-[#E63946]', borderClass: 'border-[#E63946]/35' },
];

export function KDSPage() {
  const { orders, settings, updateOrderStatus } = useData();
  const { notify } = useToast();
  const [filterStatus, setFilterStatus] = useState<'active' | 'all'>('active');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [, setTick] = useState(0);
  const prevNewCountRef = useRef(0);

  // Live timer refresh
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 15000);
    return () => window.clearInterval(id);
  }, []);

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'new').length,
    [orders]
  );

  // Subtle Web Audio chime on new incoming order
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
        // audio blocked before gesture
      }
    }
    prevNewCountRef.current = newOrdersCount;
  }, [newOrdersCount, soundEnabled]);

  const visibleLanes = filterStatus === 'active' ? LANES.slice(0, 3) : LANES;

  const grouped = useMemo(() => {
    const map: Record<string, Order[]> = { new: [], preparing: [], ready: [], cancelled: [] };
    for (const o of orders) {
      if (o.status in map) {
        map[o.status].push(o);
      }
    }
    Object.values(map).forEach((arr) =>
      arr.sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))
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

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <PageHeader
        title="Kitchen Display System"
        subtitle="Real-time kitchen order tickets synced across all terminals"
        actions={
          <>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5">
              <button
                type="button"
                onClick={() => setFilterStatus('active')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  filterStatus === 'active'
                    ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Active Kitchen
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  filterStatus === 'all'
                    ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm'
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
              <div className="flex items-center justify-between px-1">
                <h2 className={`text-sm font-semibold ${lane.colorClass}`}>{lane.title}</h2>
                <span className="font-mono text-xs font-semibold tabular-nums text-neutral-500">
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
                  return (
                    <div
                      key={order.id}
                      className={`rounded-2xl border ${lane.borderClass} bg-white dark:bg-[#121216] p-4 space-y-3 shadow-sm`}
                    >
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-black/[0.06] dark:border-white/[0.06]">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-lg font-bold text-[#111114] dark:text-white">
                              {order.orderNumber}
                            </span>
                            <span className="text-xs text-neutral-500 capitalize">
                              · {order.tableName || order.orderType.replace('_', '-')}
                            </span>
                          </div>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            {formatShortTime(order.createdAt, settings.timezone)} · {order.cashierName}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums ${
                            overdue ? 'text-[#E63946]' : lane.colorClass
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {mins}m
                        </span>
                      </div>

                      <div className="space-y-2">
                        {order.items.map((item) => (
                          <div key={item.lineId} className="text-sm flex items-start gap-2.5">
                            <span className="font-mono text-xs font-bold tabular-nums px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 shrink-0 mt-0.5">
                              {item.quantity}x
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold leading-snug">{item.name}</p>
                              {(item.variantName || (item.addOns && item.addOns.length > 0)) && (
                                <p className="text-xs text-neutral-500">
                                  {[item.variantName, ...(item.addOns || []).map((a) => `+ ${a.name}`)]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              )}
                              {item.note && (
                                <p className="text-xs font-medium text-amber-600 dark:text-amber-400 mt-0.5">
                                  Note: {item.note}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {order.notes && (
                        <div className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                          {order.notes}
                        </div>
                      )}

                      {order.status === 'new' && (
                        <button
                          type="button"
                          onClick={() => void advanceOrder(order, 'preparing')}
                          className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1d4fd8] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Accept &amp; Start Preparing
                        </button>
                      )}

                      {order.status === 'preparing' && (
                        <button
                          type="button"
                          onClick={() => void advanceOrder(order, 'ready')}
                          className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <Flame className="h-3.5 w-3.5" />
                          Mark Ready
                        </button>
                      )}

                      {order.status === 'ready' && (
                        <button
                          type="button"
                          onClick={() => void advanceOrder(order, 'completed')}
                          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Complete Ticket
                        </button>
                      )}
                    </div>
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
