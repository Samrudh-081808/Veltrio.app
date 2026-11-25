import type { Habit, HabitLog } from './habit-types';
import { requireSupabase } from '../../supabase/client';

const STORAGE_KEY = 'habitlark.website.v1';
let demoMode = false;
let currentUserId: string | null = null;
let pendingCloudSave: number | undefined;
let pendingCloudWrite: { userId: string; data: HabitAppData } | undefined;
let cloudSaveQueue = Promise.resolve();

export function setDemoMode(enabled: boolean): void {
  demoMode = enabled;
  if (enabled) currentUserId = null;
}

export function setStorageUser(userId: string | null): void {
  currentUserId = userId;
}

export type AppPreferences = {
  name: string;
  weekStartsMonday: boolean;
  avatarUrl?: string;
  focusTimerColor?: string;
};

export type HabitAppData = {
  version: 1;
  habits: Habit[];
  logs: HabitLog;
  preferences: AppPreferences;
  completionTimes?: Record<string, Record<string, string>>;
  goals?: Goal[];
};

export type Goal = {
  id: string;
  title: string;
  icon?: string;
  description?: string;
  color?: string;
  type: 'quick' | 'long-term';
  targetDate?: string;
  completed: boolean;
  completedAt?: string;
  createdOn: string;
  progress?: number;
  progressTarget?: number;
  subSteps?: GoalSubStep[];
};

export type GoalSubStep = {
  id: string;
  title: string;
  targetDate?: string;
  doneAt?: string;
  completed: boolean;
};

export type AppDataCheck = {
  label: string;
  state: 'passed' | 'warning' | 'failed';
  detail: string;
};

export type AppDataInspection = {
  valid: boolean;
  data?: HabitAppData;
  checks: AppDataCheck[];
  habitCount: number;
  checkInCount: number;
};

export const defaultPreferences: AppPreferences = {
  name: 'Lucia',
  weekStartsMonday: true,
};

export function loadAppData(fallbackHabits: Habit[], fallbackLogs: HabitLog): HabitAppData {
  if (demoMode || currentUserId) return makeData(fallbackHabits, fallbackLogs, defaultPreferences);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeData(fallbackHabits, fallbackLogs, defaultPreferences);
    return parseAppData(raw);
  } catch {
    return makeData(fallbackHabits, fallbackLogs, defaultPreferences);
  }
}

export function loadLocalAppData(): HabitAppData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseAppData(raw) : null;
  } catch {
    return null;
  }
}

export function clearLocalAppData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Clearing browser storage is best-effort when storage is unavailable.
  }
}

export function saveAppData(data: HabitAppData): void {
  if (demoMode) return;
  if (currentUserId) {
    const userId = currentUserId;
    const snapshot = makeData(data.habits, data.logs, data.preferences, data.completionTimes, data.goals);
    pendingCloudWrite = { userId, data: snapshot };
    if (pendingCloudSave !== undefined) window.clearTimeout(pendingCloudSave);
    pendingCloudSave = window.setTimeout(() => {
      pendingCloudSave = undefined;
      queueCloudWrite();
    }, 350);
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // The app remains usable in memory if browser storage is unavailable.
  }
}

export async function flushCloudSaves(): Promise<void> {
  if (pendingCloudSave !== undefined) window.clearTimeout(pendingCloudSave);
  pendingCloudSave = undefined;
  queueCloudWrite();
  await cloudSaveQueue;
}

function queueCloudWrite(): void {
  const write = pendingCloudWrite;
  if (!write) return;
  pendingCloudWrite = undefined;
  cloudSaveQueue = cloudSaveQueue.then(() => saveAccountData(write.userId, write.data)).catch((error: unknown) => {
    window.dispatchEvent(new CustomEvent('veltrio:cloud-save-error', { detail: error }));
  });
}

export async function loadAccountData(userId: string): Promise<HabitAppData | null> {
  const { data, error } = await requireSupabase().from('user_app_data').select('data').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return parseAppData(JSON.stringify(data.data));
}

