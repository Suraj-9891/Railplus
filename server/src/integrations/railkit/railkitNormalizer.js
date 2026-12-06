export const normalizeTrainSearchItem = (t) => ({
  trainNumber: t.train_no || t.trainNo || '',
  trainName: t.train_name || t.trainName || '',
  sourceStationCode: t.source_stn_code || t.from_stn_code || '',
  sourceStationName: t.source_stn_name || t.from_stn_name || '',
  destinationStationCode: t.dstn_stn_code || t.to_stn_code || '',
  destinationStationName: t.dstn_stn_name || t.to_stn_name || '',
  fromStationCode: t.from_stn_code || t.source_stn_code || '',
  fromStationName: t.from_stn_name || t.source_stn_name || '',
  toStationCode: t.to_stn_code || t.dstn_stn_code || '',
  toStationName: t.to_stn_name || t.dstn_stn_name || '',
  departureTime: t.from_time || t.departureTime || '--:--',
  arrivalTime: t.to_time || t.arrivalTime || '--:--',
  travelTime: t.travel_time || t.travelTime || '--',
  runningDays: t.running_days || '1111111',
  distanceKm: Number(t.distance || 0),
  halts: Number(t.halts || 0),
  trainType: t.type || t.trainType || inferTrainType(t.train_name || t.trainName || ''),
  classes: normalizeClasses(t.classes),
});

function inferTrainType(name) {
  const upper = String(name).toUpperCase();
  if (upper.includes('VANDE BHARAT')) return 'VANDE BHARAT';
  if (upper.includes('RAJDHANI')) return 'RAJDHANI';
  if (upper.includes('SHATABDI')) return 'SHATABDI';
  if (upper.includes('DURONTO')) return 'DURONTO';
  if (upper.includes('GARIB RATH')) return 'GARIB RATH';
  if (upper.includes('TEJAS')) return 'TEJAS';
  if (upper.includes('HUMSAFAR')) return 'HUMSAFAR';
  if (upper.includes('SUPERFAST') || upper.includes('SF')) return 'SUPERFAST';
  return 'EXPRESS';
}

function normalizeClasses(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return ['1A', '2A', '3A', '3E', 'SL'];
}

export const normalizeAvailability = (data) => ({
  train: data.train || {},
  fare: {
    baseFare: Number(data.fare?.baseFare || 0),
    reservationCharge: Number(data.fare?.reservationCharge || 0),
    superfastCharge: Number(data.fare?.superfastCharge || 0),
    cateringCharge: Number(data.fare?.cateringCharge || 0),
    dynamicFare: Number(data.fare?.dynamicFare || 0),
    tatkalFare: Number(data.fare?.tatkalFare || 0),
    gst: Number(data.fare?.gst || 0),
    totalFare: Number(data.fare?.totalFare || 0),
  },
  availability: Array.isArray(data.availability) ? data.availability : [],
});

export const normalizeFare = (data) => ({
  trainNo: data.trainNo || '',
  trainName: data.trainName || '',
  from: data.from || '',
  to: data.to || '',
  travelClass: data.class || '',
  distance: Number(data.distance || 0),
  baseFare: Number(data.baseFare || 0),
  reservation: Number(data.reservation || 0),
  superfast: Number(data.superfast || 0),
  catering: Number(data.catering || 0),
  dynamicFare: Number(data.dynamicFare || 0),
  gst: Number(data.gst || 0),
  tatkalFare: Number(data.tatkalFare || 0),
  concession: Number(data.concession || 0),
  totalFare: Number(data.totalFare || 0),
});
