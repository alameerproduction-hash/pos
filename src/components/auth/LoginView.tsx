import React from 'react';
import { motion } from 'framer-motion';
import { Lock, LogOut, ShieldAlert, Sun, Moon, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { HERO_KITCHEN_IMAGE } from '../../types';

export function LoginView() {
  const { signInWithGoogle, authError, accessState, firebaseUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [signingIn, setSigningIn] = React.useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F6F6F7] dark:bg-[#0B0B0D] text-[#111114] dark:text-white">
      {/* Left luxury hospitality image panel */}
      <div className="relative hidden lg:flex lg:col-span-7 overflow-hidden bg-[#0B0B0D] items-stretch">
        <img
          src={HERO_KITCHEN_IMAGE}
          alt="Mudassar Kitchen fine dining interior"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/45 to-[#0B0B0D]/30" />
        <div className="absolute inset-0 flex flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl border border-[#D4AF37]/50 bg-[#0B0B0D]/70 glass-panel flex items-center justify-center text-[#D4AF37]">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <span className="font-display text-2xl font-semibold tracking-wider text-white">
              MUDASSAR KITCHEN
            </span>
          </div>

          <div className="max-w-xl">
            <h1 className="font-display text-5xl font-semibold text-white leading-[1.08] tracking-tight">
              Precision Hospitality &amp; Kitchen Command.
            </h1>
            <p className="mt-4 text-base text-neutral-300 leading-relaxed">
              Real-time point of sale, synchronized kitchen display, floor management, recipe-linked inventory deduction, and audited financial reporting — engineered for seamless service.
            </p>
            <div className="mt-8 flex items-center gap-4 text-xs text-neutral-300 tracking-wide">
              <span>Role-Based Access</span>
              <span aria-hidden="true">·</span>
              <span>Live KDS Sync</span>
              <span aria-hidden="true">·</span>
              <span>Thermal &amp; A4 Billing</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right login / restriction panel */}
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-9 h-9 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 flex items-center justify-center text-[#D4AF37]">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <span className="font-display text-xl font-semibold tracking-wide">
              MUDASSAR KITCHEN
            </span>
          </div>
          <div className="hidden lg:block text-xs text-neutral-500 dark:text-neutral-400">
            Private Management Portal
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-black/10 dark:border-white/12 text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md mx-auto my-12"
        >
          {accessState === 'unauthorized' || accessState === 'disabled' ? (
            <div className="rounded-2xl border border-[#E63946]/30 bg-white dark:bg-[#121216] p-8 shadow-xl">
              <div className="w-11 h-11 rounded-xl bg-[#E63946]/12 text-[#E63946] flex items-center justify-center mb-5">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-tight">
                {accessState === 'disabled' ? 'Account Suspended' : 'Access Restricted'}
              </h2>
              <p className="mt-2.5 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {accessState === 'disabled'
                  ? `Your staff account (${firebaseUser?.email}) has been disabled by the restaurant Owner.`
                  : `Signed in as ${firebaseUser?.email || 'guest'}. This private management system does not allow public registration. Please ask the Owner to invite your Google email in Staff Management.`}
              </p>
              {authError && (
                <p className="mt-3 text-xs text-[#E63946] break-words">{authError}</p>
              )}
              <button
                type="button"
                onClick={() => void logout()}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-black/12 dark:border-white/15 py-3 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out &amp; Switch Account
              </button>
            </div>
          ) : (
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#9F7A13] dark:text-[#D4AF37] mb-3">
                <Lock className="h-3.5 w-3.5" />
                <span>Authorized Staff Only</span>
              </div>
              <h2 className="font-display text-4xl font-semibold tracking-tight">
                Sign in to POS
              </h2>
              <p className="mt-2.5 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Use your authorized Google account to enter the MUDASSAR KITCHEN operations suite. Role permissions are enforced automatically.
              </p>

              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={signingIn}
                className="mt-8 w-full gold-btn py-3.5 px-5 rounded-xl text-sm font-semibold flex items-center justify-center gap-3 transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.28-.96 2.36-2.04 3.09v2.56h3.3c1.93-1.78 3.05-4.4 3.05-7.52 0-.6-.06-1.18-.14-1.76z"
                  />
                  <path
                    fill="currentColor"
                    d="M12.17 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.91-1.8-5.72-4.21H3.04v2.64A10.19 10.19 0 0 0 12.17 22z"
                  />
                  <path
                    fill="currentColor"
                    d="M6.45 13.73a6.12 6.12 0 0 1 0-3.91V7.18H3.04a10.2 10.2 0 0 0 0 9.19l3.41-2.64z"
                  />
                  <path
                    fill="currentColor"
                    d="M12.17 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.24 2.98 14.93 2 12.17 2A10.19 10.19 0 0 0 3.04 7.18l3.41 2.64c.81-2.41 3.06-3.76 5.72-3.76z"
                  />
                </svg>
                {signingIn ? 'Verifying Account…' : 'Continue with Google'}
              </button>

              {authError && (
                <div className="mt-4 rounded-xl border border-[#E63946]/30 bg-[#E63946]/10 px-4 py-3 text-xs text-[#E63946]">
                  {authError}
                </div>
              )}

              <div className="mt-8 pt-6 border-t border-black/[0.08] dark:border-white/[0.08] grid grid-cols-2 gap-4 text-xs text-neutral-500 dark:text-neutral-400">
                <div>
                  <p className="font-semibold text-[#111114] dark:text-neutral-200">Security Model</p>
                  <p className="mt-0.5">No public sign-up. Owner-approved accounts only.</p>
                </div>
                <div>
                  <p className="font-semibold text-[#111114] dark:text-neutral-200">Roles Enforced</p>
                  <p className="mt-0.5">Owner · Manager · Cashier · Kitchen Staff</p>
                </div>
              </div>
            </div>
          )}
        </motion.div>

        <div className="text-xs text-neutral-500 dark:text-neutral-500 flex items-center justify-between">
          <span>© {new Date().getFullYear()} MUDASSAR KITCHEN</span>
          <span>Secured with Cloud Firestore</span>
        </div>
      </div>
    </div>
  );
}
