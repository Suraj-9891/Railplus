import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AnimatePresence, motion } from 'framer-motion';
import {
  SlidersHorizontal,
  Clock,
  TrainFront,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Info,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../../services/api';
import { TrainSearchWidget } from '../../components/TrainSearchWidget';
import { TrainCardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageTransition } from '../../components/motion/MotionPrimitives';
import { setSearchParams as setReduxSearch, setSelectedTrainForBooking } from '../../store/searchSlice';
import { formatINR, RUNNING_DAY_LABELS, TRAVEL_CLASSES } from '../../utils/formatters';

export function TrainSearchPage() {
  const [urlParams, setUrlParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const railkitConfigured = useSelector((s) => s.ui.publicConfig?.railkitConfigured);

  const from = urlParams.get('from') || 'NDLS';
  const fromName = urlParams.get('fromName') || from;
  const to = urlParams.get('to') || 'BCT';
  const toName = urlParams.get('toName') || to;
  const date = urlParams.get('date') || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const selectedClass = urlParams.get('class') || '3A';
  const selectedQuota = urlParams.get('quota') || 'TQ';

  const [trains, setTrains] = useState([]);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [availabilityMap, setAvailabilityMap] = useState({});
  const [checkingAvailKey, setCheckingAvailKey] = useState('');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Filters
  const [depSlot, setDepSlot] = useState('ALL');
  const [arrSlot, setArrSlot] = useState('ALL');
  const [trainTypeFilter, setTrainTypeFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [maxFare, setMaxFare] = useState(10000);
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  useEffect(() => {
    dispatch(
      setReduxSearch({
        fromStation: { code: from, name: fromName },
        toStation: { code: to, name: toName },
        journeyDate: date,
        travelClass: selectedClass,
        quota: selectedQuota,
      })
    );
  }, [from, fromName, to, toName, date, selectedClass, selectedQuota, dispatch]);

  useEffect(() => {
    if (!from || !to) return;
    if (railkitConfigured === false) {
      setTrains([]);
      setLoading(false);
      setApiError(
        'RailKit API key is not configured yet. Add your RAILKIT_API_KEY in the root .env file and restart the backend server to fetch live Indian Railways trains.'
      );
      return undefined;
    }
    if (railkitConfigured === null) return undefined;

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setApiError('');

    api
      .get('/rail/trains/search', {
        params: { from, to, date, travelClass: selectedClass, quota: selectedQuota },
        signal: controller.signal,
      })
      .then((res) => {
        if (active) setTrains(res.data?.data?.trains || []);
      })
      .catch((err) => {
        if (active && err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
          setTrains([]);
          setApiError(extractApiError(err, 'Unable to load trains from RailKit API.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [from, to, date, selectedClass, selectedQuota, railkitConfigured]);

  const checkAvailability = async (train, coachClass) => {
    const key = `${train.trainNumber}:${coachClass}:${selectedQuota}`;
    setCheckingAvailKey(key);
    try {
      const res = await api.get('/rail/availability', {
        params: {
          trainNo: train.trainNumber,
          from: train.fromStationCode || from,
          to: train.toStationCode || to,
          date,
          coach: coachClass,
          quota: selectedQuota,
        },
      });
      setAvailabilityMap((prev) => ({
        ...prev,
        [key]: res.data.data,
      }));
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to fetch live seat availability'));
    } finally {
      setCheckingAvailKey('');
    }
  };

  const handleProceedToBook = (train, coachClass) => {
    const key = `${train.trainNumber}:${coachClass}:${selectedQuota}`;
    const availData = availabilityMap[key] || null;
    dispatch(
      setSelectedTrainForBooking({
        train,
        travelClass: coachClass,
        quota: selectedQuota,
        journeyDate: date,
        availability: availData,
      })
    );
    if (!user) {
      toast('Please sign in to continue your booking');
      navigate('/login', { state: { from: { pathname: '/book' } } });
      return;
    }
    navigate('/book');
  };

  const inTimeSlot = (timeStr, slot) => {
    if (slot === 'ALL') return true;
    const hr = Number.parseInt(String(timeStr || '0').split(':')[0], 10);
    if (Number.isNaN(hr)) return true;
    if (slot === 'MORNING') return hr >= 6 && hr < 12;
    if (slot === 'AFTERNOON') return hr >= 12 && hr < 18;
    if (slot === 'EVENING') return hr >= 18 && hr < 24;
    if (slot === 'NIGHT') return hr >= 0 && hr < 6;
    return true;
  };

  const filteredTrains = useMemo(() => {
    return trains.filter((t) => {
      if (!inTimeSlot(t.departureTime, depSlot)) return false;
      if (!inTimeSlot(t.arrivalTime, arrSlot)) return false;
      if (trainTypeFilter !== 'ALL' && t.trainType !== trainTypeFilter) return false;
      if (classFilter !== 'ALL' && !(t.classes || []).includes(classFilter)) return false;

      const availKey = `${t.trainNumber}:${selectedClass}:${selectedQuota}`;
      const cachedAvail = availabilityMap[availKey];
      if (cachedAvail?.fare?.totalFare > maxFare) return false;
      if (onlyAvailable) {
        const firstText = cachedAvail?.availability?.[0]?.availabilityText || '';
        if (!/AVAILABLE|AVL|CURR_AVBL/i.test(firstText)) return false;
      }
      return true;
    });
  }, [trains, depSlot, arrSlot, trainTypeFilter, classFilter, maxFare, onlyAvailable, availabilityMap, selectedClass, selectedQuota]);

  const trainTypes = useMemo(
    () => ['ALL', ...Array.from(new Set(trains.map((t) => t.trainType).filter(Boolean)))],
    [trains]
  );

  const resetFilters = () => {
    setDepSlot('ALL');
    setArrSlot('ALL');
    setTrainTypeFilter('ALL');
    setClassFilter('ALL');
    setMaxFare(10000);
    setOnlyAvailable(false);
  };

  const filterFormContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-navy-900 dark:text-white">
          <SlidersHorizontal className="h-4 w-4 text-cyanx-500" /> Filters
        </h2>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-semibold text-royal-600 dark:text-cyanx-400 hover:underline"
        >
          Reset
        </button>
      </div>

      <div>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Departure Window</label>
        <select value={depSlot} onChange={(e) => setDepSlot(e.target.value)} className="input-field mt-1.5">
          <option value="ALL">Any Time</option>
          <option value="MORNING">Morning (06:00 - 12:00)</option>
          <option value="AFTERNOON">Afternoon (12:00 - 18:00)</option>
          <option value="EVENING">Evening (18:00 - 24:00)</option>
          <option value="NIGHT">Night (00:00 - 06:00)</option>
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Arrival Window</label>
        <select value={arrSlot} onChange={(e) => setArrSlot(e.target.value)} className="input-field mt-1.5">
          <option value="ALL">Any Time</option>
          <option value="MORNING">Morning (06:00 - 12:00)</option>
          <option value="AFTERNOON">Afternoon (12:00 - 18:00)</option>
          <option value="EVENING">Evening (18:00 - 24:00)</option>
          <option value="NIGHT">Night (00:00 - 06:00)</option>
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Train Type</label>
        <select
          value={trainTypeFilter}
          onChange={(e) => setTrainTypeFilter(e.target.value)}
          className="input-field mt-1.5"
        >
          {trainTypes.map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Travel Class</label>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="input-field mt-1.5"
        >
          <option value="ALL">All Classes</option>
          {TRAVEL_CLASSES.map((c) => (
            <option key={c.code} value={c.code}>{c.label}</option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
          <span>Max Checked Fare</span>
          <span className="font-mono">{formatINR(maxFare)}</span>
        </div>
        <input
          type="range"
          min={300}
          max={10000}
          step={100}
          value={maxFare}
          onChange={(e) => setMaxFare(Number(e.target.value))}
          className="mt-2 w-full accent-cyanx-500"
        />
      </div>

      <label className="flex min-h-[36px] items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={onlyAvailable}
          onChange={(e) => setOnlyAvailable(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-cyanx-500"
        />
        Show only checked &amp; available trains
      </label>
    </div>
  );

  return (
    <PageTransition className="mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8 space-y-6">
      <TrainSearchWidget compact onSearchComplete={(params) => setUrlParams(params)} />

      {/* Mobile Filter Action Strip */}
      <div className="flex items-center justify-between gap-3 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileFilterOpen(true)}
          className="btn-secondary py-2 px-3.5 text-xs"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-cyanx-500" /> Filter Results
        </button>
        <span className="text-xs font-semibold text-slate-500">
          {filteredTrains.length} train{filteredTrains.length === 1 ? '' : 's'} found
        </span>
      </div>

      {/* Mobile Filter Slide-Up Drawer */}
      <AnimatePresence>
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 flex items-end lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/55 backdrop-blur-sm"
              onClick={() => setMobileFilterOpen(false)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative z-10 w-full max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-5 dark:bg-navy-900 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="font-display font-bold">Refine Trains</span>
                <button type="button" onClick={() => setMobileFilterOpen(false)} aria-label="Close filters">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {filterFormContent}
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="btn-primary w-full"
              >
                Apply Filters ({filteredTrains.length})
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="hidden lg:block lg:col-span-3">
          <div className="glass-card sticky top-24 p-5">{filterFormContent}</div>
        </aside>

        <div className="lg:col-span-9 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-navy-900 dark:text-white">
              {from} → {to}{' '}
              <span className="text-sm font-normal text-slate-500">({filteredTrains.length} trains)</span>
            </h1>
            <span className="section-pill">
              Quota: {selectedQuota} • Date: {date}
            </span>
          </div>

          {loading ? (
            <div className="space-y-4">
              <TrainCardSkeleton />
              <TrainCardSkeleton />
              <TrainCardSkeleton />
            </div>
          ) : apiError ? (
            <div className="glass-card border-rose-300 dark:border-rose-800 p-6 space-y-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-rose-700 dark:text-rose-300">
                    Live Railway Data Unavailable
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{apiError}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    RailPulse never displays fabricated train schedules or seat availability. Verify your{' '}
                    <code className="font-mono">RAILKIT_API_KEY</code> in <code className="font-mono">.env</code> to stream live Indian Railways data.
                  </p>
                </div>
              </div>
            </div>
          ) : filteredTrains.length === 0 ? (
            <EmptyState
              icon={TrainFront}
              title="No matching trains found"
              description="Try clearing filters, changing stations, or checking a nearby date."
            />
          ) : (
            <div className="space-y-4">
              {filteredTrains.map((train, index) => {
                const days = String(train.runningDays || '1111111').split('');
                return (
                  <motion.div
                    key={train.trainNumber}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.2) }}
                    className="glass-card p-4 sm:p-5 space-y-4 hover:border-cyanx-500/40 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="rounded-lg bg-navy-900 px-2.5 py-0.5 font-mono text-xs font-bold text-cyanx-300">
                            {train.trainNumber}
                          </span>
                          <h3 className="font-display text-base sm:text-lg font-bold text-navy-900 dark:text-white">
                            {train.trainName}
                          </h3>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                            {train.trainType}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-1 text-[11px]">
                          <span className="text-slate-500 mr-1">Runs:</span>
                          {RUNNING_DAY_LABELS.map((lbl, idx) => (
                            <span
                              key={lbl}
                              className={`rounded px-1.5 py-0.5 font-semibold ${
                                days[idx] === '1'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'text-slate-400 line-through'
                              }`}
                            >
                              {lbl[0]}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 tabular-nums rounded-xl bg-slate-50/90 sm:bg-transparent p-3 sm:p-0 dark:bg-navy-800/50 sm:dark:bg-transparent">
                        <div>
                          <div className="text-lg font-bold text-navy-900 dark:text-white">{train.departureTime}</div>
                          <div className="text-xs font-mono text-slate-500">{train.fromStationCode || from}</div>
                        </div>
                        <div className="flex flex-col items-center text-[11px] text-slate-500">
                          <span className="flex items-center gap-1 font-medium">
                            <Clock className="h-3 w-3 text-cyanx-500" /> {train.travelTime}
                          </span>
                          <div className="my-1 flex items-center w-20">
                            <span className="h-1.5 w-1.5 rounded-full bg-royal-600" />
                            <div className="h-px flex-1 bg-gradient-to-r from-royal-600 to-cyanx-500" />
                            <span className="h-1.5 w-1.5 rounded-full bg-cyanx-500" />
                          </div>
                          <span>{train.distanceKm ? `${train.distanceKm} km` : 'Direct'}</span>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-bold text-navy-900 dark:text-white">{train.arrivalTime}</div>
                          <div className="text-xs font-mono text-slate-500">{train.toStationCode || to}</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {(train.classes || ['3A', '2A', 'SL']).map((cls) => {
                        const key = `${train.trainNumber}:${cls}:${selectedQuota}`;
                        const avail = availabilityMap[key];
                        const isChecking = checkingAvailKey === key;
                        const firstDay = avail?.availability?.[0];

                        return (
                          <div
                            key={cls}
                            className="shrink-0 rounded-2xl border border-slate-200/90 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-navy-800/60 min-w-[162px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold text-navy-900 dark:text-white">
                                {cls} • {selectedQuota}
                              </span>
                              {avail?.fare?.totalFare > 0 && (
                                <span className="font-mono text-xs font-bold text-royal-600 dark:text-cyanx-400">
                                  {formatINR(avail.fare.totalFare)}
                                </span>
                              )}
                            </div>

                            {avail ? (
                              <div className="mt-2 space-y-2">
                                <div className="flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                  <span>{firstDay?.availabilityText || 'Checked'}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleProceedToBook(train, cls)}
                                  className="btn-primary min-h-[36px] w-full py-1.5 text-xs"
                                >
                                  Book {cls} <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isChecking}
                                onClick={() => checkAvailability(train, cls)}
                                className="mt-2 min-h-[36px] w-full rounded-xl border border-royal-600/30 bg-white px-2.5 py-1.5 text-xs font-semibold text-royal-600 hover:bg-royal-600 hover:text-white dark:border-cyanx-500/30 dark:bg-navy-900 dark:text-cyanx-400 transition-colors"
                              >
                                {isChecking ? 'Checking...' : 'Check Availability'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <Link
                        to={`/trains/${train.trainNumber}?date=${date}`}
                        className="inline-flex items-center gap-1 font-semibold text-royal-600 dark:text-cyanx-400 hover:underline"
                      >
                        <Info className="h-3.5 w-3.5" /> Full Route, Live Status &amp; Delay History
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleProceedToBook(train, selectedClass)}
                        className="font-semibold text-slate-600 hover:text-royal-600 dark:text-slate-300"
                      >
                        Quick Start Booking ({selectedClass}) →
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
