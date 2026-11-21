import { addDays, isScheduledOn, toDateKey } from '../features/habits/habit-calculations';
import type { DateKey, HabitLog } from '../features/habits/habit-types';
import { sampleHabits } from './sample-habits';

/** Stable end date for the generated demo history; app Today comes from the real clock. */
export const SAMPLE_TODAY: DateKey = '2026-11-19';
export const TODAY: DateKey = toDateKey(new Date());

const targetStreaks: Record<string, number> = {
  wake: 13,
  meditate: 24,
  move: 10,
  spanish: 17,
  reading: 42,
  journal: 8,
  water: 8,
};

function deterministicCompletion(habitId: string, date: DateKey): boolean {
  let seed = 2166136261;
  for (const character of `${habitId}:${date}`) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619) >>> 0;
  seed = (seed + 0x6d2b79f5) >>> 0;
  let value = Math.imul(seed ^ seed >>> 15, seed | 1);
  value ^= value + Math.imul(value ^ value >>> 7, value | 61);
  const random = ((value ^ value >>> 14) >>> 0) / 4294967296;
  return random < 0.73;
}

function buildLogs(): HabitLog {
  const logs: HabitLog = {};
  const setValue = (date: DateKey, habitId: string, value: number): void => {
    logs[date] ??= {};
    logs[date][habitId] = value;
  };

  for (const habit of sampleHabits) {
    // Seed the full history from each habit's displayed start date.
    for (let date = habit.createdOn; date < TODAY; date = addDays(date, 1)) {
      if (isScheduledOn(habit, date) && deterministicCompletion(habit.id, date)) {
        setValue(date, habit.id, habit.target);
      }
    }
  }

  // Give the demo believable current streaks ending yesterday. Keep today
  // unlogged so it remains an open day for the user.
  for (const habit of sampleHabits) {
    let cursor = addDays(TODAY, -1);
    let remaining = targetStreaks[habit.id];
    while (remaining > 0) {
      if (isScheduledOn(habit, cursor)) {
        setValue(cursor, habit.id, habit.target);
        remaining -= 1;
      }
      cursor = addDays(cursor, -1);
    }
  }

  // Match the illustrated current-day dashboard: five complete; water is 6/8.
  setValue(SAMPLE_TODAY, 'wake', 1);
  setValue(SAMPLE_TODAY, 'meditate', 10);
  setValue(SAMPLE_TODAY, 'move', 30);
  setValue(SAMPLE_TODAY, 'spanish', 1);
  setValue(SAMPLE_TODAY, 'reading', 1);
  setValue(SAMPLE_TODAY, 'journal', 0);
  setValue(SAMPLE_TODAY, 'water', 6);

  return logs;
}

export const sampleLogs = buildLogs();
