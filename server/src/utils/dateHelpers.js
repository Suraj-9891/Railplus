/**
 * Converts YYYY-MM-DD or DD-MM-YYYY into RailKit's required DD-MM-YYYY format.
 */
export const toRailKitDate = (input) => {
  if (!input) return '';
  const trimmed = String(input).trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-');
    return `${day}-${month}-${year}`;
  }
  return trimmed;
};

/**
 * Returns current time parts in Asia/Kolkata (IST, UTC+05:30).
 */
export const getISTNow = (now = new Date()) => {
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  return {
    date: ist,
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth() + 1,
    day: ist.getUTCDate(),
    hours: ist.getUTCHours(),
    minutes: ist.getUTCMinutes(),
    seconds: ist.getUTCSeconds(),
    isoDate: `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(
      ist.getUTCDate()
    ).padStart(2, '0')}`,
    ddmmyyyy: `${String(ist.getUTCDate()).padStart(2, '0')}-${String(
      ist.getUTCMonth() + 1
    ).padStart(2, '0')}-${ist.getUTCFullYear()}`,
  };
};

/**
 * Parses DD-MM-YYYY or YYYY-MM-DD into UTC midnight Date representing the calendar day.
 */
export const parseCalendarDateUTC = (dateStr) => {
  const clean = String(dateStr || '').trim();
  let y;
  let m;
  let d;
  if (/^\d{2}-\d{2}-\d{4}$/.test(clean)) {
    [d, m, y] = clean.split('-').map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    [y, m, d] = clean.split('-').map(Number);
  } else {
    return null;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return dt;
};
