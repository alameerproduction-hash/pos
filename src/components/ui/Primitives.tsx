import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export function Surface({
  children,
  className = '',
  interactive = false,
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl glass-surface ${interactive ? 'glass-card-interactive' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function PageTransition({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedCounter({
  value,
  formatter,
  durationMs = 550,
}: {
  value: number;
  formatter: (n: number) => string;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const startVal = display;
    const target = Number.isFinite(value) ? value : 0;
    if (startVal === target) return;

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // easeOutQuart for crisp luxury snap
      const eased = 1 - Math.pow(1 - t, 4);
      setDisplay(startVal + (target - startVal) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <span className="num-font tabular-nums">{formatter(display)}</span>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0E0F14] dark:text-white leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 glass-panel overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-3xl border border-black/10 dark:border-white/14 bg-white/92 dark:bg-[#111218]/92 glass-panel shadow-[0_28px_90px_rgba(0,0,0,0.55)] overflow-hidden`}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-black/[0.07] dark:border-white/[0.08] shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-[#0E0F14] dark:text-white truncate">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-neutral-500 hover:text-[#0E0F14] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
        {label}
        {required && <span className="text-[#E63946] ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-black/10 dark:border-white/12 bg-white/75 dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-[#0E0F14] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 transition-all';

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-black/10 dark:border-white/14 bg-white/60 dark:bg-white/[0.05] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0E0F14] dark:text-neutral-100 transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl gold-btn px-4 py-2 text-xs sm:text-sm font-bold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const btnDangerClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#EF4755] to-[#D62839] hover:brightness-110 text-white px-4 py-2 text-xs sm:text-sm font-bold shadow-[0_8px_20px_-8px_rgba(230,57,70,0.6)] transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-12 h-12 rounded-2xl border border-[#D4AF37]/35 bg-[#D4AF37]/12 flex items-center justify-center text-[#D4AF37] shadow-[0_0_24px_-6px_rgba(212,175,55,0.45)] mb-4">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-display text-base font-bold text-[#0E0F14] dark:text-white">{title}</h3>
      <p className="mt-1.5 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 max-w-md">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-11 rounded-xl bg-black/[0.06] dark:bg-white/[0.06] animate-pulse"
        />
      ))}
    </div>
  );
}

export function StatusText({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'blue' | 'amber' | 'green' | 'red' | 'gold';
}) {
  const toneClass: Record<string, string> = {
    neutral: 'text-neutral-600 dark:text-neutral-400',
    blue: 'text-[#2563EB] dark:text-blue-400',
    amber: 'text-amber-600 dark:text-amber-400',
    green: 'text-emerald-600 dark:text-emerald-400',
    red: 'text-[#E63946] dark:text-rose-400',
    gold: 'text-[#9F7A13] dark:text-[#F0D67D]',
  };
  return (
    <span className={`text-xs font-bold tracking-wide whitespace-nowrap ${toneClass[tone]}`}>
      {label}
    </span>
  );
}

export function DishImage({
  src,
  alt,
  className = '',
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1E26] via-[#121319] to-[#08080C] text-[#D4AF37]/80 px-2 text-center ${className}`}
      >
        <span className="font-display text-xs font-bold leading-tight line-clamp-2 text-white/90">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
