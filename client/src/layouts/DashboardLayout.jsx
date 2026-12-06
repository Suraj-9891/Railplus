import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  Ticket,
  CalendarClock,
  History,
  SearchCheck,
  Users,
  Route,
  CreditCard,
  RotateCcw,
  Bell,
  UserCog,
  LifeBuoy,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { MobileBottomNav } from '../components/MobileBottomNav';

const SIDEBAR_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/bookings', label: 'My Bookings', icon: Ticket },
  { to: '/dashboard/upcoming', label: 'Upcoming Journeys', icon: CalendarClock },
  { to: '/dashboard/history', label: 'Booking History', icon: History },
  { to: '/dashboard/pnr', label: 'PNR Status', icon: SearchCheck },
  { to: '/dashboard/passengers', label: 'Saved Passengers', icon: Users },
  { to: '/dashboard/routes', label: 'Saved Routes', icon: Route },
  { to: '/dashboard/payments', label: 'Payments', icon: CreditCard },
  { to: '/dashboard/refunds', label: 'Refunds', icon: RotateCcw },
  { to: '/dashboard/notifications', label: 'Notifications', icon: Bell },
  { to: '/dashboard/profile', label: 'Profile Settings', icon: UserCog },
  { to: '/dashboard/support', label: 'Help & Support', icon: LifeBuoy },
];

export function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-navy-950 pb-20 md:pb-0">
      <Navbar />

      {/* Mobile Native Horizontal App Pill Strip */}
      <div className="border-b border-slate-200/80 bg-white/85 backdrop-blur-lg lg:hidden dark:border-slate-800 dark:bg-navy-900/85">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 py-2.5">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-cyanx-500" /> All Sections
          </button>
          {SIDEBAR_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-gradient-to-r from-royal-600 to-cyanx-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 dark:bg-navy-800/80 dark:text-slate-300'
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
          {sidebarOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/55 backdrop-blur-sm"
                onClick={() => setSidebarOpen(false)}
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                className="relative z-10 w-72 bg-white p-4 dark:bg-navy-900 overflow-y-auto shadow-2xl"
              >
                <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                  <span className="font-display font-bold text-navy-900 dark:text-white">Traveler Menu</span>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Close sidebar"
                    className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-navy-800"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="space-y-1">
                  {SIDEBAR_ITEMS.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-gradient-to-r from-royal-600 to-cyanx-500 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'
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

        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="glass-card sticky top-24 p-3 space-y-1">
            {SIDEBAR_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-royal-600 to-cyanx-500 text-white shadow-md shadow-royal-600/20'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800/80'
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

      <MobileBottomNav />
    </div>
  );
}
