import { useEffect, useState } from 'react';
import { Clock, ShieldAlert } from 'lucide-react';

const getIstParts = () => {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600000);
  return {
    hours: ist.getHours(),
    minutes: ist.getMinutes(),
    seconds: ist.getSeconds(),
    formatted: ist.toLocaleTimeString('en-IN', {
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
};

export function TatkalCountdownBanner() {
  const [ist, setIst] = useState(getIstParts);

  useEffect(() => {
    const id = setInterval(() => setIst(getIstParts()), 1000);
    return () => clearInterval(id);
  }, []);

  const totalSec = ist.hours * 3600 + ist.minutes * 60 + ist.seconds;
  const acOpenSec = 10 * 3600;
  const nonAcOpenSec = 11 * 3600;

  let badgeText = 'Tatkal Window Active Today';
  if (totalSec < acOpenSec) {
    const diff = acOpenSec - totalSec;
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    const s = diff % 60;
    badgeText = `AC Tatkal (10:00 AM IST) in ${h}h ${m}m ${s}s`;
  } else if (totalSec < nonAcOpenSec) {
    const diff = nonAcOpenSec - totalSec;
    const m = Math.floor(diff / 60);
    const s = diff % 60;
    badgeText = `AC OPEN • Non-AC (11:00 AM IST) in ${m}m ${s}s`;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/15 bg-navy-950/75 px-4 py-2.5 text-xs text-slate-200 backdrop-blur-xl shadow-lg">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-white">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <Clock className="h-3.5 w-3.5 text-cyanx-400" />
          IST {ist.formatted}
        </span>
        <span className="hidden sm:inline text-slate-500">|</span>
        <span className="font-semibold text-cyanx-300">{badgeText}</span>
      </div>
      <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
        <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0" />
        <span>Official IR rules • Zero bots or CAPTCHA bypass</span>
      </div>
    </div>
  );
}
