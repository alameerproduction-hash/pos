import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  CreditCard,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Package,
  Receipt,
  Settings,
  Sun,
  Users,
  UserCog,
  UtensilsCrossed,
  X,
  Maximize2,
  Minimize2,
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
  { id: 'pos', label: 'POS Billing', icon: CreditCard },
  { id: 'kds', label: 'Kitchen Display', icon: ChefHat },
  { id: 'tables', label: 'Tables', icon: LayoutGrid },
  { id: 'menu', label: 'Menu', icon: BookOpen },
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

  const allowedRoutes = profile ? ROLE_ROUTES[profile.role] : [];
  const visibleNav = NAV_ITEMS.filter((item) => allowedRoutes.includes(item.id));

  const pendingKdsCount = orders.filter(
    (o) => o.status === 'new' || o.status === 'preparing'
  ).length;
  const lowStockCount = ingredients.filter(
    (i) => Number(i.currentStock) <= Number(i.minStock)
  ).length;

  const currentLabel = NAV_ITEMS.find((i) => i.id === route)?.label || 'Dashboard';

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
      <div className="px-5 py-5 flex items-center justify-between border-b border-black/[0.07] dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => {
            onNavigate(allowedRoutes[0] || 'dashboard');
            setMobileOpen(false);
          }}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37] shrink-0">
            <UtensilsCrossed className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold leading-none tracking-wide text-[#111114] dark:text-white truncate">
              {settings.name || 'MUDASSAR KITCHEN'}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
              Restaurant Suite
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-neutral-500 hover:bg-black/5 dark:hover:bg-white/5"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          const count =
            item.id === 'kds' && pendingKdsCount > 0
              ? pendingKdsCount
              : item.id === 'inventory' && lowStockCount > 0
                ? lowStockCount
                : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#D4AF37]/14 text-[#9F7A13] dark:text-[#E8C96A] border border-[#D4AF37]/30'
                  : 'text-neutral-600 dark:text-neutral-400 border border-transparent hover:text-[#111114] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {count > 0 && (
                <span
                  className={`text-[11px] font-mono font-semibold tabular-nums ${
                    item.id === 'inventory'
                      ? 'text-[#E63946]'
                      : 'text-[#2563EB] dark:text-blue-400'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-black/[0.07] dark:border-white/[0.07]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#111114] dark:text-white truncate">
              {profile?.fullName}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
              {profile ? ROLE_LABELS[profile.role] : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="p-2 rounded-lg text-neutral-500 hover:text-[#E63946] hover:bg-[#E63946]/10 transition-colors cursor-pointer shrink-0"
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
    <div className="min-h-screen flex bg-[#F6F6F7] dark:bg-[#0B0B0D] text-[#111114] dark:text-white">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 xl:w-64 shrink-0 border-r border-black/[0.07] dark:border-white/[0.07] bg-white dark:bg-[#0F0F13] sticky top-0 h-screen">
        {renderNavContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 glass-panel"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full bg-white dark:bg-[#0F0F13] border-r border-black/10 dark:border-white/10 z-10 shadow-2xl">
            {renderNavContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean single-row top header */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-black/[0.07] dark:border-white/[0.07] bg-white/85 dark:bg-[#0B0B0D]/85 glass-panel">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/5"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-neutral-500 dark:text-neutral-400 hidden sm:inline whitespace-nowrap">
                {settings.name}
              </span>
              <span className="text-neutral-400 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[#111114] dark:text-white truncate">
                {currentLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="hidden sm:inline-flex p-2 rounded-lg text-neutral-500 hover:text-[#111114] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title="Toggle fullscreen"
              aria-label="Toggle fullscreen"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-neutral-500 hover:text-[#111114] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {allowedRoutes.includes('pos') && route !== 'pos' && (
              <button
                type="button"
                onClick={() => onNavigate('pos')}
                className="gold-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                New Order
              </button>
            )}
          </div>
        </header>

        <main className={`flex-1 min-w-0 ${route === 'pos' ? 'p-3 sm:p-4' : 'p-4 sm:p-6 lg:p-8'}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
