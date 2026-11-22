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

export function saveAppData(data: HabitAppData): void {
  if (demoMode) return;
  if (currentUserId) {
    const userId = currentUserId;
    const snapshot = makeData(data.habits, data.logs, data.preferences, data.completionTimes);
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
    }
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
    && typeof value.weekStartsMonday === 'boolean'
    && (value.avatarUrl === undefined || typeof value.avatarUrl === 'string');
}
