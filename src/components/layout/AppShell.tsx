import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  ChefHat,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Package,
  Receipt,
  Settings,
  Sun,
  Truck,
  UserCog,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useData } from '../../context/DataContext';
import { PageRoute, ROLE_LABELS, ROLE_ROUTES } from '../../types';

interface NavItem {
  id: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', label: 'Front Desk POS', icon: CreditCard },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'delivery', label: 'Delivery', icon: Truck },
  { id: 'kds', label: 'Kitchen Display', icon: ChefHat },
  { id: 'tables', label: 'Dining Tables', icon: LayoutGrid },
  { id: 'menu', label: 'Food Catalog', icon: BookOpen },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'staff', label: 'Staff & Audit', icon: UserCog },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  route,
  onNavigate,
  children,
}: {
  route: PageRoute;
  onNavigate: (next: PageRoute) => void;
  children: React.ReactNode;
}) {
  const { profile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { settings, orders, ingredients } = useData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const allowedRoutes = profile ? ROLE_ROUTES[profile.role] : [];
  const visibleNav = NAV_ITEMS.filter((item) => allowedRoutes.includes(item.id));

  const pendingKdsCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'confirmed' || o.status === 'preparing'
  ).length;
  const openOrdersCount = orders.filter(
    (o) =>
      o.status === 'new' ||
      o.status === 'confirmed' ||
      o.status === 'preparing' ||
      o.status === 'ready' ||
      o.status === 'out_for_delivery'
  ).length;
  const activeDeliveryCount = orders.filter(
    (o) =>
      o.orderType === 'delivery' &&
      !['completed', 'cancelled', 'delivered'].includes(o.status)
  ).length;
  const lowStockItems = ingredients.filter(
    (i) => Number(i.currentStock) <= Number(i.minStock)
  );
  const totalNotifs = pendingKdsCount + lowStockItems.length;

  const currentLabel = NAV_ITEMS.find((i) => i.id === route)?.label || 'Dashboard';

  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone: settings.timezone || 'Asia/Karachi',
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: settings.timezone || 'Asia/Karachi',
  }).format(now);

  const initials = (profile?.fullName || 'MK')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // fullscreen blocked by iframe policy
    }
  };

  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand lockup */}
      <div className="px-4 py-5 flex items-center justify-between gap-2 border-b border-black/[0.06] dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => {
            onNavigate(allowedRoutes[0] || 'dashboard');
            setMobileOpen(false);
          }}
          className="flex items-center gap-3 text-left cursor-pointer min-w-0"
        >
          <div className="w-9 h-9 rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-br from-[#D4AF37]/25 to-[#D4AF37]/5 flex items-center justify-center text-[#D4AF37] shadow-[0_0_24px_-6px_rgba(212,175,55,0.5)] shrink-0">
            <UtensilsCrossed className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold tracking-wide text-[#0E0F14] dark:text-white truncate leading-tight">
              {settings.name || 'MUDASSAR KITCHEN'}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9F7A13] dark:text-[#E8C96A]/85 mt-0.5">
              Internal POS
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-xl text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Animated Nav List */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          const count =
            item.id === 'kds' && pendingKdsCount > 0
              ? pendingKdsCount
              : item.id === 'orders' && openOrdersCount > 0
                ? openOrdersCount
                : item.id === 'delivery' && activeDeliveryCount > 0
                  ? activeDeliveryCount
                  : item.id === 'inventory' && lowStockItems.length > 0
                    ? lowStockItems.length
                    : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'text-[#8B680C] dark:text-[#F5DC87]'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-[#0E0F14] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="mk-active-nav"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#D4AF37]/20 via-[#D4AF37]/12 to-transparent border border-[#D4AF37]/35 shadow-[0_0_20px_-8px_rgba(212,175,55,0.45)]"
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {count > 0 && (
                <span
                  className={`relative z-10 text-[11px] font-bold num-font px-1.5 py-0.5 rounded-md ${
                    item.id === 'inventory'
                      ? 'text-[#E63946] bg-[#E63946]/12'
                      : 'text-[#2563EB] dark:text-blue-400 bg-[#2563EB]/12'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Staff Profile Footer */}
      <div className="p-3.5 border-t border-black/[0.06] dark:border-white/[0.07]">
        <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.06] p-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D4AF37]/30 to-[#2563EB]/25 border border-[#D4AF37]/35 flex items-center justify-center text-xs font-extrabold text-[#0E0F14] dark:text-white shrink-0 num-font">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0E0F14] dark:text-white truncate">
                {profile?.fullName}
              </p>
              <p className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 truncate">
                {profile ? ROLE_LABELS[profile.role] : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="p-1.5 rounded-lg text-neutral-500 hover:text-[#E63946] hover:bg-[#E63946]/12 transition-colors cursor-pointer shrink-0"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex mk-ambient-bg text-[#0E0F14] dark:text-white relative overflow-x-clip">
      {/* Subtle Ambient Floating Glow Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="mk-orb absolute -top-28 left-1/4 w-96 h-96 rounded-full bg-[#D4AF37]/10 dark:bg-[#D4AF37]/8 blur-[120px]" />
        <div className="mk-orb-delayed absolute bottom-0 right-10 w-[26rem] h-[26rem] rounded-full bg-[#2563EB]/10 dark:bg-[#2563EB]/10 blur-[130px]" />
      </div>

      {/* Desktop Glass Sidebar */}
      <aside className="hidden lg:block w-60 xl:w-[15.5rem] shrink-0 sticky top-0 h-screen z-20 p-3 pr-0">
        <div className="h-full rounded-3xl glass-surface overflow-hidden">
          {renderNavContent()}
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 glass-panel"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative w-64 max-w-[82vw] h-full p-2.5 z-10"
            >
              <div className="h-full rounded-3xl bg-white/95 dark:bg-[#0E0F15]/95 border border-black/10 dark:border-white/12 glass-panel shadow-2xl overflow-hidden">
                {renderNavContent()}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        {/* Compact Floating Rounded Glass Top Banner */}
        <div className="sticky top-0 z-30 px-3 sm:px-5 pt-3 pb-2">
          <header className="h-14 px-3.5 sm:px-5 rounded-2xl glass-surface glow-border-gold flex items-center justify-between gap-3 bg-gradient-to-r from-white/80 via-white/75 to-[#D4AF37]/[0.06] dark:from-[#141620]/85 dark:via-[#11131B]/82 dark:to-[#D4AF37]/[0.08]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 -ml-1 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>
              <div className="w-7 h-7 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37] shrink-0 lg:hidden">
                <UtensilsCrossed className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-[#0E0F14] dark:text-white truncate">
                  {currentLabel}
                </span>
                <span className="hidden md:inline text-neutral-400/60" aria-hidden="true">•</span>
                <span className="hidden md:inline text-xs font-medium text-neutral-500 dark:text-neutral-400 num-font whitespace-nowrap">
                  {dateLabel} · {timeLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Notification Bell Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative p-2 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {totalNotifs > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E63946] ring-2 ring-white dark:ring-[#12131A]" />
                  )}
                </button>
                <AnimatePresence>
                  {notifOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.96 }}
                        transition={{ duration: 0.16 }}
                        className="absolute right-0 mt-2 w-72 rounded-2xl border border-black/10 dark:border-white/12 bg-white/95 dark:bg-[#12141C]/95 glass-panel shadow-2xl p-4 z-50 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                            Live Alerts
                          </span>
                          <span className="text-xs font-bold num-font text-[#D4AF37]">
                            {totalNotifs}
                          </span>
                        </div>
                        {totalNotifs === 0 ? (
                          <p className="text-xs text-neutral-500 py-3 text-center">
                            All stations clear. No active alerts.
                          </p>
                        ) : (
                          <div className="space-y-2 text-xs">
                            {pendingKdsCount > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  onNavigate('kds');
                                }}
                                className="w-full text-left p-2.5 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/25 hover:bg-[#2563EB]/15 flex items-center justify-between cursor-pointer"
                              >
                                <span className="font-semibold text-[#2563EB] dark:text-blue-400 flex items-center gap-2">
                                  <ChefHat className="h-3.5 w-3.5" />
                                  Kitchen Queue
                                </span>
                                <span className="font-bold num-font">{pendingKdsCount}</span>
                              </button>
                            )}
                            {lowStockItems.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  onNavigate('inventory');
                                }}
                                className="w-full text-left p-2.5 rounded-xl bg-[#E63946]/10 border border-[#E63946]/25 hover:bg-[#E63946]/15 flex items-center justify-between cursor-pointer"
                              >
                                <span className="font-semibold text-[#E63946] flex items-center gap-2">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  Low Stock Items
                                </span>
                                <span className="font-bold num-font">{lowStockItems.length}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="hidden sm:inline-flex p-2 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Toggle fullscreen"
                aria-label="Toggle fullscreen"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {allowedRoutes.includes('pos') && route !== 'pos' && (
                <button
                  type="button"
                  onClick={() => onNavigate('pos')}
                  className="gold-btn px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  New Order
                </button>
              )}

              {/* Compact staff avatar pill */}
              <div
                className="hidden md:flex items-center gap-2 pl-2 pr-1 py-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.07] dark:border-white/[0.08]"
                title={`${profile?.fullName} (${profile ? ROLE_LABELS[profile.role] : ''})`}
              >
                <span className="text-[11px] font-semibold truncate max-w-[96px]">
                  {profile?.fullName?.split(' ')[0]}
                </span>
                <span className="w-6 h-6 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[10px] font-extrabold text-[#8B680C] dark:text-[#F0D67D] num-font">
                  {initials}
                </span>
              </div>
            </div>
          </header>
        </div>

        <main className={`flex-1 min-w-0 ${route === 'pos' ? 'px-3 sm:px-5 pb-4 pt-1' : 'px-3 sm:px-5 lg:px-6 pb-8 pt-2'}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