export async function saveAccountData(userId: string, data: HabitAppData): Promise<void> {
  const { error } = await requireSupabase().from('user_app_data').upsert({ user_id: userId, data }, { onConflict: 'user_id' });
  if (error) throw error;
}

export function parseAppData(raw: string): HabitAppData {
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.habits) || !isRecord(parsed.logs)) {
    throw new Error('This file is not a supported Habitlark backup.');
  }
  if (!parsed.habits.every(isHabit) || !isHabitLog(parsed.logs)) {
    throw new Error('The backup contains invalid habit data.');
  }
  const preferences = isPreferences(parsed.preferences)
    ? {
      name: parsed.preferences.name,
      weekStartsMonday: parsed.preferences.weekStartsMonday,
      ...(typeof parsed.preferences.avatarUrl === 'string' ? { avatarUrl: parsed.preferences.avatarUrl } : {}),
      ...(typeof parsed.preferences.focusTimerColor === 'string' && /^#[\da-f]{6}$/i.test(parsed.preferences.focusTimerColor) ? { focusTimerColor: parsed.preferences.focusTimerColor } : {}),
    }
    : defaultPreferences;
  const completionTimes = isCompletionTimes(parsed.completionTimes) ? parsed.completionTimes : {};
  const goals = isGoals(parsed.goals) ? parsed.goals : [];
  return makeData(parsed.habits, parsed.logs, preferences, completionTimes, goals);
}

