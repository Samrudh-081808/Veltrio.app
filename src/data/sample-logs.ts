import { addDays, isScheduledOn } from '../features/habits/habit-calculations';
import type { DateKey, HabitLog } from '../features/habits/habit-types';
import { sampleHabits } from './sample-habits';

export const SAMPLE_TODAY: DateKey = '2026-11-19';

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
  let hash = 0;
  for (const character of `${habitId}:${date}`) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash % 100 < 73;
}

function buildLogs(): HabitLog {
  const logs: HabitLog = {};
  const setValue = (date: DateKey, habitId: string, value: number): void => {
    logs[date] ??= {};
    logs[date][habitId] = value;
  };

  for (const habit of sampleHabits) {
    // Seed a varied but repeatable history for the Year and Insights screens.
    for (let age = 90; age >= 1; age -= 1) {
      const date = addDays(SAMPLE_TODAY, -age);
      if (isScheduledOn(habit, date) && deterministicCompletion(habit.id, date)) {
        setValue(date, habit.id, habit.target);
      }
    }

    // Guarantee the example streaks visible in the supplied reference.
    let cursor = SAMPLE_TODAY;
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
