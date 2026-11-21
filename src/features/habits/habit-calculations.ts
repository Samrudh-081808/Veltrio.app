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
  const settings = settingsOn(habit, date);
  const paused = habit.pausePeriods?.some((period) => date >= period.start && (!period.end || date <= period.end)) ?? false;
  const archived = habit.archivePeriods?.some((period) => date >= period.start && (!period.end || date <= period.end)) ?? false;
  return date >= habit.createdOn && !paused && !archived && settings.scheduleDays.includes(weekdayForDate(date));
}

export function settingsOn(habit: Habit, date: DateKey): { target: number; scheduleDays: Weekday[] } {
  const setting = [...(habit.settingsHistory ?? [])]
    .filter((item) => item.effectiveFrom <= date)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
    .at(-1);
  return setting ?? { target: habit.target, scheduleDays: habit.scheduleDays };
}

export function valueOn(logs: HabitLog, habitId: string, date: DateKey): number {
  return Math.max(0, logs[date]?.[habitId] ?? 0);
}

export function progressOn(habit: Habit, logs: HabitLog, date: DateKey): HabitDayProgress {
  const scheduled = isScheduledOn(habit, date);
  const target = Math.max(1, settingsOn(habit, date).target);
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
  };
}

/** Completed scheduled habits through a date; each completed habit/day counts as one task. */
export function completedTaskCount(habits: Habit[], logs: HabitLog, through: DateKey): number {
  let total = 0;
  for (const [date, values] of Object.entries(logs)) {
    if (date > through) continue;
    for (const habit of habits) {
      if ((values[habit.id] ?? 0) > 0 && progressOn(habit, logs, date as DateKey).complete) total += 1;
    }
  }
  return total;
}

/** A perfect day has at least one habit due and every due habit completed. */
export function isPerfectDay(habits: Habit[], logs: HabitLog, date: DateKey): boolean {
  return dailySummary(habits, logs, date).perfect;
}

export function perfectDayCount(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): number {
  let count = 0;
  for (let date = from; date <= through; date = addDays(date, 1)) {
    if (isPerfectDay(habits, logs, date)) count += 1;
  }
  return count;
}

export function longestPerfectStreak(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): number {
  let longest = 0;
  let current = 0;
  for (let date = from; date <= through; date = addDays(date, 1)) {
    current = isPerfectDay(habits, logs, date) ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}

export function completionTotals(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): { due: number; complete: number } {
  let due = 0;
  let complete = 0;
  for (let date = from; date <= through; date = addDays(date, 1)) {
    const summary = dailySummary(habits, logs, date);
    due += summary.due;
    complete += summary.complete;
  }
  return { due, complete };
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
  if (!progressOn(habit, logs, cursor).complete) {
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
  let start = through;
  const todaySummary = dailySummary(habits, logs, through);
  if (!todaySummary.perfect) start = addDays(through, -1);
  let streak = 0;
  for (let cursor = start; cursor >= addDays(start, -365); cursor = addDays(cursor, -1)) {
    if (!isPerfectDay(habits, logs, cursor)) break;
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
