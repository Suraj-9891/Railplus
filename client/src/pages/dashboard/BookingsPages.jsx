import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { RefreshCw, XCircle, Ticket, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { api, extractApiError } from '../../services/api';
import { formatINR, formatDateTimeDisplay } from '../../utils/formatters';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';

export function MyBookingsPage({ view = 'all', title = 'My Bookings' }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/bookings', { params: view !== 'all' ? { view } : {} })
      .then((res) => setBookings(res.data.data.items || []))
      .catch((err) => toast.error(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [view]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-navy-900 dark:text-white">{title}</h1>
        <Link to="/trains" className="btn-primary text-xs">
          Book New Ticket
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={`No ${title.toLowerCase()} found`}
          description="Your bookings will appear here once created."
          action={<Link to="/trains" className="btn-primary text-xs">Search Trains</Link>}
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b._id} className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-royal-600 dark:text-cyanx-400">
                    {b.bookingReference}
                  </span>
                  {b.providerMode === 'sandbox' && (
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      SANDBOX
                    </span>
                  )}
                  <StatusBadge status={b.status} />
                </div>
                <h3 className="font-display font-bold text-base">
                  {b.trainNumber} — {b.trainName}
                </h3>
                <p className="text-xs text-slate-500">
                  {b.fromStation.code} → {b.toStation.code} • Date: {b.journeyDate} • Class {b.travelClass} ({b.quota}) •{' '}
                  {b.passengers.length} Passenger(s)
                </p>
                {b.pnr && <div className="font-mono text-xs font-semibold">PNR: {b.pnr}</div>}
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="font-mono text-base font-bold">{formatINR(b.fareBreakdown?.totalPayable)}</div>
                  <div className="text-[11px] text-slate-500">{formatDateTimeDisplay(b.createdAt)}</div>
                </div>
                <Link to={`/dashboard/bookings/${b._id}`} className="btn-secondary text-xs">
                  Details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function BookingDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get(`/bookings/${id}`)
      .then((res) => setData(res.data.data))
      .catch((err) => toast.error(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSync = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/bookings/${id}/sync`);
      setData((prev) => ({ ...prev, ...res.data.data }));
      toast.success('Booking & PNR status refreshed');
    } catch (err) {
      toast.error(extractApiError(err, 'Sync failed'));
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    const confirm = await Swal.fire({
      title: 'Cancel Booking?',
      text: 'Per Indian Railways policy, confirmed Tatkal tickets have zero voluntary refund. RAC/WL/General follow standard deductions.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Confirm Cancellation',
    });
    if (!confirm.isConfirmed) return;

    setBusy(true);
    try {
      const res = await api.post(`/bookings/${id}/cancel`, { reason: 'User requested cancellation' });
      toast.success(res.data.data.policyNote || 'Booking cancelled');
      load();
    } catch (err) {
      toast.error(extractApiError(err, 'Cancellation failed'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Skeleton className="h-72" />;
  const b = data?.booking;
  if (!b) return <EmptyState title="Booking not found" />;

  const canCancel = !['CANCELLED', 'REFUNDED', 'FAILED'].includes(b.status);

  return (
    <div className="space-y-6">
      {b.providerMode === 'sandbox' && (
        <div className="rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs font-bold text-amber-800 dark:text-amber-200">
          SANDBOX TEST BOOKING — THIS IS NOT AN OFFICIAL IRCTC TICKET
        </div>
      )}

      <div className="glass-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <div className="font-mono text-xs text-slate-500">Ref: {b.bookingReference}</div>
            <h1 className="font-display text-2xl font-bold">
              {b.trainNumber} — {b.trainName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {b.fromStation.name} ({b.fromStation.code}) → {b.toStation.name} ({b.toStation.code}) • {b.journeyDate}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={b.status} />
            <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
            <button type="button" disabled={busy} onClick={handleSync} className="btn-secondary text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Sync Status
            </button>
            {canCancel && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <XCircle className="h-3.5 w-3.5" /> Cancel Ticket
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div><span className="text-xs text-slate-500 block">PNR</span><strong className="font-mono">{b.pnr || 'Pending'}</strong></div>
          <div><span className="text-xs text-slate-500 block">Class / Quota</span><strong>{b.travelClass} / {b.quota}</strong></div>
          <div><span className="text-xs text-slate-500 block">Chart Status</span><strong>{b.chartStatus}</strong></div>
          <div><span className="text-xs text-slate-500 block">Total Paid</span><strong className="text-royal-600 dark:text-cyanx-400">{formatINR(b.fareBreakdown.totalPayable)}</strong></div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Passenger</th>
                <th className="px-4 py-2.5">Age / Gender</th>
                <th className="px-4 py-2.5">Govt ID</th>
                <th className="px-4 py-2.5">Booking Status</th>
                <th className="px-4 py-2.5">Current Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {b.passengers.map((p, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-3 font-medium">{p.fullName}</td>
                  <td className="px-4 py-3">{p.age} / {p.gender}</td>
                  <td className="px-4 py-3 font-mono text-xs">{p.idNumberMasked || 'Not provided'}</td>
                  <td className="px-4 py-3 font-mono">{p.bookingStatus}</td>
                  <td className="px-4 py-3 font-mono font-bold text-royal-600 dark:text-cyanx-400">{p.currentStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Status Timeline</h3>
          <div className="space-y-2 text-xs">
            {(b.statusHistory || []).map((ev, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-navy-800/60 px-3 py-2">
                <span><strong>{ev.status}</strong> — {ev.note}</span>
                <span className="text-slate-400">{formatDateTimeDisplay(ev.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
