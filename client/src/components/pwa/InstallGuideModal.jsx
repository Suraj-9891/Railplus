import { AnimatePresence, motion } from 'framer-motion';
import { X, Share, PlusSquare, Smartphone, Monitor, Download, Laptop } from 'lucide-react';
import { usePWA } from '../../context/PWAContext';

export function InstallGuideModal() {
  const { installGuideOpen, setInstallGuideOpen, platform, isInstallable, promptInstall } = usePWA();

  const renderPlatformSteps = () => {
    if (platform.isIOS) {
      return (
        <div className="rounded-2xl border border-cyanx-500/30 bg-cyanx-500/10 p-4 space-y-2.5 text-sm">
          <div className="font-bold text-navy-900 dark:text-cyanx-300 flex items-center gap-2">
            <Smartphone className="h-4 w-4" /> iPhone &amp; iPad (Safari)
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            <li>
              Tap the <Share className="inline h-3.5 w-3.5 text-royal-600 dark:text-cyanx-400" />{' '}
              <strong>Share</strong> button in Safari&apos;s toolbar.
            </li>
            <li>
              Scroll down and tap{' '}
              <PlusSquare className="inline h-3.5 w-3.5 text-royal-600 dark:text-cyanx-400" />{' '}
              <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Tap <strong>Add</strong> in the top-right corner to create your RailPulse home-screen app icon.
            </li>
          </ol>
        </div>
      );
    }

    if (platform.isAndroid) {
      return (
        <div className="rounded-2xl border border-cyanx-500/30 bg-cyanx-500/10 p-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
          <div className="font-bold text-navy-900 dark:text-cyanx-300 flex items-center gap-1.5 text-sm">
            <Smartphone className="h-4 w-4 text-cyanx-500" /> Android (Chrome / Edge)
          </div>
          <ol className="list-decimal list-inside space-y-1.5">
            <li>
              Open the browser menu (<strong>⋮</strong>) and tap <strong>Install app</strong> or{' '}
              <strong>Add to Home screen</strong>.
            </li>
            <li>
              Confirm <strong>Install</strong> to place the RailPulse app icon directly on your Android home screen and app drawer.
            </li>
          </ol>
        </div>
      );
    }

    return (
      <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
        {platform.os === 'macos' ? (
          <div className="rounded-2xl border border-cyanx-500/30 bg-cyanx-500/10 p-4 space-y-1.5">
            <div className="font-bold text-navy-900 dark:text-cyanx-300 flex items-center gap-1.5 text-sm">
              <Laptop className="h-4 w-4 text-cyanx-500" /> macOS (Chrome / Edge / Safari)
            </div>
            <p>
              In Chrome/Edge, click the <strong>Install</strong> icon in the address bar to add RailPulse to{' '}
              <strong>Applications</strong> &amp; Dock. In Safari (macOS Sonoma+), click{' '}
              <strong>File → Add to Dock</strong>.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-cyanx-500/30 bg-cyanx-500/10 p-4 space-y-2">
            <div className="font-bold text-navy-900 dark:text-cyanx-300 flex items-center gap-1.5 text-sm">
              <Monitor className="h-4 w-4 text-cyanx-500" />{' '}
              {platform.os === 'linux' ? 'Linux Desktop (Chrome / Edge)' : 'Windows Desktop (Edge / Chrome)'}
            </div>
            <ol className="list-decimal list-inside space-y-1.5">
              <li>
                Click the <strong>Install RailPulse</strong> icon in the right side of the browser address bar (or{' '}
                <strong>Menu ⋮ → Apps / Cast, save, and share → Install RailPulse</strong>).
              </li>
              <li>
                {platform.os === 'windows' ? (
                  <>
                    In the Windows install popup, check <strong>Create Desktop shortcut</strong> (and{' '}
                    <strong>Pin to taskbar</strong>) to place the icon directly on your Desktop.
                  </>
                ) : (
                  <>
                    Confirm <strong>Install</strong> to add RailPulse to your Desktop application launcher automatically.
                  </>
                )}
              </li>
            </ol>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-1">
          <div className="font-semibold text-navy-900 dark:text-white flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-royal-600 dark:text-cyanx-400" /> Mobile Phones &amp; Tablets
          </div>
          <p>
            Android Chrome uses <strong>Install app</strong>; iPhone &amp; iPad Safari use{' '}
            <strong>Share → Add to Home Screen</strong>.
          </p>
        </div>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {installGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setInstallGuideOpen(false)}
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            className="relative z-10 w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-navy-900 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/icons/icon-192.png" alt="RailPulse Icon" className="h-10 w-10 rounded-xl shadow" />
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-900 dark:text-white">
                    Install RailPulse App
                  </h2>
                  <p className="text-xs text-slate-500">Creates a native app &amp; desktop shortcut icon</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInstallGuideOpen(false)}
                aria-label="Close install guide"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renderPlatformSteps()}

            {isInstallable && (
              <button
                type="button"
                onClick={promptInstall}
                className="btn-primary w-full"
              >
                <Download className="h-4 w-4" /> Install Now &amp; Create App Icon
              </button>
            )}

            <button
              type="button"
              onClick={() => setInstallGuideOpen(false)}
              className={isInstallable ? 'btn-secondary w-full' : 'btn-primary w-full'}
            >
              Got It
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
