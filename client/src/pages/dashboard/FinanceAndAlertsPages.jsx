import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CreditCard, RotateCcw, Bell, CheckCheck } from 'lucide-react';
import { api } from '../../services/api';
import { formatINR, formatDateTimeDisplay } from '../../utils/formatters';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { fetchNotifications, markLocalRead, markAllLocalRead } from '../../store/notificationSlice';

export function PaymentsHistoryPage() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    api.get('/payments/history').then((res) => setItems(res.data.data.items || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Payment History &amp; Receipts</h1>
      {items.length === 0 ? (
        <EmptyState icon={CreditCard} title="No payments yet" description="Completed and pending Razorpay transactions will appear here." />
      ) : (
        <div className="glass-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Order / Payment ID</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.receiptNumber}</td>
                  <td className="px-4 py-3">{p.bookingId?.bookingReference || '-'}</td>
                  <td className="px-4 py-3 font-mono text-xs">{p.razorpayPaymentId || p.razorpayOrderId}</td>
                  <td className="px-4 py-3 font-mono font-bold">{formatINR(p.amountPaise / 100)}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTimeDisplay(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function RefundsPage() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    api.get('/payments/refunds').then((res) => setItems(res.data.data.items || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Refunds Tracker</h1>
      {items.length === 0 ? (
        <EmptyState icon={RotateCcw} title="No refunds" description="Automatic failure refunds and cancellation refunds appear here." />
      ) : (
        <div className="space-y-3">
          {items.map((r) => (
            <div key={r._id} className="glass-card p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-xs font-bold text-cyanx-500">{r.refundReference}</div>
                <div className="font-semibold text-sm">{r.reason}</div>
                <div className="text-xs text-slate-500">
                  Booking: {r.bookingId?.bookingReference || '-'} • {formatDateTimeDisplay(r.createdAt)}
                </div>
              </div>
              <div className="text-right space-y-1">
                <div className="font-mono font-bold text-base">{formatINR(r.amountPaise / 100)}</div>
                <StatusBadge status={r.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const dispatch = useDispatch();
  const { items } = useSelector((s) => s.notifications);

  useEffect(() => {
    dispatch(fetchNotifications());
  }, [dispatch]);

  const handleMarkAll = async () => {
    await api.patch('/notifications/read-all');
    dispatch(markAllLocalRead());
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Notifications</h1>
        {items.length > 0 && (
          <button type="button" onClick={handleMarkAll} className="btn-secondary text-xs">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" description="Real-time booking, payment, and PNR alerts appear here." />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n._id}
              onClick={async () => {
                if (!n.isRead) {
                  await api.patch(`/notifications/${n._id}/read`);
                  dispatch(markLocalRead(n._id));
                }
              }}
              className={`glass-card p-4 cursor-pointer transition ${
                n.isRead ? 'opacity-75' : 'border-l-4 border-l-cyanx-500'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{n.title}</span>
                <span className="text-xs text-slate-400">{formatDateTimeDisplay(n.createdAt)}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
