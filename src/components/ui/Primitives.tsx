import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export function Surface({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#121216] ${className}`}
    >
      {children}
    </div>
  );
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
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#111114] dark:text-white leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{subtitle}</p>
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 glass-panel overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-2xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#141418] shadow-2xl overflow-hidden`}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-black/[0.07] dark:border-white/[0.07] shrink-0">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-[#111114] dark:text-white truncate">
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
                className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111114] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">{children}</div>
          </motion.div>
        </div>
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
      <span className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">
        {label}
        {required && <span className="text-[#E63946] ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-black/12 dark:border-white/12 bg-neutral-50 dark:bg-[#0D0D11] px-3.5 py-2.5 text-sm text-[#111114] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/20 transition-colors';

export const btnSecondaryClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-black/12 dark:border-white/14 bg-transparent hover:bg-black/5 dark:hover:bg-white/6 px-4 py-2 text-sm font-medium text-[#111114] dark:text-neutral-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const btnPrimaryClass =
  'inline-flex items-center justify-center gap-2 rounded-lg gold-btn px-4 py-2 text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const btnDangerClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#E63946] hover:bg-[#cf2c39] text-white px-4 py-2 text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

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
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="w-12 h-12 rounded-2xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37] mb-4">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold text-[#111114] dark:text-white">{title}</h3>
      <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400 max-w-md">{description}</p>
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
          className="h-10 rounded-lg bg-black/5 dark:bg-white/5 animate-pulse"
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
    gold: 'text-[#9F7A13] dark:text-[#D4AF37]',
  };
  return (
    <span className={`text-xs font-semibold tracking-wide whitespace-nowrap ${toneClass[tone]}`}>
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
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1C22] via-[#141418] to-[#0B0B0D] text-[#D4AF37]/80 px-3 text-center ${className}`}
      >
        <span className="font-display text-lg font-semibold leading-tight line-clamp-2 text-white/90">
          {alt}
        </span>
        <span className="text-[11px] text-[#D4AF37]/75 mt-1">Mudassar Kitchen</span>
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
