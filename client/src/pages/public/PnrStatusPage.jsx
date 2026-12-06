import { useState } from 'react';
import { SearchCheck, TrainFront, AlertCircle } from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { PageTransition } from '../../components/motion/MotionPrimitives';

export function PnrStatusPage() {
  const [pnr, setPnr] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCheck = async (e) => {
    e.preventDefault();
    const clean = pnr.replace(/\D/g, '');
    if (clean.length !== 10) {
      setError('Please enter a valid 10-digit PNR number');
      return;
    }
    setLoading(true);
    setError('');
    setData(null);
    try {
      const res = await api.get(`/rail/pnr/${clean}`);
      setData(res.data.data.pnrStatus);
    } catch (err) {
      setError(extractApiError(err, 'Unable to fetch PNR status'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="space-y-1.5">
        <span className="section-pill">Live RailKit Lookup</span>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">
          Live PNR Status Tracker
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Real-time passenger coach, berth, and chart status via RailKit API
        </p>
      </div>

      <form onSubmit={handleCheck} className="glass-card p-4 sm:p-5 flex flex-col sm:flex-row gap-3">
        <input
          value={pnr}
          onChange={(e) => setPnr(e.target.value)}
          maxLength={10}
          placeholder="Enter 10-digit PNR number (e.g. 5827194603)"
          className="input-field font-mono text-base tracking-wider flex-1"
          aria-label="10-digit PNR number"
        />
        <button type="submit" disabled={loading} className="btn-primary shrink-0">
          <SearchCheck className="h-4 w-4" />
          {loading ? 'Checking...' : 'Check PNR Status'}
        </button>
      </form>

      {error && (
        <div className="glass-card border-rose-300 p-4 flex items-start gap-2.5 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <div className="glass-card overflow-hidden">
          <div className="bg-gradient-to-r from-navy-900 to-royal-700 p-5 sm:p-6 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                <TrainFront className="h-5 w-5 text-cyanx-300" />
              </div>
              <div>
                <div className="font-mono text-xs text-cyanx-300">PNR: {data.pnr}</div>
                <h2 className="font-display text-lg font-bold">
                  {data.train?.name} ({data.train?.number})
                </h2>
              </div>
            </div>
            <StatusBadge
              status={data.chart?.status?.includes('Prepared') ? 'CONFIRMED' : 'BOOKING_IN_PROGRESS'}
            />
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div><span className="text-xs text-slate-500 block">From</span><strong>{data.journey?.source?.name} ({data.journey?.source?.code})</strong></div>
              <div><span className="text-xs text-slate-500 block">To</span><strong>{data.journey?.destination?.name} ({data.journey?.destination?.code})</strong></div>
              <div><span className="text-xs text-slate-500 block">Class / Quota</span><strong>{data.journey?.class} / {data.journey?.quota}</strong></div>
              <div><span className="text-xs text-slate-500 block">Chart Status</span><strong>{data.chart?.status}</strong></div>
            </div>

            <div className="space-y-2.5 sm:hidden">
              {(data.passengers || []).map((p, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-xs space-y-1">
                  <div className="font-semibold">{p.serialNumber || `Passenger ${idx + 1}`}</div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Booking: <span className="font-mono">{p.booking?.details}</span></span>
                    <span className="font-mono font-bold text-royal-600 dark:text-cyanx-400">{p.current?.details}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-navy-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Passenger</th>
                    <th className="px-4 py-2.5">Booking Status</th>
                    <th className="px-4 py-2.5">Current Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data.passengers || []).map((p, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-3 font-medium">{p.serialNumber || `Passenger ${idx + 1}`}</td>
                      <td className="px-4 py-3 font-mono">{p.booking?.details}</td>
                      <td className="px-4 py-3 font-mono font-bold text-royal-600 dark:text-cyanx-400">
                        {p.current?.details}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
