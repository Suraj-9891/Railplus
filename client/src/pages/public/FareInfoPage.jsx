import { useState } from 'react';
import { Calculator, Clock, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../../services/api';
import { formatINR, TRAVEL_CLASSES, QUOTAS, getTomorrowIso } from '../../utils/formatters';
import { PageTransition } from '../../components/motion/MotionPrimitives';

export function FareInfoPage() {
  const [form, setForm] = useState({
    trainNo: '12951',
    from: 'NDLS',
    to: 'BCT',
    date: getTomorrowIso(),
    travelClass: '3A',
    quota: 'TQ',
  });
  const [fareData, setFareData] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.get('/rail/fare', { params: form });
      setFareData(res.data.data);
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to calculate fare'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="space-y-2">
        <span className="section-pill">Official Rules &amp; Calculator</span>
        <h1 className="font-display text-3xl font-bold text-navy-900 dark:text-white">
          Tatkal Booking Rules &amp; Live Fare Enquiry
        </h1>
        <p className="text-slate-600 dark:text-slate-400">
          Transparent fare lookup via RailKit plus official Indian Railways Tatkal timings and service fee disclosure.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="glass-card p-6 space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyanx-500/15 text-cyanx-500">
            <Clock className="h-5 w-5" />
          </div>
          <h3 className="font-display font-bold">AC Tatkal: 10:00 AM IST</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Opens 1 day prior to train origin departure for 1A, 2A, 3A, 3E, CC, and EC classes.
          </p>
        </div>
        <div className="glass-card p-6 space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-royal-600/15 text-royal-600 dark:text-cyanx-400">
            <Clock className="h-5 w-5" />
          </div>
          <h3 className="font-display font-bold">Non-AC Tatkal: 11:00 AM IST</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Opens 1 day prior to train origin departure for Sleeper (SL) and Second Sitting (2S).
          </p>
        </div>
        <div className="glass-card p-6 space-y-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h3 className="font-display font-bold">Cancellation &amp; Limit</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Max 4 passengers per Tatkal PNR. Confirmed Tatkal tickets are non-refundable on voluntary cancellation.
          </p>
        </div>
      </div>

      <div className="glass-card p-6 space-y-6">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold">
          <Calculator className="h-5 w-5 text-cyanx-500" /> Live Fare Calculator
        </h2>
        <form onSubmit={handleLookup} className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-6 items-end">
          <div>
            <label className="text-xs font-semibold text-slate-500">Train No</label>
            <input
              value={form.trainNo}
              onChange={(e) => setForm({ ...form, trainNo: e.target.value })}
              className="input-field mt-1"
              maxLength={5}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">From Code</label>
            <input
              value={form.from}
              onChange={(e) => setForm({ ...form, from: e.target.value.toUpperCase() })}
              className="input-field mt-1 uppercase"
              maxLength={5}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">To Code</label>
            <input
              value={form.to}
              onChange={(e) => setForm({ ...form, to: e.target.value.toUpperCase() })}
              className="input-field mt-1 uppercase"
              maxLength={5}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Class / Quota</label>
            <div className="flex gap-2 mt-1">
              <select
                value={form.travelClass}
                onChange={(e) => setForm({ ...form, travelClass: e.target.value })}
                className="input-field"
              >
                {TRAVEL_CLASSES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code}</option>
                ))}
              </select>
              <select
                value={form.quota}
                onChange={(e) => setForm({ ...form, quota: e.target.value })}
                className="input-field"
              >
                {QUOTAS.map((q) => (
                  <option key={q.code} value={q.code}>{q.code}</option>
                ))}
              </select>
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Fetching...' : 'Get Fare'}
          </button>
        </form>

        {fareData?.fare && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-navy-800/50 p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div><span className="text-slate-500 block text-xs">Base Fare</span><strong>{formatINR(fareData.fare.baseFare)}</strong></div>
            <div><span className="text-slate-500 block text-xs">Reservation + SF</span><strong>{formatINR(fareData.fare.reservation + fareData.fare.superfast)}</strong></div>
            <div><span className="text-slate-500 block text-xs">Tatkal / Dynamic</span><strong>{formatINR(fareData.fare.tatkalFare + fareData.fare.dynamicFare)}</strong></div>
            <div><span className="text-slate-500 block text-xs">Railway Ticket Total</span><strong className="text-royal-600 dark:text-cyanx-400">{formatINR(fareData.fare.totalFare)}</strong></div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
