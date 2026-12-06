import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Calendar, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { StationAutocomplete } from './StationAutocomplete';
import { setSearchParams, swapStations, addRecentSearch } from '../store/searchSlice';
import { TRAVEL_CLASSES, QUOTAS, getTodayIso } from '../utils/formatters';

export function TrainSearchWidget({ onSearchComplete = null, compact = false, dock = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [swapped, setSwapped] = useState(false);
  const { fromStation, toStation, journeyDate, travelClass, quota } = useSelector((s) => s.search);

  const handleSwap = () => {
    setSwapped((prev) => !prev);
    dispatch(swapStations());
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!fromStation?.code || !toStation?.code) {
      toast.error('Please select both source and destination stations');
      return;
    }
    if (fromStation.code === toStation.code) {
      toast.error('Source and destination stations cannot be the same');
      return;
    }
    if (!journeyDate) {
      toast.error('Please select a journey date');
      return;
    }

    dispatch(
      addRecentSearch({
        fromCode: fromStation.code,
        fromName: fromStation.name,
        toCode: toStation.code,
        toName: toStation.name,
        date: journeyDate,
        travelClass,
        quota,
      })
    );

    const params = new URLSearchParams({
      from: fromStation.code,
      fromName: fromStation.name,
      to: toStation.code,
      toName: toStation.name,
      date: journeyDate,
      class: travelClass,
      quota,
    });

    if (onSearchComplete) {
      onSearchComplete(params);
    } else {
      navigate(`/trains?${params.toString()}`);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`${dock ? 'glass-dock' : 'glass-card'} ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'} space-y-4`}
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <StationAutocomplete
            label="From Station"
            value={fromStation}
            onChange={(stn) => dispatch(setSearchParams({ fromStation: stn }))}
          />
        </div>

        <div className="flex justify-center md:col-span-1 md:pb-0.5">
          <motion.button
            type="button"
            animate={{ rotate: swapped ? 180 : 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            onClick={handleSwap}
            aria-label="Swap source and destination"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-royal-600 shadow-sm hover:border-cyanx-400 hover:bg-royal-600 hover:text-white dark:border-slate-700 dark:bg-navy-800 dark:text-cyanx-400 transition-colors"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </motion.button>
        </div>

        <div className="md:col-span-4">
          <StationAutocomplete
            label="To Station"
            value={toStation}
            onChange={(stn) => dispatch(setSearchParams({ toStation: stn }))}
          />
        </div>

        <div className="md:col-span-3">
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Journey Date
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyanx-500" />
            <input
              type="date"
              min={getTodayIso()}
              value={journeyDate}
              onChange={(e) => dispatch(setSearchParams({ journeyDate: e.target.value }))}
              className="input-field pl-10"
              aria-label="Journey Date"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:items-end">
        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Travel Class
          </label>
          <select
            value={travelClass}
            onChange={(e) => dispatch(setSearchParams({ travelClass: e.target.value }))}
            className="input-field"
            aria-label="Travel Class"
          >
            {TRAVEL_CLASSES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Booking Quota
          </label>
          <select
            value={quota}
            onChange={(e) => dispatch(setSearchParams({ quota: e.target.value }))}
            className="input-field"
            aria-label="Booking Quota"
          >
            {QUOTAS.map((q) => (
              <option key={q.code} value={q.code}>
                {q.label}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn-primary min-h-[44px] w-full text-sm">
          <Search className="h-4 w-4" />
          Search Trains
        </button>
      </div>
    </form>
  );
}
