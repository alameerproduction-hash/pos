import React from 'react';
import { motion } from 'framer-motion';
import { Lock, LogOut, Moon, ShieldAlert, Sun, UtensilsCrossed } from 'lucide-react';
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
    <div className="min-h-screen mk-ambient-bg relative overflow-hidden grid grid-cols-1 lg:grid-cols-12 text-[#0E0F14] dark:text-white">
      {/* Ambient glow orbs */}
      <div className="pointer-events-none fixed -top-24 -right-16 w-80 h-80 rounded-full bg-[#D4AF37]/18 blur-3xl mk-orb" />
      <div className="pointer-events-none fixed -bottom-24 left-1/3 w-96 h-96 rounded-full bg-[#2563EB]/14 blur-3xl mk-orb-slow" />

      {/* Left luxury hospitality showcase panel */}
      <div className="relative hidden lg:flex lg:col-span-7 overflow-hidden bg-[#070709] items-stretch">
        <img
          src={HERO_KITCHEN_IMAGE}
          alt="Mudassar Kitchen fine dining interior"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-75 scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070709] via-[#070709]/45 to-[#070709]/35" />
        <div className="absolute inset-0 flex flex-col justify-between p-10 xl:p-12">
          <div className="flex items-center gap-3 glass-surface self-start px-4 py-2.5 rounded-2xl border-white/15 bg-black/45">
            <div className="w-9 h-9 rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/15 flex items-center justify-center text-[#F0D67D] shadow-[0_0_20px_-4px_rgba(212,175,55,0.5)]">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-lg font-extrabold tracking-wider text-white leading-none">
                MUDASSAR KITCHEN
              </p>
              <p className="text-[10px] tracking-[0.2em] uppercase text-[#F0D67D]/85 mt-1">
                Internal Staff POS · 2026
              </p>
            </div>
          </div>

          <div className="max-w-lg glass-surface rounded-3xl p-7 border-white/12 bg-black/40">
            <h1 className="font-display text-3xl xl:text-4xl font-extrabold text-white leading-[1.12] tracking-tight">
              Luxury Hospitality &amp; Kitchen Command.
            </h1>
            <p className="mt-3 text-sm text-neutral-300 leading-relaxed">
              Synchronized front desk billing, live kitchen display, rider dispatch, recipe-linked stock control, and executive analytics inside one private workspace.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#F0D67D]/90 tracking-wide">
              <span>Role-Based Access</span>
              <span aria-hidden="true">·</span>
              <span>Live KDS Priority</span>
              <span aria-hidden="true">·</span>
              <span>Delivery Dispatch</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right glassmorphic sign-in panel */}
      <div className="relative z-10 lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-9 h-9 rounded-xl border border-[#D4AF37]/55 bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37]">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-extrabold tracking-wide">
              MUDASSAR KITCHEN
            </span>
          </div>
          <span className="hidden lg:inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400">
            Private Staff Portal
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl glass-surface text-neutral-700 dark:text-neutral-200 hover:border-[#D4AF37]/50 transition-colors cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md mx-auto my-10"
        >
          {accessState === 'unauthorized' || accessState === 'disabled' ? (
            <div className="rounded-3xl glass-surface border-[#E63946]/35 p-7 sm:p-8 shadow-2xl">
              <div className="w-11 h-11 rounded-2xl bg-[#E63946]/14 text-[#E63946] flex items-center justify-center mb-5">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight">
                {accessState === 'disabled' ? 'Account Suspended' : 'Access Restricted'}
              </h2>
              <p className="mt-2.5 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {accessState === 'disabled'
                  ? `Your staff account (${firebaseUser?.email}) has been disabled by the restaurant Owner.`
                  : `Signed in as ${firebaseUser?.email || 'guest'}. This internal POS system does not allow public access. Ask the Owner to invite your Google email in Staff Management.`}
              </p>
              {authError && (
                <p className="mt-3 text-xs text-[#E63946] break-words">{authError}</p>
              )}
              <button
                type="button"
                onClick={() => void logout()}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-black/12 dark:border-white/15 bg-white/50 dark:bg-white/[0.05] py-3 text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out &amp; Switch Account
              </button>
            </div>
          ) : (
            <div className="rounded-3xl glass-surface glow-border-gold p-7 sm:p-8">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9F7A13] dark:text-[#F0D67D] mb-3">
                <Lock className="h-3.5 w-3.5" />
                <span>Authorized Staff Only</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                Sign in to POS
              </h2>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Enter your approved Google account to access billing, dining floor, delivery dispatch, and kitchen operations.
              </p>

              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={signingIn}
                className="mt-7 w-full gold-btn py-3.5 px-5 rounded-xl text-sm font-bold flex items-center justify-center gap-3 transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-60"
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
                <div className="mt-4 rounded-xl border border-[#E63946]/35 bg-[#E63946]/10 px-4 py-3 text-xs text-[#E63946]">
                  {authError}
                </div>
              )}

              <div className="mt-7 pt-5 border-t border-black/[0.08] dark:border-white/[0.09] grid grid-cols-2 gap-4 text-xs text-neutral-500 dark:text-neutral-400">
                <div>
                  <p className="font-bold text-[#0E0F14] dark:text-neutral-200">Security Model</p>
                  <p className="mt-0.5">Owner-invited accounts only.</p>
                </div>
                <div>
                  <p className="font-bold text-[#0E0F14] dark:text-neutral-200">Enforced Roles</p>
                  <p className="mt-0.5">Owner · Manager · Cashier · Kitchen</p>
                </div>
              </div>
            </div>
          )}
        </motion.div>

        <div className="text-[11px] text-neutral-500 flex items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} MUDASSAR KITCHEN</span>
          <span>Cloud Firestore Secured</span>
        </div>
      </div>
    </div>
  );
}
