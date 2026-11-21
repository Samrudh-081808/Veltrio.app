import type { DateKey, DailySummary, Habit, HabitDayProgress, HabitLog, Weekday } from './habit-types';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function toDateKey(date: Date): DateKey {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}` as DateKey;
}

/** Parse a date key at local noon to avoid daylight-saving boundary shifts. */
export function fromDateKey(key: DateKey): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function addDays(key: DateKey, amount: number): DateKey {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

export function weekdayForDate(key: DateKey): Weekday {
  return fromDateKey(key).getDay() as Weekday;
}

export function isScheduledOn(habit: Habit, date: DateKey): boolean {
  return date >= habit.createdOn && habit.scheduleDays.includes(weekdayForDate(date));
}

export function valueOn(logs: HabitLog, habitId: string, date: DateKey): number {
  return Math.max(0, logs[date]?.[habitId] ?? 0);
}

export function progressOn(habit: Habit, logs: HabitLog, date: DateKey): HabitDayProgress {
  const scheduled = isScheduledOn(habit, date);
  const target = Math.max(1, habit.target);
  const value = valueOn(logs, habit.id, date);
  const fraction = Math.min(1, value / target);

  return {
    habitId: habit.id,
    date,
    scheduled,
    value,
    target,
    complete: scheduled && value >= target,
    fraction,
  };
}

export function dueHabits(habits: Habit[], date: DateKey): Habit[] {
  return habits.filter((habit) => isScheduledOn(habit, date));
}

export function dailySummary(habits: Habit[], logs: HabitLog, date: DateKey): DailySummary {
  const due = dueHabits(habits, date);
  const complete = due.filter((habit) => progressOn(habit, logs, date).complete).length;
  const perfect = due.length > 0 && complete === due.length;

  return {
    date,
    due: due.length,
    complete,
    fraction: due.length === 0 ? 0 : complete / due.length,
    perfect,
    points: complete * 10 + (perfect ? 20 : 0),
  };
}

export function completionRate(
  habit: Habit,
  logs: HabitLog,
  from: DateKey,
  through: DateKey,
): number {
  let due = 0;
  let complete = 0;
  for (let cursor = from; cursor <= through; cursor = addDays(cursor, 1)) {
    const state = progressOn(habit, logs, cursor);
    if (state.scheduled) {
      due += 1;
      if (state.complete) complete += 1;
    }
  }
  return due === 0 ? 0 : complete / due;
}

/** Consecutive scheduled completions ending today or the most recent scheduled day. */
export function currentStreak(habit: Habit, logs: HabitLog, today: DateKey): number {
  let cursor = today;
  if (isScheduledOn(habit, cursor) && !progressOn(habit, logs, cursor).complete) {
    cursor = addDays(cursor, -1);
  }

  let streak = 0;
  for (let checked = 0; checked < 366; checked += 1) {
    if (isScheduledOn(habit, cursor)) {
      if (!progressOn(habit, logs, cursor).complete) break;
      streak += 1;
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(habit: Habit, logs: HabitLog, from: DateKey, through: DateKey): number {
  let best = 0;
  let run = 0;
  for (let cursor = from; cursor <= through; cursor = addDays(cursor, 1)) {
    if (!isScheduledOn(habit, cursor)) continue;
    if (progressOn(habit, logs, cursor).complete) {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return best;
}

export function perfectStreakCount(habits: Habit[], logs: HabitLog, through: DateKey): number {
  let streak = 0;
  for (let cursor = through; cursor >= addDays(through, -365); cursor = addDays(cursor, -1)) {
    if (!dailySummary(habits, logs, cursor).perfect) break;
    streak += 1;
  }
  return streak;
}

export function scheduleLabel(days: Weekday[]): string {
  const sorted = [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (sorted.length === 7) return 'EVERY DAY';
  if (sorted.length === 5 && [1, 2, 3, 4, 5].every((day) => sorted.includes(day as Weekday))) return 'WEEKDAYS';
  if (sorted.length === 2 && sorted.includes(0) && sorted.includes(6)) return 'WEEKENDS';
  if (sorted.length === 6 && !sorted.includes(0)) return 'MON TO SAT';
  if (sorted.length === 0) return 'NO DAYS';
  return sorted.map((day) => WEEKDAY_NAMES[day]).join(' · ').toUpperCase();
}

export function daysBetween(start: DateKey, end: DateKey): number {
  return Math.round((fromDateKey(end).getTime() - fromDateKey(start).getTime()) / DAY_MS);
}
