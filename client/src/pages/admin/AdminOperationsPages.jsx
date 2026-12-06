import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../../services/api';
import { formatINR, formatDateTimeDisplay } from '../../utils/formatters';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDebounce } from '../../hooks/useDebounce';

export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const debouncedQ = useDebounce(q, 300);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get('/admin/users', { params: debouncedQ ? { q: debouncedQ } : {} })
      .then((res) => setUsers(res.data.data.items || []))
      .catch((err) => toast.error(extractApiError(err, 'Unable to load users')))
      .finally(() => setLoading(false));
  }, [debouncedQ]);

  useEffect(() => {
    load();
  }, [load]);

  const updateUser = async (id, patch) => {
    try {
      await api.patch(`/admin/users/${id}`, patch);
      toast.success('User access updated');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Users &amp; Role Management</h1>
        <input
          placeholder="Search name or email..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="input-field w-full sm:w-64"
        />
      </div>

      {loading ? (
        <Skeleton className="h-56" />
      ) : (
        <div className="glass-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-500">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{u.name}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        onChange={(e) => updateUser(u._id, { role: e.target.value })}
                        className="input-field py-1 text-xs w-36"
                      >
                        <option value="customer">Customer</option>
                        <option value="support_agent">Support Agent</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.isActive ? 'CONFIRMED' : 'FAILED'} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => updateUser(u._id, { isActive: !u.isActive })}
                        className="btn-secondary py-1 px-3 text-xs"
                      >
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [failedOnly, setFailedOnly] = useState(false);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const debouncedQ = useDebounce(q, 300);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get('/admin/bookings', {
        params: {
          ...(failedOnly ? { failedOnly: true } : {}),
          ...(debouncedQ ? { q: debouncedQ } : {}),
        },
      })
      .then((res) => setBookings(res.data.data.items || []))
      .catch((err) => toast.error(extractApiError(err, 'Unable to load bookings')))
      .finally(() => setLoading(false));
  }, [failedOnly, debouncedQ]);

  useEffect(() => {
    load();
  }, [load]);

  const triggerRefund = async (bookingId) => {
    try {
      await api.post(`/admin/bookings/${bookingId}/refund`, { reason: 'Admin verified failure refund' });
      toast.success('Refund initiated');
      load();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Bookings &amp; Failure Monitor</h1>
          <p className="text-xs text-slate-500">Official railway confirmations are strictly immutable and provider-sourced.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            placeholder="Ref, PNR, or train no..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="input-field w-48 text-xs"
          />
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={failedOnly} onChange={(e) => setFailedOnly(e.target.checked)} />
            Show Failed / Pending Only
          </label>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-56" />
      ) : (
        <div className="glass-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Train / Route</th>
                <th className="px-4 py-3">PNR</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-xs text-slate-500">
                    No matching bookings found.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b._id}>
                    <td className="px-4 py-3 font-mono text-xs">{b.bookingReference}</td>
                    <td className="px-4 py-3 text-xs">{b.userId?.email || '-'}</td>
                    <td className="px-4 py-3 text-xs">
                      {b.trainNumber} ({b.fromStation.code}→{b.toStation.code})
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{b.pnr || '-'}</td>
                    <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                    <td className="px-4 py-3 font-mono font-bold">{formatINR(b.fareBreakdown?.totalPayable)}</td>
                    <td className="px-4 py-3">
                      {['FAILED', 'BOOKING_IN_PROGRESS', 'CANCELLED'].includes(b.status) && (
                        <button type="button" onClick={() => triggerRefund(b._id)} className="btn-secondary py-1 px-2.5 text-xs">
                          Issue Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminPaymentsPage() {
  const [tab, setTab] = useState('payments');
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.get('/admin/payments'), api.get('/admin/refunds')])
      .then(([pRes, rRes]) => {
        setPayments(pRes.data.data.items || []);
        setRefunds(rRes.data.data.items || []);
      })
      .catch((err) => toast.error(extractApiError(err, 'Failed to load payment records')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Payments &amp; Refunds</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('payments')} className={tab === 'payments' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>
            Payments ({payments.length})
          </button>
          <button type="button" onClick={() => setTab('refunds')} className={tab === 'refunds' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>
            Refunds ({refunds.length})
          </button>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-56" />
      ) : (
        <div className="glass-card overflow-x-auto">
          {tab === 'payments' ? (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Receipt</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-500">
                      No payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p._id}>
                      <td className="px-4 py-3 font-mono text-xs">{p.receiptNumber}</td>
                      <td className="px-4 py-3 text-xs">{p.userId?.email}</td>
                      <td className="px-4 py-3 font-mono text-xs">{p.razorpayOrderId}</td>
                      <td className="px-4 py-3 font-mono font-bold">{formatINR(p.amountPaise / 100)}</td>
                      <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDateTimeDisplay(p.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Refund Ref</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {refunds.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-slate-500">
                      No refunds recorded yet.
                    </td>
                  </tr>
                ) : (
                  refunds.map((r) => (
                    <tr key={r._id}>
                      <td className="px-4 py-3 font-mono text-xs">{r.refundReference}</td>
                      <td className="px-4 py-3 text-xs">{r.userId?.email}</td>
                      <td className="px-4 py-3 font-mono font-bold">{formatINR(r.amountPaise / 100)}</td>
                      <td className="px-4 py-3 text-xs">{r.reason}</td>
                      <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
