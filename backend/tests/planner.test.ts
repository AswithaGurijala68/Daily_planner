import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp, listenServer } from '../src/index.js';
import { computeDayCounts } from '../src/services/progressService.js';
import type { ExpandedTaskOccurrence } from '../src/services/recurrenceService.js';
import { evaluateDueRemindersForDay } from '../src/services/schedulerService.js';
import {
  addDaysToPlainDate,
  daysInMonth,
  getDayOfWeek,
  isTimeInQuietHours,
} from '../src/utils/dateUtils.js';

test('dateUtils handles leap years, daysInMonth, and plain date arithmetic without UTC drift', () => {
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);
  assert.equal(addDaysToPlainDate('2026-12-31', 1), '2027-01-01');
  assert.equal(getDayOfWeek('2026-12-14'), 1); // Monday
});

test('quiet hours handles both overnight and daytime windows', () => {
  assert.equal(isTimeInQuietHours(23 * 60 + 30, '23:00:00', '07:00:00'), true);
  assert.equal(isTimeInQuietHours(6 * 60 + 15, '23:00:00', '07:00:00'), true);
  assert.equal(isTimeInQuietHours(12 * 60, '23:00:00', '07:00:00'), false);
  assert.equal(isTimeInQuietHours(14 * 60, '13:00:00', '15:00:00'), true);
});

test('computeDayCounts does not penalize breaks and tracks missed vs pending tasks', () => {
  const sampleTasks: ExpandedTaskOccurrence[] = [
    {
      occurrenceId: '1__2026-12-14',
      taskId: '1',
      userId: 'u1',
      occurrenceDate: '2026-12-14',
      title: 'Algorithms',
      description: null,
      startDate: '2026-12-14',
      endDate: '2026-12-14',
      startTime: '09:00',
      endTime: '10:00',
      categoryId: null,
      categoryName: 'Study',
      color: '#93C5FD',
      sessionKind: 'work',
      reminderEnabled: true,
      reminderMinutesBefore: 5,
      isRecurring: false,
      recurrenceRuleId: null,
      recurrenceDaysOfWeek: [],
      recurrenceEndDate: null,
      isException: false,
      completed: true,
      completedAt: '2026-12-14 10:00:00',
      allowOverlap: false,
    },
    {
      occurrenceId: '2__2026-12-14',
      taskId: '2',
      userId: 'u1',
      occurrenceDate: '2026-12-14',
      title: 'Lunch Break',
      description: null,
      startDate: '2026-12-14',
      endDate: '2026-12-14',
      startTime: '12:30',
      endTime: '13:30',
      categoryId: null,
      categoryName: 'Lunch',
      color: '#FDE68A',
      sessionKind: 'lunch',
      reminderEnabled: true,
      reminderMinutesBefore: 5,
      isRecurring: false,
      recurrenceRuleId: null,
      recurrenceDaysOfWeek: [],
      recurrenceEndDate: null,
      isException: false,
      completed: false,
      completedAt: null,
      allowOverlap: false,
    },
  ];

  const stats = computeDayCounts(sampleTasks, '2026-12-14', '2026-12-14', 14 * 60);
  assert.equal(stats.totalApplicable, 1);
  assert.equal(stats.completedApplicable, 1);
  assert.equal(stats.missedApplicable, 0);
  assert.equal(stats.percentage, 100);
  assert.equal(stats.allCompleted, true);
  assert.equal(stats.breaksTotal, 1);
});

