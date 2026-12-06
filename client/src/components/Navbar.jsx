import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AnimatePresence, motion } from 'framer-motion';
import {
  TrainFront,
  Menu,
  X,
  Bell,
  Sun,
  Moon,
  LayoutDashboard,
  Shield,
  LogOut,
  Search,
  SearchCheck,
  Calculator,
  HelpCircle,
  LifeBuoy,
  Sparkles,
  Download,
} from 'lucide-react';
import { toggleTheme } from '../store/uiSlice';
import { logoutUser } from '../store/authSlice';
import { usePWA } from '../context/PWAContext';
import { PWABanners } from './pwa/PWABanners';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);
  const { unreadCount } = useSelector((s) => s.notifications);
  const { theme, publicConfig } = useSelector((s) => s.ui);
  const { isInstalled, isInstallable, promptInstall } = usePWA();

  const handleLogout = async () => {
    await dispatch(logoutUser());
    setMobileOpen(false);
    navigate('/');
  };

  const navLinks = [
    { to: '/trains', label: 'Search Trains', icon: Search },
    { to: '/pnr-status', label: 'PNR Status', icon: SearchCheck },
    { to: '/fare-info', label: 'Tatkal & Fares', icon: Calculator },
    { to: '/how-it-works', label: 'How It Works', icon: Sparkles },
    { to: '/faq', label: 'FAQ', icon: HelpCircle },
    { to: '/contact', label: 'Support', icon: LifeBuoy },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/85 backdrop-blur-2xl dark:border-slate-800/80 dark:bg-navy-950/85">
      <PWABanners />
      {(publicConfig?.maintenanceMode || publicConfig?.bannerAnnouncement) && (
        <div
          role="status"
          className="border-b border-cyanx-500/25 bg-navy-900 px-3 py-1.5 text-center text-[11px] font-medium text-cyanx-200"
        >
          {publicConfig?.maintenanceMode
            ? 'Scheduled maintenance active — read-only features remain available.'
            : publicConfig?.bannerAnnouncement}
        </div>
      )}
      {publicConfig?.bookingProviderMode === 'sandbox' && (
        <div className="border-b border-amber-500/25 bg-gradient-to-r from-amber-500/10 via-amber-500/15 to-amber-500/10 px-3 py-1 text-center text-[11px] font-medium text-amber-800 dark:text-amber-300">
          Sandbox Booking Mode Active — Live railway telemetry via RailKit; test reservations clearly marked sandbox.
        </div>
      )}

      <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 via-royal-600 to-cyanx-500 text-white shadow-md shadow-royal-600/25 group-hover:scale-105 transition-transform">
            <TrainFront className="h-5 w-5" />
          </div>
          <div className="flex items-center">
            <span className="font-display text-lg font-extrabold tracking-tight text-navy-900 dark:text-white">
              Rail<span className="text-cyanx-500">Pulse</span>
            </span>
            <span className="ml-1.5 hidden rounded-md border border-royal-600/20 bg-royal-600/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-royal-600 sm:inline-block dark:border-cyanx-500/30 dark:bg-cyanx-500/15 dark:text-cyanx-300">
              Tatkal
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-royal-600/10 text-royal-600 font-semibold dark:bg-cyanx-500/15 dark:text-cyanx-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-navy-800/80 dark:hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {!isInstalled && (
            <button
              type="button"
              onClick={promptInstall}
              aria-label="Install RailPulse App"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-all ${
                isInstallable
                  ? 'border-cyanx-500/40 bg-cyanx-500/15 text-royal-700 dark:text-cyanx-300 hover:bg-cyanx-500/25'
                  : 'border-slate-200/90 bg-white/70 text-slate-600 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-navy-900 dark:text-slate-300'
              }`}
            >
              <Download className="h-3.5 w-3.5 text-cyanx-500" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => dispatch(toggleTheme())}
            aria-label="Toggle color theme"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/70 text-slate-600 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-navy-900 dark:text-slate-300 dark:hover:bg-navy-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <Link
                to="/dashboard/notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/70 text-slate-600 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-navy-900 dark:text-slate-300 dark:hover:bg-navy-800 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-cyanx-500 px-1 text-[10px] font-bold text-white shadow">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              <Link
                to={user.role === 'admin' ? '/admin' : '/dashboard'}
                className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-navy-800 dark:bg-royal-600 dark:hover:bg-royal-700 transition-colors"
              >
                {user.role === 'admin' ? (
                  <>
                    <Shield className="h-3.5 w-3.5 text-cyanx-400" /> Admin Console
                  </>
                ) : (
                  <>
                    <LayoutDashboard className="h-3.5 w-3.5 text-cyanx-400" />
                    <span className="max-w-[100px] truncate">{user.name?.split(' ')[0] || 'Dashboard'}</span>
                  </>
                )}
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 transition-colors"
                aria-label="Logout"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link to="/login" className="btn-secondary min-h-[38px] py-1.5 text-xs">
                Sign In
              </Link>
              <Link to="/register" className="btn-primary min-h-[38px] py-1.5 text-xs">
                Get Started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/70 lg:hidden dark:border-slate-700 dark:bg-navy-900"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-4 lg:hidden dark:border-slate-800 dark:bg-navy-900/95 space-y-1.5"
          >
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-navy-800"
              >
                <item.icon className="h-4 w-4 text-cyanx-500" />
                {item.label}
              </Link>
            ))}
            <div className="border-t border-slate-200 pt-3 mt-2 dark:border-slate-800 flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={user.role === 'admin' ? '/admin' : '/dashboard'}
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary w-full"
                  >
                    Open {user.role === 'admin' ? 'Admin Console' : 'Dashboard'}
                  </Link>
                  <button type="button" onClick={handleLogout} className="btn-secondary w-full">
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                    Sign In
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    Create Free Account
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
