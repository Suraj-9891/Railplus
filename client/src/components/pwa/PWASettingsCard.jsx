import {
  Download,
  CheckCircle2,
  Wifi,
  WifiOff,
  Bell,
  BellOff,
  RefreshCw,
  Smartphone,
  Info,
} from 'lucide-react';
import { usePWA } from '../../context/PWAContext';

export function PWASettingsCard() {
  const {
    appVersion,
    isOnline,
    isInstalled,
    isInstallable,
    promptInstall,
    swStatus,
    updateAvailable,
    checkingUpdate,
    checkForUpdates,
    applyUpdate,
    pushSupported,
    vapidConfigured,
    notificationPermission,
    isPushSubscribed,
    pushBusy,
    subscribeToPush,
    unsubscribeFromPush,
  } = usePWA();

  return (
    <div className="glass-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900 dark:text-white">
            <Smartphone className="h-5 w-5 text-cyanx-500" /> App Installation &amp; PWA Controls
          </h2>
          <p className="text-xs text-slate-500">
            Install RailPulse on your device, check offline/update status, and manage Web Push alerts.
          </p>
        </div>
        <span className="rounded-full bg-navy-900 px-3 py-1 font-mono text-xs font-bold text-cyanx-300">
          v{appVersion}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-1">
          <div className="text-slate-500 font-semibold">Install Status</div>
          <div className="font-bold flex items-center gap-1.5 text-sm">
            {isInstalled ? (
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" /> Installed App
              </span>
            ) : (
              <span className="text-navy-900 dark:text-white">
                {isInstallable ? 'Ready to Install' : 'Browser Mode'}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-1">
          <div className="text-slate-500 font-semibold">Connection</div>
          <div className="font-bold flex items-center gap-1.5 text-sm">
            {isOnline ? (
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Wifi className="h-4 w-4" /> Online
              </span>
            ) : (
              <span className="text-rose-500 flex items-center gap-1">
                <WifiOff className="h-4 w-4" /> Offline
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-1">
          <div className="text-slate-500 font-semibold">Service Worker</div>
          <div className="font-bold text-sm capitalize text-navy-900 dark:text-white">
            {updateAvailable ? 'Update Ready' : swStatus}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-1">
          <div className="text-slate-500 font-semibold">Push Permission</div>
          <div className="font-bold text-sm capitalize text-navy-900 dark:text-white">
            {isPushSubscribed ? 'Subscribed' : notificationPermission}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {!isInstalled && (
          <button type="button" onClick={promptInstall} className="btn-primary text-xs">
            <Download className="h-4 w-4" /> Install App
          </button>
        )}

        {updateAvailable ? (
          <button type="button" onClick={applyUpdate} className="btn-primary text-xs">
            <RefreshCw className="h-4 w-4" /> Update Now
          </button>
        ) : (
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={checkForUpdates}
            className="btn-secondary text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
            {checkingUpdate ? 'Checking...' : 'Check for Updates'}
          </button>
        )}

        {pushSupported && (
          isPushSubscribed ? (
            <button
              type="button"
              disabled={pushBusy}
              onClick={unsubscribeFromPush}
              className="btn-secondary text-xs"
            >
              <BellOff className="h-4 w-4 text-rose-500" /> Disable Push Alerts
            </button>
          ) : (
            <button
              type="button"
              disabled={pushBusy || !vapidConfigured}
              onClick={subscribeToPush}
              className="btn-secondary text-xs"
              title={!vapidConfigured ? 'Configure VAPID keys in .env to enable Web Push' : ''}
            >
              <Bell className="h-4 w-4 text-cyanx-500" />
              {vapidConfigured ? 'Enable Push Alerts' : 'Push Requires VAPID Keys'}
            </button>
          )
        )}
      </div>

      <div className="rounded-xl bg-slate-50 dark:bg-navy-800/60 p-3.5 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-cyanx-500" />
        <span>
          {isInstalled
            ? 'To uninstall RailPulse: on Android/iOS long-press the app icon → Uninstall/Remove; on Desktop Chrome/Edge open the top-right app menu (⋮) → Uninstall RailPulse.'
            : 'Installing adds RailPulse to your home screen or desktop app launcher with standalone window mode and offline fallback.'}
        </span>
      </div>
    </div>
  );
}
