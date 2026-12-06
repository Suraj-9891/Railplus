import { WifiOff, RefreshCw, Sparkles } from 'lucide-react';
import { usePWA } from '../../context/PWAContext';

export function PWABanners() {
  const { isOnline, updateAvailable, applyUpdate } = usePWA();

  if (isOnline && !updateAvailable) return null;

  return (
    <div className="space-y-0">
      {!isOnline && (
        <div
          role="status"
          className="border-b border-rose-500/30 bg-rose-600 px-4 py-2 text-xs font-medium text-white flex flex-wrap items-center justify-center gap-3"
        >
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" />
            You are offline — Live train search, PNR, and Razorpay payments require internet.
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 text-[11px] font-bold hover:bg-white/30"
          >
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      )}

      {updateAvailable && (
        <div
          role="status"
          className="border-b border-cyanx-400/30 bg-navy-900 px-4 py-2 text-xs font-medium text-cyanx-200 flex flex-wrap items-center justify-center gap-3"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-cyanx-400" />
            A newer version of RailPulse is ready.
          </span>
          <button
            type="button"
            onClick={applyUpdate}
            className="rounded-lg bg-gradient-to-r from-royal-600 to-cyanx-500 px-3 py-1 text-[11px] font-bold text-white shadow"
          >
            Update Now
          </button>
        </div>
      )}
    </div>
  );
}