export function inspectAppData(raw: string): AppDataInspection {
  const checks: AppDataCheck[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
    checks.push({ label: 'JSON file', state: 'passed', detail: 'The file can be read.' });
  } catch {
    return {
      valid: false,
      checks: [{ label: 'JSON file', state: 'failed', detail: 'The file is not valid JSON.' }],
      habitCount: 0,
      checkInCount: 0,
    };
  }

  if (!isRecord(parsed)) {
    checks.push({ label: 'Veltrio backup format', state: 'failed', detail: 'Expected a JSON object at the top level.' });
    return { valid: false, checks, habitCount: 0, checkInCount: 0 };
  }

  const rootShapeOk = parsed.version === 1 && Array.isArray(parsed.habits) && isRecord(parsed.logs);
  checks.push({
    label: 'Veltrio backup format',
    state: rootShapeOk ? 'passed' : 'failed',
    detail: rootShapeOk ? 'Version 1 backup structure found.' : 'Expected version 1 with habits and daily check-ins.',
  });
  if (!rootShapeOk) return { valid: false, checks, habitCount: 0, checkInCount: 0 };

  const rawHabits = parsed.habits as unknown[];
  const habitsOk = rawHabits.every(isHabit)
    && rawHabits.every((habit) => habit.name.trim().length > 0 && isHabitDatesValid(habit));
  const habits = rawHabits as Habit[];
  checks.push({
    label: 'Habit details',
    state: habitsOk ? 'passed' : 'failed',
    detail: habitsOk ? `${habits.length} habit${habits.length === 1 ? '' : 's'} use Veltrio’s habit fields.` : 'At least one habit has missing or unsupported fields, dates, or targets.',
  });
  if (!habitsOk) return { valid: false, checks, habitCount: habits.length, checkInCount: 0 };

  const ids = habits.map((habit) => habit.id);
  const uniqueIds = new Set(ids).size === ids.length;
  checks.push({
    label: 'Habit identifiers',
    state: uniqueIds ? 'passed' : 'failed',
    detail: uniqueIds ? 'Every habit has a unique ID.' : 'Duplicate habit IDs would mix habits together.',
  });
  if (!uniqueIds) return { valid: false, checks, habitCount: habits.length, checkInCount: 0 };

  const habitsById = new Map(habits.map((habit) => [habit.id, habit]));
  const rawLogs = parsed.logs as Record<string, unknown>;
  const logs = rawLogs as HabitLog;
  const checkInCount = Object.values(logs).reduce((sum, day) => sum + (isRecord(day)
    ? Object.values(day).filter((amount) => typeof amount === 'number' && amount > 0).length
    : 0), 0);
  const logsOk = isHabitLog(rawLogs) && Object.entries(rawLogs as HabitLog).every(([date, day]) => isDateKey(date)
    && Object.entries(day).every(([habitId, amount]) => {
      const habit = habitsById.get(habitId);
      return Boolean(habit) && (habit?.type !== 'check' || amount === 0 || amount === 1);
    }));
  checks.push({
    label: 'Daily check-ins',
    state: logsOk ? 'passed' : 'failed',
    detail: logsOk ? `${checkInCount} recorded check-in${checkInCount === 1 ? '' : 's'} link to a habit.` : 'A check-in has an invalid date, value, or habit ID.',
  });
  if (!logsOk) return { valid: false, checks, habitCount: habits.length, checkInCount };

  const rawPreferences = parsed.preferences;
  const preferencesOk = isPreferences(rawPreferences) && rawPreferences.name.trim().length > 0;
  checks.push({
    label: 'Preferences',
    state: preferencesOk ? 'passed' : 'failed',
    detail: preferencesOk ? 'Display name and week-start preference are valid.' : 'Preferences are missing or use an unsupported format.',
  });
  if (!preferencesOk) return { valid: false, checks, habitCount: habits.length, checkInCount };

  const completionTimesOk = parsed.completionTimes === undefined || isCompletionTimes(parsed.completionTimes);
  checks.push({
    label: 'Completion timestamps',
    state: completionTimesOk ? (parsed.completionTimes === undefined ? 'warning' : 'passed') : 'failed',
    detail: completionTimesOk
      ? parsed.completionTimes === undefined ? 'No timestamps in this backup; Veltrio will import an empty set.' : 'Timestamp data uses the expected format.'
      : 'Timestamp data has an unsupported format.',
  });
  if (!completionTimesOk) return { valid: false, checks, habitCount: habits.length, checkInCount };

  const completionLinksOk = parsed.completionTimes === undefined || Object.entries(parsed.completionTimes as Record<string, Record<string, string>>)
    .every(([date, day]) => isDateKey(date) && Object.keys(day).every((habitId) => habitsById.has(habitId)));
  checks.push({
    label: 'Timestamp links',
    state: completionLinksOk ? 'passed' : 'failed',
    detail: completionLinksOk ? 'Completion times refer to existing habits and valid dates.' : 'A completion time refers to a missing habit or invalid date.',
  });
  if (!completionLinksOk) return { valid: false, checks, habitCount: habits.length, checkInCount };

  try {
    const data = parseAppData(raw);
    checks.push({ label: 'Import preview', state: 'passed', detail: 'Veltrio can normalize and load this backup.' });
    return { valid: true, data, checks, habitCount: habits.length, checkInCount };
  } catch (error) {
    checks.push({
      label: 'Import preview',
      state: 'failed',
      detail: error instanceof Error ? error.message : 'Veltrio could not load this backup.',
    });
    return { valid: false, checks, habitCount: habits.length, checkInCount };
  }
}

