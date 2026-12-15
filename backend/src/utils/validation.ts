import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^\d{2}:\d{2}(:\d{2})?$/;
const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

export const signupSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  displayName: z.string().trim().min(1, 'Name is required').max(120),
  timezone: z.string().trim().max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
  password: z.string().min(1, 'Password is required').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Invalid reset token'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  studyGoal: z.string().trim().max(255).nullable().optional(),
  avatarTheme: z.enum(['bell', 'pocket', 'dorayaki', 'ribbon']).optional(),
  timezone: z.string().trim().max(80).optional(),
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(80),
  color: z.string().regex(hexColorRegex, 'Color must be a 6-digit hex code'),
  kind: z.enum(['work', 'lunch', 'break']).default('work'),
});

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(255),
  description: z.string().trim().max(2000).nullable().optional(),
  startDate: z.string().regex(dateRegex, 'Invalid startDate (YYYY-MM-DD)'),
  endDate: z.string().regex(dateRegex, 'Invalid endDate (YYYY-MM-DD)').optional(),
  startTime: z.string().regex(timeRegex, 'Invalid startTime (HH:MM)'),
  endTime: z.string().regex(timeRegex, 'Invalid endTime (HH:MM)'),
  categoryId: z.string().uuid().nullable().optional(),
  color: z.string().regex(hexColorRegex).default('#A5D8FF'),
  sessionKind: z.enum(['work', 'lunch', 'break']).default('work'),
  reminderEnabled: z.boolean().default(true),
  reminderMinutesBefore: z.number().int().min(0).max(120).default(5),
  isRecurring: z.boolean().default(false),
  recurrenceDaysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  recurrenceEndDate: z.string().regex(dateRegex).nullable().optional(),
  allowOverlap: z.boolean().default(false),
});

export const taskUpdateSchema = taskCreateSchema.partial().extend({
  editScope: z.enum(['single', 'series']).optional(),
  occurrenceDate: z.string().regex(dateRegex).optional(),
});

export const toggleCompletionSchema = z.object({
  occurrenceDate: z.string().regex(dateRegex, 'Invalid occurrenceDate (YYYY-MM-DD)'),
  completed: z.boolean(),
});

export const notificationPrefsSchema = z.object({
  browserEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  remindBeforeSession: z.boolean().optional(),
  remindBeforeMinutes: z.number().int().min(1).max(60).optional(),
  remindOnStart: z.boolean().optional(),
  remindOnEnding: z.boolean().optional(),
  remindEndingMinutes: z.number().int().min(1).max(30).optional(),
  remindOnEnd: z.boolean().optional(),
  remindNextSession: z.boolean().optional(),
  lunchReminders: z.boolean().optional(),
  breakReminders: z.boolean().optional(),
  dailyCelebrationEnabled: z.boolean().optional(),
  soundEnabled: z.boolean().optional(),
  quietHoursEnabled: z.boolean().optional(),
  quietHoursStart: z.string().regex(timeRegex).optional(),
  quietHoursEnd: z.string().regex(timeRegex).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(700),
  keys: z.object({
    p256dh: z.string().min(1).max(255),
    auth: z.string().min(1).max(255),
  }),
});

export const personalTaskCreateSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(255),
  description: z.string().trim().max(2000).nullable().optional(),
  dueDate: z.string().regex(dateRegex, 'Invalid dueDate (YYYY-MM-DD)'),
  reminderTime: z.string().regex(timeRegex, 'Invalid reminderTime (HH:MM)'),
  reminderEnabled: z.boolean().default(true),
});

export const personalTaskUpdateSchema = personalTaskCreateSchema.partial().extend({
  status: z.enum(['pending', 'completed']).optional(),
});

export const personalTaskStatusSchema = z.object({
  status: z.enum(['pending', 'completed']),
});

export const personalTaskRemindAgainSchema = z.object({
  dueDate: z.string().regex(dateRegex, 'Invalid dueDate (YYYY-MM-DD)'),
  reminderTime: z.string().regex(timeRegex, 'Invalid reminderTime (HH:MM)'),
});

export const monthlyTaskCreateSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  weekNumber: z.number().int().min(1).max(6),
  title: z.string().trim().min(1, 'Task title is required').max(255),
  description: z.string().trim().max(2000).nullable().optional(),
  color: z.string().regex(hexColorRegex).default('#93C5FD'),
});

export const monthlyTaskUpdateSchema = z.object({
  year: z.number().int().min(2000).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
  weekNumber: z.number().int().min(1).max(6).optional(),
  title: z.string().trim().min(1, 'Task title is required').max(255).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  color: z.string().regex(hexColorRegex).optional(),
  status: z.enum(['pending', 'completed']).optional(),
});

export const monthlyTaskStatusSchema = z.object({
  status: z.enum(['pending', 'completed']),
});
