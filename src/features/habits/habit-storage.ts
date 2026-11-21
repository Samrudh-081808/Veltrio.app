import type { Habit, HabitLog } from './habit-types';

const STORAGE_KEY = 'habitlark.website.v1';

export type AppPreferences = {
  name: string;
  weekStartsMonday: boolean;
};

export type HabitAppData = {
  version: 1;
  habits: Habit[];
  logs: HabitLog;
  preferences: AppPreferences;
  completionTimes?: Record<string, Record<string, string>>;
};

export const defaultPreferences: AppPreferences = {
  name: 'Lucia',
  weekStartsMonday: true,
};

export function loadAppData(fallbackHabits: Habit[], fallbackLogs: HabitLog): HabitAppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeData(fallbackHabits, fallbackLogs, defaultPreferences);
    return parseAppData(raw);
  } catch {
    return makeData(fallbackHabits, fallbackLogs, defaultPreferences);
  }
}

export function saveAppData(data: HabitAppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // The app remains usable in memory if browser storage is unavailable.
  }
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
    ? { name: parsed.preferences.name, weekStartsMonday: parsed.preferences.weekStartsMonday }
    : defaultPreferences;
  const completionTimes = isCompletionTimes(parsed.completionTimes) ? parsed.completionTimes : {};
  return makeData(parsed.habits, parsed.logs, preferences, completionTimes);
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

function makeData(habits: Habit[], logs: HabitLog, preferences: AppPreferences, completionTimes: Record<string, Record<string, string>> = {}): HabitAppData {
  return {
    version: 1,
    habits: structuredClone(habits),
    logs: structuredClone(logs),
    preferences: { ...preferences },
    completionTimes: structuredClone(completionTimes),
  };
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
    && typeof value.name === 'string'
    && typeof value.icon === 'string'
    && typeof value.color === 'string'
    && typeof value.colorName === 'string'
    && Array.isArray(value.scheduleDays)
    && value.scheduleDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    && ['Morning', 'Afternoon', 'Evening', 'Any time'].includes(String(value.timeOfDay))
    && ['check', 'count', 'minutes'].includes(String(value.type))
    && typeof value.target === 'number'
    && typeof value.createdOn === 'string'
    && isSettingsHistory(value.settingsHistory)
    && isArchivePeriods(value.archivePeriods);
}

function isSettingsHistory(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((setting) => isRecord(setting)
    && typeof setting.effectiveFrom === 'string' && typeof setting.target === 'number'
    && Array.isArray(setting.scheduleDays) && setting.scheduleDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)));
}

function isArchivePeriods(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every((period) => isRecord(period)
    && typeof period.start === 'string' && (period.end === undefined || typeof period.end === 'string')));
}

function isHabitLog(value: Record<string, unknown>): value is HabitLog {
  return Object.entries(value).every(([, day]) => isRecord(day)
    && Object.values(day).every((amount) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0));
}

function isPreferences(value: unknown): value is AppPreferences {
  return isRecord(value)
    && typeof value.name === 'string'
    && typeof value.weekStartsMonday === 'boolean';
}
