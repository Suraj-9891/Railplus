import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, CalendarClock, CheckCircle2, XCircle, CreditCard, ArrowRight } from 'lucide-react';
import { api } from '../../services/api';
import { formatINR, formatDateDisplay } from '../../utils/formatters';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
  InteractiveCard,
} from '../../components/motion/MotionPrimitives';

export function DashboardOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/users/dashboard')
      .then((res) => setData(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  const stats = data?.stats || {};
  const widgets = [
    {
      label: 'Total Bookings',
      value: stats.totalBookings ?? 0,
      icon: Ticket,
      badgeCls: 'from-royal-600 to-blue-500 text-white',
    },
    {
      label: 'Upcoming',
      value: stats.upcomingJourneys ?? 0,
      icon: CalendarClock,
      badgeCls: 'from-cyanx-500 to-sky-500 text-white',
    },
    {
      label: 'Confirmed',
      value: stats.completedJourneys ?? 0,
      icon: CheckCircle2,
      badgeCls: 'from-emerald-600 to-teal-500 text-white',
    },
    {
      label: 'Cancelled',
      value: stats.cancelledBookings ?? 0,
      icon: XCircle,
      badgeCls: 'from-rose-600 to-orange-500 text-white',
    },
  ];

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="section-pill">Traveler Hub</span>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-navy-900 dark:text-white">
            Traveler Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Manage upcoming Tatkal journeys, PNR status, and transactions
          </p>
        </div>
        <Link to="/trains" className="btn-primary text-xs">
          New Train Search <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* 4 KPI Widgets (2x2 on mobile for native app grid feel) */}
      <StaggerContainer className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {widgets.map((w) => (
          <StaggerItem key={w.label}>
            <InteractiveCard className="glass-card p-4 sm:p-5 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {w.label}
                </div>
                <div className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-navy-900 dark:text-white tabular-nums">
                  {w.value}
                </div>
              </div>
              <div
                className={`flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-md ${w.badgeCls}`}
              >
                <w.icon className="h-5 w-5" />
              </div>
            </InteractiveCard>
          </StaggerItem>
        ))}
      </StaggerContainer>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Recent Bookings</h2>
            <Link to="/dashboard/bookings" className="text-xs font-semibold text-royal-600 dark:text-cyanx-400 hover:underline">
              View All
            </Link>
          </div>
          {(data?.recentBookings || []).length === 0 ? (
            <p className="text-sm text-slate-500">No bookings yet. Start a train search to book.</p>
          ) : (
            <div className="space-y-3">
              {data.recentBookings.map((b) => (
                <Link
                  key={b._id}
                  to={`/dashboard/bookings/${b._id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 p-3 hover:border-cyanx-500/40 hover:bg-slate-50 dark:hover:bg-navy-800/50 transition"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-sm truncate">{b.trainNumber} • {b.trainName}</div>
                    <div className="text-xs text-slate-500">
                      {b.fromStation.code} → {b.toStation.code} | {b.journeyDate}
                    </div>
                  </div>
                  <StatusBadge status={b.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <CreditCard className="h-4 w-4 text-cyanx-500" /> Recent Transactions
            </h2>
            <Link to="/dashboard/payments" className="text-xs font-semibold text-royal-600 dark:text-cyanx-400 hover:underline">
              All Payments
            </Link>
          </div>
          {(data?.recentTransactions || []).length === 0 ? (
            <p className="text-sm text-slate-500">No payment transactions recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {data.recentTransactions.map((tx) => (
                <div
                  key={tx._id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 p-3 text-sm"
                >
                  <div>
                    <div className="font-mono text-xs font-semibold">{tx.receiptNumber}</div>
                    <div className="text-xs text-slate-500">{formatDateDisplay(tx.createdAt)}</div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="font-mono font-bold">{formatINR(tx.amountPaise / 100)}</div>
                    <StatusBadge status={tx.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
