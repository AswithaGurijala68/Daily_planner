/**
 * Location-agnostic YYYY-MM-DD and HH:MM helpers without UTC drift.
 */

export function parsePlainDate(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function formatPlainDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month - 1];
}

export function addDaysToPlainDate(dateStr: string, deltaDays: number): string {
  const { year, month, day } = parsePlainDate(dateStr);
  const utc = Date.UTC(year, month - 1, day + deltaDays);
  const dt = new Date(utc);
  return formatPlainDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Returns 0 = Sunday, 1 = Monday, ..., 6 = Saturday
 */
export function getDayOfWeek(dateStr: string): number {
  const { year, month, day } = parsePlainDate(dateStr);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function enumeratePlainDates(startDate: string, endDate: string): string[] {
  const result: string[] = [];
  let current = startDate;
  while (current <= endDate) {
    result.push(current);
    current = addDaysToPlainDate(current, 1);
  }
  return result;
}

export function timeToMinutes(timeStr: string): number {
  const parts = timeStr.split(':').map(Number);
  return parts[0] * 60 + parts[1];
}

export function normalizeTimeHHMMSS(timeStr: string): string {
  const parts = timeStr.split(':');
  const hh = String(Number(parts[0])).padStart(2, '0');
  const mm = String(Number(parts[1])).padStart(2, '0');
  const ss = parts[2] ? String(Number(parts[2])).padStart(2, '0') : '00';
  return `${hh}:${mm}:${ss}`;
}

export function formatTimeHHMM(timeStr: string): string {
  const parts = timeStr.split(':');
  return `${String(Number(parts[0])).padStart(2, '0')}:${String(Number(parts[1])).padStart(2, '0')}`;
}

export function getNowInTimezone(timeZone: string): { date: string; timeHHMM: string; minutes: number } {
  const tz = isValidTimezone(timeZone) ? timeZone : 'UTC';
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  const date = `${map.year}-${map.month}-${map.day}`;
  const timeHHMM = `${hour}:${map.minute}`;
  return {
    date,
    timeHHMM,
    minutes: Number(hour) * 60 + Number(map.minute),
  };
}

export function isValidTimezone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function isTimeInQuietHours(
  currentMinutes: number,
  quietStartHHMMSS: string,
  quietEndHHMMSS: string,
): boolean {
  const start = timeToMinutes(quietStartHHMMSS);
  const end = timeToMinutes(quietEndHHMMSS);
  if (start === end) return false;
  if (start < end) {
    return currentMinutes >= start && currentMinutes < end;
  }
  // Overnight quiet hours e.g. 23:00 to 07:00
  return currentMinutes >= start || currentMinutes < end;
}
