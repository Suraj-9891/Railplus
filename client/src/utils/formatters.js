export const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

export const formatDateDisplay = (val) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatDateTimeDisplay = (val) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const toRailKitDate = (isoOrDdMm) => {
  if (!isoOrDdMm) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDdMm)) {
    const [y, m, d] = isoOrDdMm.split('-');
    return `${d}-${m}-${y}`;
  }
  return isoOrDdMm;
};

export const getTodayIso = () => new Date().toISOString().slice(0, 10);

export const getTomorrowIso = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

export const RUNNING_DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const POPULAR_ROUTES = [
  { from: 'NDLS', fromName: 'New Delhi', to: 'BCT', toName: 'Mumbai Central', tag: 'Rajdhani Corridor' },
  { from: 'NDLS', fromName: 'New Delhi', to: 'HWH', toName: 'Howrah Jn', tag: 'High Tatkal Demand' },
  { from: 'SBC', fromName: 'KSR Bengaluru', to: 'MAS', toName: 'Chennai Central', tag: 'Shatabdi Express' },
  { from: 'CSMT', fromName: 'Mumbai CSMT', to: 'PUNE', toName: 'Pune Jn', tag: 'Intercity Express' },
];

export const TRAVEL_CLASSES = [
  { code: '1A', label: '1A - First AC' },
  { code: '2A', label: '2A - AC 2 Tier' },
  { code: '3A', label: '3A - AC 3 Tier' },
  { code: '3E', label: '3E - AC 3 Economy' },
  { code: 'CC', label: 'CC - AC Chair Car' },
  { code: 'EC', label: 'EC - Exec Chair Car' },
  { code: 'SL', label: 'SL - Sleeper' },
  { code: '2S', label: '2S - Second Sitting' },
];

export const QUOTAS = [
  { code: 'TQ', label: 'Tatkal (TQ)' },
  { code: 'GN', label: 'General (GN)' },
  { code: 'LD', label: 'Ladies (LD)' },
  { code: 'SS', label: 'Senior Citizen (SS)' },
];
