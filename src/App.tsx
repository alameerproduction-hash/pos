/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UtensilsCrossed } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { DataProvider } from './context/DataContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LoginView } from './components/auth/LoginView';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { POSPage } from './pages/POSPage';
import { OrdersPage } from './pages/OrdersPage';
import { DeliveryPage } from './pages/DeliveryPage';
import { KDSPage } from './pages/KDSPage';
import { TablesPage } from './pages/TablesPage';
import { MenuPage } from './pages/MenuPage';
import { InventoryPage } from './pages/InventoryPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { CustomersPage } from './pages/CustomersPage';
import { StaffPage } from './pages/StaffPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { PageRoute, ROLE_ROUTES } from './types';

function StaffWorkspace() {
  const { accessState, profile } = useAuth();
  const [route, setRoute] = useState<PageRoute>('dashboard');

  useEffect(() => {
    if (!profile) return;
    const allowed = ROLE_ROUTES[profile.role];
    if (!allowed.includes(route)) {
      setRoute(allowed[0] || 'pos');
    }
  }, [profile, route]);

  if (accessState === 'loading') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center mk-ambient-bg text-[#0E0F14] dark:text-white gap-4">
        <div className="w-14 h-14 rounded-2xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37] shadow-[0_0_32px_-4px_rgba(212,175,55,0.5)] animate-pulse">
          <UtensilsCrossed className="h-7 w-7" />
        </div>
        <div className="text-center">
          <p className="font-display text-2xl font-extrabold tracking-tight">MUDASSAR KITCHEN</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Authenticating staff workspace…
          </p>
        </div>
      </div>
    );
  }

  if (accessState !== 'authorized' || !profile) {
    return <LoginView />;
  }

  const allowed = ROLE_ROUTES[profile.role];
  const safeRoute = allowed.includes(route) ? route : allowed[0];

  const renderPage = () => {
    switch (safeRoute) {
      case 'dashboard':
        return <DashboardPage onNavigate={setRoute} />;
      case 'pos':
        return <POSPage />;
      case 'orders':
        return <OrdersPage />;
      case 'delivery':
        return <DeliveryPage />;
      case 'kds':
        return <KDSPage />;
      case 'tables':
        return <TablesPage />;
      case 'menu':
        return <MenuPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'customers':
        return <CustomersPage />;
      case 'staff':
        return <StaffPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage onNavigate={setRoute} />;
    }
  };

  return (
    <DataProvider>
      <AppShell route={safeRoute} onNavigate={setRoute}>
        <AnimatePresence mode="wait">
          <motion.div
            key={safeRoute}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </DataProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <StaffWorkspace />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