test('evaluateDueRemindersForDay triggers before_start, start, lunch copy, and skips completed tasks', () => {
  const basePrefs = {
    user_id: 'u1',
    browser_enabled: 1,
    push_enabled: 1,
    remind_before_session: 1,
    remind_before_minutes: 5,
    remind_on_start: 1,
    remind_on_ending: 1,
    remind_ending_minutes: 10,
    remind_on_end: 1,
    remind_next_session: 1,
    lunch_reminders: 1,
    break_reminders: 1,
    daily_celebration_enabled: 1,
    sound_enabled: 1,
    quiet_hours_enabled: 0,
    quiet_hours_start: '23:00:00',
    quiet_hours_end: '07:00:00',
    timezone: 'UTC',
  } as unknown as Parameters<typeof evaluateDueRemindersForDay>[1];

  const tasks: ExpandedTaskOccurrence[] = [
    {
      occurrenceId: 't1__2026-12-14',
      taskId: 't1',
      userId: 'u1',
      occurrenceDate: '2026-12-14',
      title: 'Coding',
      description: null,
      startDate: '2026-12-14',
      endDate: '2026-12-14',
      startTime: '09:00',
      endTime: '10:00',
      categoryId: null,
      categoryName: 'Coding',
      color: '#7DD3FC',
      sessionKind: 'work',
      reminderEnabled: true,
      reminderMinutesBefore: 5,
      isRecurring: false,
      recurrenceRuleId: null,
      recurrenceDaysOfWeek: [],
      recurrenceEndDate: null,
      isException: false,
      completed: false,
      completedAt: null,
      allowOverlap: false,
    },
    {
      occurrenceId: 't2__2026-12-14',
      taskId: 't2',
      userId: 'u1',
      occurrenceDate: '2026-12-14',
      title: 'Lunch',
      description: null,
      startDate: '2026-12-14',
      endDate: '2026-12-14',
      startTime: '12:30',
      endTime: '13:30',
      categoryId: null,
      categoryName: 'Lunch',
      color: '#FDE68A',
      sessionKind: 'lunch',
      reminderEnabled: true,
      reminderMinutesBefore: 5,
      isRecurring: false,
      recurrenceRuleId: null,
      recurrenceDaysOfWeek: [],
      recurrenceEndDate: null,
      isException: false,
      completed: false,
      completedAt: null,
      allowOverlap: false,
    },
    {
      occurrenceId: 't3__2026-12-14',
      taskId: 't3',
      userId: 'u1',
      occurrenceDate: '2026-12-14',
      title: 'Completed Task',
      description: null,
      startDate: '2026-12-14',
      endDate: '2026-12-14',
      startTime: '15:00',
      endTime: '16:00',
      categoryId: null,
      categoryName: 'Study',
      color: '#93C5FD',
      sessionKind: 'work',
      reminderEnabled: true,
      reminderMinutesBefore: 5,
      isRecurring: false,
      recurrenceRuleId: null,
      recurrenceDaysOfWeek: [],
      recurrenceEndDate: null,
      isException: false,
      completed: true,
      completedAt: '2026-12-14 14:50:00',
      allowOverlap: false,
    },
  ];

  const beforeStart = evaluateDueRemindersForDay(tasks, basePrefs, 8 * 60 + 55, '2026-12-14');
  assert.equal(beforeStart.length, 1);
  assert.equal(beforeStart[0].type, 'before_start');
  assert.match(beforeStart[0].body, /starts in 5 minutes/);

  const lunchStart = evaluateDueRemindersForDay(tasks, basePrefs, 12 * 60 + 30, '2026-12-14');
  assert.equal(lunchStart.length, 1);
  assert.match(lunchStart[0].body, /time for your lunch/i);

  const completedCheck = evaluateDueRemindersForDay(tasks, basePrefs, 15 * 60, '2026-12-14');
  assert.equal(completedCheck.length, 0);
});

test('listenServer binds once and rejects EADDRINUSE before starting scheduler', async () => {
  const server1 = http.createServer(createApp());
  let startCount1 = 0;
  await listenServer(server1, 0, () => {
    startCount1 += 1;
  });
  assert.equal(startCount1, 1);

  const address = server1.address() as { port: number };
  const server2 = http.createServer(createApp());
  let startCount2 = 0;

  try {
    await assert.rejects(
      () =>
        listenServer(server2, address.port, () => {
          startCount2 += 1;
        }),
      (err: NodeJS.ErrnoException) => err.code === 'EADDRINUSE',
    );
    assert.equal(startCount2, 0);
  } finally {
    server2.close();
    await new Promise<void>((resolve) => server1.close(() => resolve()));
  }
});
