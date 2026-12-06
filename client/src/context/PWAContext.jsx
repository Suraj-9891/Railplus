import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { api, extractApiError } from '../services/api';

const APP_VERSION = '1.0.0';
const INSTALL_DISMISSED_KEY = 'railpulse_pwa_install_dismissed';

const PWAContext = createContext(null);

const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

const detectStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)')?.matches ||
  window.navigator.standalone === true;

const detectPlatform = () => {
  const ua = typeof window !== 'undefined' ? window.navigator.userAgent || '' : '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isMac = !isIOS && /Macintosh|Mac OS X/i.test(ua);
  const isWindows = /Windows/i.test(ua);
  let os = 'linux';
  if (isIOS) os = 'ios';
  else if (isAndroid) os = 'android';
  else if (isWindows) os = 'windows';
  else if (isMac) os = 'macos';
  return { isIOS, isAndroid, isDesktop: !isIOS && !isAndroid, os };
};

export function PWAProvider({ children }) {
  const user = useSelector((s) => s.auth.user);
  const registrationRef = useRef(null);
  const deferredPromptRef = useRef(
    typeof window !== 'undefined' ? window.__railpulseDeferredInstallPrompt || null : null
  );
  const hadOfflineRef = useRef(false);

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isInstalled, setIsInstalled] = useState(
    typeof window !== 'undefined' ? detectStandalone() : false
  );
  const [isInstallable, setIsInstallable] = useState(
    typeof window !== 'undefined'
      ? !detectStandalone() && Boolean(window.__railpulseDeferredInstallPrompt)
      : false
  );
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [swStatus, setSwStatus] = useState('unsupported');
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const [notificationPermission, setNotificationPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [isPushSubscribed, setIsPushSubscribed] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState(
    import.meta.env.VITE_VAPID_PUBLIC_KEY || ''
  );
  const [pushBusy, setPushBusy] = useState(false);

  // Track online/offline state cleanly
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (hadOfflineRef.current) {
        hadOfflineRef.current = false;
        toast.success('Connection restored. Live railway services are back online.');
      }
    };
    const handleOffline = () => {
      hadOfflineRef.current = true;
      setIsOnline(false);
      toast.error('You are offline. Cached views remain available.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Capture beforeinstallprompt & appinstalled events
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      if (detectStandalone()) return;
      window.__railpulseDeferredInstallPrompt = e;
      deferredPromptRef.current = e;
      setIsInstallable(true);
    };

    const handleInstalled = () => {
      window.__railpulseDeferredInstallPrompt = null;
      deferredPromptRef.current = null;
      setIsInstallable(false);
      setIsInstalled(true);
      setInstallGuideOpen(false);
      try {
        localStorage.setItem(INSTALL_DISMISSED_KEY, 'installed');
      } catch {
        // Ignore storage errors
      }
      toast.success('RailPulse installed! Open anytime from your home screen or apps menu.');
    };

    const mql = window.matchMedia?.('(display-mode: standalone)');
    const handleModeChange = (e) => setIsInstalled(e.matches || window.navigator.standalone === true);

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    mql?.addEventListener?.('change', handleModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      mql?.removeEventListener?.('change', handleModeChange);
    };
  }, []);

  // Single Service Worker registration & update lifecycle (active in both dev and production)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setSwStatus('unsupported');
      return undefined;
    }

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    const swUrl = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/sw.js';
    const swOptions = import.meta.env.DEV ? { type: 'module', scope: '/' } : { scope: '/' };

    navigator.serviceWorker
      .register(swUrl, swOptions)
      .then((reg) => {
        registrationRef.current = reg;
        setSwStatus('active');

        if (reg.waiting) {
          setUpdateAvailable(true);
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setUpdateAvailable(true);
            }
          });
        });

        reg.pushManager?.getSubscription().then((sub) => {
          setIsPushSubscribed(Boolean(sub));
        });
      })
      .catch(() => {
        setSwStatus('error');
      });

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  // Fetch server VAPID public key if not set in Vite env
  useEffect(() => {
    if (vapidPublicKey) return;
    api
      .get('/notifications/push/vapid-key')
      .then((res) => {
        if (res.data?.data?.enabled && res.data.data.publicKey) {
          setVapidPublicKey(res.data.data.publicKey);
        }
      })
      .catch(() => {});
  }, [vapidPublicKey]);

  const promptInstall = useCallback(async () => {
    if (isInstalled) {
      toast('RailPulse is already installed on this device');
      return;
    }
    const deferred = deferredPromptRef.current || window.__railpulseDeferredInstallPrompt;
    if (deferred) {
      deferred.prompt();
      const choice = await deferred.userChoice;
      window.__railpulseDeferredInstallPrompt = null;
      deferredPromptRef.current = null;
      setIsInstallable(false);
      if (choice.outcome === 'accepted') {
        toast.success('Installing RailPulse...');
      }
      return;
    }
    setInstallGuideOpen(true);
  }, [isInstalled]);

  const checkForUpdates = useCallback(async () => {
    if (!registrationRef.current) {
      toast('Service worker updates apply in production builds');
      return;
    }
    setCheckingUpdate(true);
    try {
      await registrationRef.current.update();
      if (registrationRef.current.waiting) {
        setUpdateAvailable(true);
        toast.success('A new app update is ready! Click Update Now.');
      } else {
        toast.success(`You are on the latest version (v${APP_VERSION})`);
      }
    } catch {
      toast.error('Unable to check for updates while offline');
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const applyUpdate = useCallback(() => {
    const waiting = registrationRef.current?.waiting;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }, []);

  const subscribeToPush = useCallback(async () => {
    if (!user) {
      toast.error('Please sign in first to enable account push alerts');
      return;
    }
    if (!('Notification' in window) || !('PushManager' in window)) {
      toast.error('Push notifications are not supported by this browser');
      return;
    }
    if (!vapidPublicKey) {
      toast.error('Web Push VAPID key is not configured on the server yet');
      return;
    }

    setPushBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      if (perm !== 'granted') {
        toast.error('Notification permission was not granted');
        return;
      }

      const reg = registrationRef.current || (await navigator.serviceWorker.ready);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      await api.post('/notifications/push/subscribe', sub.toJSON());
      setIsPushSubscribed(true);
      toast.success('Push notifications enabled for this device!');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to enable push notifications'));
    } finally {
      setPushBusy(false);
    }
  }, [user, vapidPublicKey]);

  const unsubscribeFromPush = useCallback(async () => {
    setPushBusy(true);
    try {
      const reg = registrationRef.current || (await navigator.serviceWorker.getRegistration());
      const sub = await reg?.pushManager?.getSubscription();
      const endpoint = sub?.endpoint;
      if (sub) await sub.unsubscribe();
      if (user) {
        await api.delete('/notifications/push/unsubscribe', { data: { endpoint } }).catch(() => {});
      }
      setIsPushSubscribed(false);
      toast.success('Push notifications disabled on this device');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to disable push notifications'));
    } finally {
      setPushBusy(false);
    }
  }, [user]);

  const value = {
    appVersion: APP_VERSION,
    platform: detectPlatform(),
    isOnline,
    isInstalled,
    isInstallable,
    installGuideOpen,
    setInstallGuideOpen,
    promptInstall,
    swStatus,
    updateAvailable,
    checkingUpdate,
    checkForUpdates,
    applyUpdate,
    pushSupported: typeof window !== 'undefined' && 'Notification' in window && 'PushManager' in window,
    vapidConfigured: Boolean(vapidPublicKey),
    notificationPermission,
    isPushSubscribed,
    pushBusy,
    subscribeToPush,
    unsubscribeFromPush,
  };

  return <PWAContext.Provider value={value}>{children}</PWAContext.Provider>;
}

export const usePWA = () => {
  const ctx = useContext(PWAContext);
  if (!ctx) {
    return {
      appVersion: APP_VERSION,
      platform: { isIOS: false, isAndroid: false, isDesktop: true, os: 'windows' },
      isOnline: true,
      isInstalled: false,
      isInstallable: false,
      installGuideOpen: false,
      setInstallGuideOpen: () => {},
      promptInstall: () => {},
      swStatus: 'unsupported',
      updateAvailable: false,
      checkingUpdate: false,
      checkForUpdates: () => {},
      applyUpdate: () => {},
      pushSupported: false,
      vapidConfigured: false,
      notificationPermission: 'default',
      isPushSubscribed: false,
      pushBusy: false,
      subscribeToPush: () => {},
      unsubscribeFromPush: () => {},
    };
  }
  return ctx;
};
