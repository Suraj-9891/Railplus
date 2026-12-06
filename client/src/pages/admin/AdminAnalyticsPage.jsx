import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { Users, Ticket, CheckCircle2, AlertTriangle, IndianRupee, Percent } from 'lucide-react';
import { api } from '../../services/api';
import { formatINR } from '../../utils/formatters';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
  InteractiveCard,
} from '../../components/motion/MotionPrimitives';

export function AdminAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/analytics')
      .then((res) => setData(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  const k = data?.kpis || {};
  const cards = [
    { label: 'Total Users', value: k.totalUsers ?? 0, icon: Users, accent: 'from-royal-600 to-blue-500' },
    { label: 'Total Bookings', value: k.totalBookings ?? 0, icon: Ticket, accent: 'from-cyanx-500 to-sky-500' },
    { label: 'Successful', value: k.successfulBookings ?? 0, icon: CheckCircle2, accent: 'from-emerald-600 to-teal-500' },
    { label: 'Failed / Refunded', value: k.failedBookings ?? 0, icon: AlertTriangle, accent: 'from-rose-600 to-orange-500' },
    { label: 'Total Revenue', value: formatINR(k.totalRevenue), icon: IndianRupee, accent: 'from-indigo-600 to-royal-600' },
    { label: 'Service Fees', value: formatINR(k.platformServiceFees), icon: Percent, accent: 'from-cyanx-600 to-teal-500' },
  ];

  return (
    <PageTransition className="space-y-6">
      <div>
        <span className="section-pill">Admin Telemetry</span>
        <h1 className="mt-1.5 font-display text-2xl font-bold text-navy-900 dark:text-white">
          Platform Analytics &amp; Revenue
        </h1>
        <p className="text-sm text-slate-500">Live operational telemetry across bookings, fees, and users</p>
      </div>

      <StaggerContainer className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
        {cards.map((c) => (
          <StaggerItem key={c.label}>
            <InteractiveCard className="glass-card p-4 sm:p-5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">{c.label}</div>
                <div className="mt-1 font-display text-xl sm:text-2xl font-extrabold tabular-nums truncate">{c.value}</div>
              </div>
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow ${c.accent}`}>
                <c.icon className="h-5 w-5" />
              </div>
            </InteractiveCard>
          </StaggerItem>
        ))}
      </StaggerContainer>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm">Daily Revenue &amp; Service Fees (INR)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.dailySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#1D4ED8" fill="#1D4ED8" fillOpacity={0.2} name="Revenue" />
                <Area type="monotone" dataKey="serviceFees" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.3} name="Service Fees" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm">Booking Status Distribution</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.statusBreakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#06B6D4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