export function downloadBackup(data: HabitAppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `habitlark-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function makeData(habits: Habit[], logs: HabitLog, preferences: AppPreferences, completionTimes: Record<string, Record<string, string>> = {}, goals: Goal[] = []): HabitAppData {
  return {
    version: 1,
    habits: structuredClone(habits),
    logs: structuredClone(logs),
    preferences: { ...preferences },
    completionTimes: structuredClone(completionTimes),
    goals: structuredClone(goals),
  };
}

function isGoals(value: unknown): value is Goal[] {
  return value === undefined || (Array.isArray(value) && value.every((goal) => isRecord(goal)
    && typeof goal.id === 'string' && goal.id.length > 0
    && typeof goal.title === 'string' && goal.title.trim().length > 0
    && (goal.description === undefined || typeof goal.description === 'string')
    && (goal.color === undefined || (typeof goal.color === 'string' && /^#[\da-f]{6}$/i.test(goal.color)))
    && (goal.type === 'quick' || goal.type === 'long-term')
    && (goal.targetDate === undefined || isDateKey(goal.targetDate))
    && (goal.completedAt === undefined || (typeof goal.completedAt === 'string' && Number.isFinite(Date.parse(goal.completedAt))))
    && typeof goal.completed === 'boolean' && isDateKey(goal.createdOn)
    && (goal.progress === undefined || (Number.isFinite(goal.progress) && Number(goal.progress) >= 0))
    && (goal.progressTarget === undefined || (Number.isFinite(goal.progressTarget) && Number(goal.progressTarget) > 0))
    && (goal.subSteps === undefined || (Array.isArray(goal.subSteps) && goal.subSteps.every((step) => isRecord(step)
      && typeof step.id === 'string' && typeof step.title === 'string'
      && (step.targetDate === undefined || isDateKey(step.targetDate))
      && (step.doneAt === undefined || (typeof step.doneAt === 'string' && Number.isFinite(Date.parse(step.doneAt))))
      && typeof step.completed === 'boolean')))));
}

function isCompletionTimes(value: unknown): value is Record<string, Record<string, string>> {
  return isRecord(value) && Object.values(value).every((day) => isRecord(day)
    && Object.values(day).every((time) => typeof time === 'string'));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isHabit(value: unknown): value is Habit {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string'
    && value.id.trim().length > 0
    && typeof value.name === 'string'
    && typeof value.icon === 'string'
    && typeof value.color === 'string'
    && typeof value.colorName === 'string'
    && Array.isArray(value.scheduleDays)
    && value.scheduleDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    && ['Morning', 'Afternoon', 'Evening', 'Any time'].includes(String(value.timeOfDay))
    && ['check', 'count', 'minutes'].includes(String(value.type))
    && typeof value.target === 'number' && Number.isFinite(value.target) && value.target > 0
    && (value.type !== 'check' || value.target === 1)
    && (value.unit === undefined || typeof value.unit === 'string')
    && (value.archived === undefined || typeof value.archived === 'boolean')
    && isPausePeriods(value.pausePeriods)
    && typeof value.createdOn === 'string'
    && isSettingsHistory(value.settingsHistory)
    && isArchivePeriods(value.archivePeriods);
}

function isSettingsHistory(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((setting) => isRecord(setting)
    && isDateKey(setting.effectiveFrom) && typeof setting.target === 'number' && Number.isFinite(setting.target) && setting.target > 0
    && Array.isArray(setting.scheduleDays) && setting.scheduleDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)));
}

function isArchivePeriods(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((period) => isRecord(period)
    && isDateKey(period.start) && (period.end === undefined || isDateKey(period.end))));
}

function isPausePeriods(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((period) => isRecord(period)
    && isDateKey(period.start) && (period.end === undefined || isDateKey(period.end))));
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isHabitDatesValid(habit: Habit): boolean {
  return isDateKey(habit.createdOn)
    && (habit.settingsHistory ?? []).every((setting) => isDateKey(setting.effectiveFrom))
    && (habit.archivePeriods ?? []).every((period) => isDateKey(period.start) && (period.end === undefined || isDateKey(period.end)))
    && (habit.pausePeriods ?? []).every((period) => isDateKey(period.start) && (period.end === undefined || isDateKey(period.end)));
}

function isHabitLog(value: Record<string, unknown>): value is HabitLog {
  return Object.entries(value).every(([, day]) => isRecord(day)
    && Object.values(day).every((amount) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0));
}

function isPreferences(value: unknown): value is AppPreferences {
  return isRecord(value)
    && typeof value.name === 'string'
    && typeof value.weekStartsMonday === 'boolean'
    && (value.avatarUrl === undefined || typeof value.avatarUrl === 'string')
    && (value.focusTimerColor === undefined || (typeof value.focusTimerColor === 'string' && /^#[\da-f]{6}$/i.test(value.focusTimerColor)));
}
