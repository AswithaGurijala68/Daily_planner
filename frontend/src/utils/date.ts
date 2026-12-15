export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DAY_NAMES_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function parsePlainDate(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function formatPlainDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function addDays(dateStr: string, delta: number): string {
  const { year, month, day } = parsePlainDate(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + delta));
  return formatPlainDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function getDayOfWeek(dateStr: string): number {
  const { year, month, day } = parsePlainDate(dateStr);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function getSundayOfWeek(dateStr: string): string {
  const dow = getDayOfWeek(dateStr);
  return addDays(dateStr, -dow);
}

export function getWeekDates(sundayDateStr: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(sundayDateStr, i));
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export interface MonthWeekSection {
  weekNumber: number; // 1..5 (or 6 if a month spans 6 calendar Sunday-Saturday rows)
  label: string;
  weekStart: string;
  weekEnd: string;
  dates: string[];
}

/**
 * Generates Sunday-to-Saturday calendar week sections covering every day in (year, month).
 * Always includes Week 1-4, plus Week 5 (and Week 6 in the rare 6-row month case) so no date is ever unreachable.
 */
export function getMonthWeekSections(year: number, month: number): MonthWeekSection[] {
  const firstOfMonth = formatPlainDate(year, month, 1);
  const lastOfMonth = formatPlainDate(year, month, getDaysInMonth(year, month));
  let cursorSunday = getSundayOfWeek(firstOfMonth);
  const sections: MonthWeekSection[] = [];
  let idx = 1;

  while (cursorSunday <= lastOfMonth) {
    const dates = getWeekDates(cursorSunday);
    sections.push({
      weekNumber: idx,
      label: `Week ${idx}`,
      weekStart: dates[0],
      weekEnd: dates[6],
      dates,
    });
    cursorSunday = addDays(cursorSunday, 7);
    idx += 1;
  }

  return sections;
}

export const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface MonthCalendarWeek {
  weekNumber: number;
  startDate: string;
  endDate: string;
  calendarWeekSunday: string;
  rangeLabel: string; // e.g. "Dec 1–5"
  datesInMonth: string[];
}

/**
 * Returns Sunday-to-Saturday week buckets clipped strictly to the days of (year, month).
 * Guarantees every single day 1..daysInMonth belongs to exactly one Week 1..6 bucket without gaps or overlap.
 */
export function getCalendarWeeksForMonthInYear(year: number, month: number): MonthCalendarWeek[] {
  const totalDays = getDaysInMonth(year, month);
  const firstOfMonth = formatPlainDate(year, month, 1);
  const lastOfMonth = formatPlainDate(year, month, totalDays);
  let cursorSunday = getSundayOfWeek(firstOfMonth);
  const shortMonth = MONTH_NAMES_SHORT[month - 1];
  const weeks: MonthCalendarWeek[] = [];
  let idx = 1;

  while (cursorSunday <= lastOfMonth) {
    const rawDates = getWeekDates(cursorSunday);
    const datesInMonth = rawDates.filter((d) => parsePlainDate(d).month === month);
    if (datesInMonth.length > 0) {
      const firstDay = parsePlainDate(datesInMonth[0]).day;
      const lastDay = parsePlainDate(datesInMonth[datesInMonth.length - 1]).day;
      weeks.push({
        weekNumber: idx,
        startDate: datesInMonth[0],
        endDate: datesInMonth[datesInMonth.length - 1],
        calendarWeekSunday: cursorSunday,
        rangeLabel: firstDay === lastDay ? `${shortMonth} ${firstDay}` : `${shortMonth} ${firstDay}–${lastDay}`,
        datesInMonth,
      });
      idx += 1;
    }
    cursorSunday = addDays(cursorSunday, 7);
  }

  return weeks;
}

export function formatReadableDate(dateStr: string): string {
  const { year, month, day } = parsePlainDate(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatFullDate(dateStr: string): string {
  const { year, month, day } = parsePlainDate(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTimeHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(timeStr: string): string {
  const total = timeToMinutes(timeStr);
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatHourLabel(hour24: number): string {
  const normalized = hour24 % 24;
  const period = normalized >= 12 ? 'PM' : 'AM';
  const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${h12}:00 ${period}`;
}

export function getZonedNow(timeZone?: string): {
  date: string;
  timeHHMM: string;
  time12hWithSec: string;
  hours: number;
  minutes: number;
  seconds: number;
  totalMinutes: number;
  totalSeconds: number;
  timeZone: string;
} {
  const tz = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const now = new Date();
  let safeTz = tz;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: safeTz });
  } catch {
    safeTz = 'UTC';
  }

  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const h = Number(map.hour === '24' ? '00' : map.hour);
  const m = Number(map.minute);
  const s = Number(map.second);
  const date = `${map.year}-${map.month}-${map.day}`;

  const time12hWithSec = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  return {
    date,
    timeHHMM: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    time12hWithSec,
    hours: h,
    minutes: m,
    seconds: s,
    totalMinutes: h * 60 + m,
    totalSeconds: h * 3600 + m * 60 + s,
    timeZone: safeTz,
  };
}

export function getContrastTextColor(hexBg: string): string {
  const clean = hexBg.replace('#', '');
  if (clean.length !== 6) return '#1E293B';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#1E293B' : '#FFFFFF';
}
