import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Home, Search, SearchCheck, Ticket, User } from 'lucide-react';
import { motion } from 'framer-motion';

export function MobileBottomNav() {
  const { user } = useSelector((s) => s.auth);

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/trains', label: 'Trains', icon: Search },
    { to: '/pnr-status', label: 'PNR', icon: SearchCheck },
    {
      to: user ? '/dashboard/bookings' : '/login',
      label: 'Trips',
      icon: Ticket,
    },
    {
      to: user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/login',
      label: user ? 'Account' : 'Sign In',
      icon: User,
      end: Boolean(user),
    },
  ];

  return (
    <nav
      aria-label="Mobile app navigation"
      className="fixed bottom-0 inset-x-0 z-50 border-t border-slate-200/80 bg-white/95 backdrop-blur-2xl shadow-nav-mobile md:hidden dark:border-slate-800 dark:bg-navy-900/95 pb-safe"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 px-1 pt-1.5">
        {items.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                isActive
                  ? 'text-royal-600 dark:text-cyanx-400'
                  : 'text-slate-500 hover:text-navy-900 dark:text-slate-400 dark:hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="mobileBottomTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-2 top-0.5 h-0.5 rounded-full bg-gradient-to-r from-royal-600 to-cyanx-500"
                  />
                )}
                <item.icon className={`h-5 w-5 transition-transform ${isActive ? 'scale-110' : ''}`} />
                <span className="truncate">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
