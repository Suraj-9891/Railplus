import { useState, useEffect, useRef } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';

const FALLBACK_POPULAR_STATIONS = [
  { code: 'NDLS', name: 'New Delhi' },
  { code: 'BCT', name: 'Mumbai Central' },
  { code: 'CSMT', name: 'C Shivaji Mah T' },
  { code: 'HWH', name: 'Howrah Jn' },
  { code: 'MAS', name: 'Mgr Chennai Ctr' },
  { code: 'SBC', name: 'Ksr Bengaluru' },
  { code: 'PUNE', name: 'Pune Jn' },
  { code: 'JP', name: 'Jaipur' },
  { code: 'ADI', name: 'Ahmedabad Jn' },
  { code: 'LKO', name: 'Lucknow Nr' },
];

export function StationAutocomplete({ label, value, onChange, placeholder = 'City or station' }) {
  const [query, setQuery] = useState(value ? `${value.name} (${value.code})` : '');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState(FALLBACK_POPULAR_STATIONS);
  const debounced = useDebounce(query, 260);
  const containerRef = useRef(null);

  useEffect(() => {
    if (value?.code) {
      setQuery(`${value.name} (${value.code})`);
    }
  }, [value?.code, value?.name]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = debounced.replace(/\(.*\)/, '').trim();
    if (!open || q.length < 2) return;

    let active = true;
    setLoading(true);
    api
      .get(`/rail/stations/search?q=${encodeURIComponent(q)}`)
      .then((res) => {
        if (active) {
          const list = res.data?.data?.stations || [];
          setOptions(list.length ? list : FALLBACK_POPULAR_STATIONS);
        }
      })
      .catch(() => {
        if (active) {
          const local = FALLBACK_POPULAR_STATIONS.filter(
            (s) =>
              s.name.toLowerCase().includes(q.toLowerCase()) ||
              s.code.toLowerCase().includes(q.toLowerCase())
          );
          setOptions(local.length ? local : FALLBACK_POPULAR_STATIONS);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debounced, open]);

  return (
    <div className="relative" ref={containerRef}>
      <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyanx-500" />
        <input
          type="text"
          value={query}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          className="input-field pl-10 pr-9 font-medium"
          aria-label={label}
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-cyanx-500" />
        )}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute z-50 mt-1.5 max-h-64 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl dark:border-slate-700 dark:bg-navy-900/95"
          >
            {options.map((stn) => (
              <button
                key={stn.code}
                type="button"
                onClick={() => {
                  onChange({ code: stn.code, name: stn.name });
                  setQuery(`${stn.name} (${stn.code})`);
                  setOpen(false);
                }}
                className="flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
              >
                <span className="truncate font-medium text-slate-800 dark:text-slate-100">{stn.name}</span>
                <span className="ml-2 shrink-0 rounded-lg bg-royal-600/10 px-2 py-0.5 font-mono text-xs font-bold text-royal-600 dark:bg-cyanx-500/20 dark:text-cyanx-300">
                  {stn.code}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
