import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Users,
  Ticket,
  CreditCard,
  Activity,
  LifeBuoy,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Analytics Overview', icon: BarChart3, end: true },
  { to: '/admin/users', label: 'Users & RBAC', icon: Users },
  { to: '/admin/bookings', label: 'Bookings & Failures', icon: Ticket },
  { to: '/admin/payments', label: 'Payments & Refunds', icon: CreditCard },
  { to: '/admin/api-health', label: 'API Health & Stats', icon: Activity },
  { to: '/admin/support', label: 'Support Desk', icon: LifeBuoy },
  { to: '/admin/settings', label: 'Settings & Audit Logs', icon: Settings },
];

export function AdminLayout() {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-navy-950">
      <Navbar />

      {/* Mobile Admin Quick Navigation Strip */}
      <div className="border-b border-slate-200/80 bg-navy-900 text-slate-200 lg:hidden">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 py-2.5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-navy-800 px-3 py-1.5 text-xs font-semibold text-cyanx-300 border border-slate-700"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Menu
          </button>
          {ADMIN_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-gradient-to-r from-royal-600 to-cyanx-500 text-white'
                    : 'bg-navy-800/80 text-slate-300'
                }`
              }
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </NavLink>
          ))}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <AnimatePresence>
          {open && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/55 backdrop-blur-sm"
                onClick={() => setOpen(false)}
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                className="relative z-10 w-72 bg-navy-900 p-4 text-slate-200 overflow-y-auto shadow-2xl"
              >
                <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
                  <span className="font-display font-bold text-white">Admin Console</span>
                  <button type="button" onClick={() => setOpen(false)} aria-label="Close admin menu">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="space-y-1">
                  {ADMIN_LINKS.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                          isActive ? 'bg-gradient-to-r from-royal-600 to-cyanx-500 text-white' : 'text-slate-300 hover:bg-navy-800'
                        }`
                      }
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </NavLink>
                  ))}
                </nav>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-24 rounded-2xl border border-slate-800 bg-navy-900 p-3 text-slate-200 shadow-xl space-y-1">
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Confirmations are read-only</span>
            </div>
            {ADMIN_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-gradient-to-r from-royal-600 to-cyanx-500 text-white shadow-md'
                      : 'text-slate-300 hover:bg-navy-800'
                  }`
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            ))}
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
