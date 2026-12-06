import { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { TrainFront, MapPin, Clock, Activity, AlertCircle } from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { Skeleton } from '../../components/ui/Skeleton';
import { PageTransition } from '../../components/motion/MotionPrimitives';
import { toRailKitDate, getTodayIso } from '../../utils/formatters';

export function TrainDetailsPage() {
  const { trainNumber } = useParams();
  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get('date') || getTodayIso();

  const [info, setInfo] = useState(null);
  const [live, setLive] = useState(null);
  const [delays, setDelays] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.allSettled([
      api.get(`/rail/trains/${trainNumber}/info`),
      api.get(`/rail/trains/${trainNumber}/track?date=${toRailKitDate(dateParam)}`),
      api.get(`/rail/trains/${trainNumber}/delays`),
    ])
      .then(([infoRes, liveRes, delayRes]) => {
        if (!active) return;
        if (infoRes.status === 'fulfilled') setInfo(infoRes.value.data.data.trainDetails);
        else setError(extractApiError(infoRes.reason, 'Failed to load train schedule'));
        if (liveRes.status === 'fulfilled') setLive(liveRes.value.data.data.tracking);
        if (delayRes.status === 'fulfilled') setDelays(delayRes.value.data.data.delays);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [trainNumber, dateParam]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <PageTransition className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <span className="section-pill font-mono">TRAIN #{trainNumber}</span>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">
            {info?.trainInfo?.train_name || `Train ${trainNumber} Details`}
          </h1>
        </div>
        <Link to="/trains" className="btn-secondary text-xs">
          ← Back to Search
        </Link>
      </div>

      {error && (
        <div className="glass-card border-rose-300 p-5 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />
          <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
        </div>
      )}

      {info?.trainInfo && (
        <div className="glass-card p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <div className="text-xs text-slate-500">Origin</div>
            <div className="font-bold text-sm sm:text-base">{info.trainInfo.from_stn_name} ({info.trainInfo.from_stn_code})</div>
            <div className="text-xs font-mono text-royal-600 dark:text-cyanx-400">{info.trainInfo.from_time}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Destination</div>
            <div className="font-bold text-sm sm:text-base">{info.trainInfo.to_stn_name} ({info.trainInfo.to_stn_code})</div>
            <div className="text-xs font-mono text-royal-600 dark:text-cyanx-400">{info.trainInfo.to_time}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Duration</div>
            <div className="font-bold flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-cyanx-500" /> {info.trainInfo.travel_time}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Train Class</div>
            <div className="font-bold">{info.trainInfo.type || 'EXPRESS'}</div>
          </div>
        </div>
      )}

      {live && (
        <div className="glass-card p-6 space-y-3 border-cyanx-500/40 bg-gradient-to-r from-navy-900 to-navy-800 text-white">
          <div className="flex items-center gap-2 font-display font-bold">
            <Activity className="h-5 w-5 text-cyanx-400 animate-pulse" /> Live Running Status ({live.date})
          </div>
          <p className="text-sm font-medium text-cyanx-300">{live.statusNote}</p>
          {live.progress && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Current: {live.currentStationCode}</span>
                <span>{live.progress.percent}% completed</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-navy-950">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-royal-500 to-cyanx-400"
                  style={{ width: `${Math.min(100, Math.max(4, live.progress.percent || 0))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {delays?.summary && (
        <div className="glass-card p-5 flex flex-wrap gap-6 text-sm">
          <div>
            <span className="text-slate-500">3-Month Runs Analyzed:</span>{' '}
            <strong>{delays.summary.totalRuns}</strong>
          </div>
          <div>
            <span className="text-slate-500">Avg Station Delay:</span>{' '}
            <strong>{delays.summary.averageDelayMinutes ?? 'N/A'} min</strong>
          </div>
          <div>
            <span className="text-slate-500">Avg Final Arrival Delay:</span>{' '}
            <strong>{delays.summary.averageDestinationArrivalDelayMinutes ?? 'N/A'} min</strong>
          </div>
        </div>
      )}

      {Array.isArray(info?.route) && info.route.length > 0 && (
        <div className="glass-card overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center gap-2 font-display font-bold">
            <TrainFront className="h-5 w-5 text-cyanx-500" /> Complete Station Timeline ({info.route.length} stops)
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {info.route.map((stop, idx) => (
              <div key={`${stop.stnCode}-${idx}`} className="relative flex gap-4">
                <div className="flex flex-col items-center">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-cyanx-500 bg-white dark:bg-navy-900">
                    <MapPin className="h-3 w-3 text-royal-600 dark:text-cyanx-400" />
                  </span>
                  {idx < info.route.length - 1 && (
                    <div className="w-0.5 flex-1 bg-slate-200 dark:bg-slate-700 my-1" />
                  )}
                </div>

                <div className="flex-1 pb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/70">
                  <div>
                    <div className="font-semibold text-sm text-navy-900 dark:text-white">
                      {stop.stnName}{' '}
                      <span className="font-mono text-xs text-royal-600 dark:text-cyanx-400">
                        ({stop.stnCode})
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Halt: {stop.halt} • {stop.distance} km • Day {stop.day}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-navy-800">
                      Arr: <strong>{stop.arrival}</strong>
                    </span>
                    <span className="rounded-lg bg-royal-600/10 px-2.5 py-1 text-royal-700 dark:bg-cyanx-500/15 dark:text-cyanx-300">
                      Dep: <strong>{stop.departure}</strong>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </PageTransition>
  );
}
