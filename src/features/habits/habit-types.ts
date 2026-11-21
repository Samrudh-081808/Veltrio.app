export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type HabitType = 'check' | 'minutes' | 'count';
export type TimeOfDay = 'Morning' | 'Afternoon' | 'Evening' | 'Any time';

/** A habit's stable settings. Daily progress is stored separately in HabitLog. */
export type Habit = {
  id: string;
  name: string;
  icon: string;
  color: string;
  colorName: string;
  scheduleDays: Weekday[];
  timeOfDay: TimeOfDay;
  type: HabitType;
  target: number;
  unit?: string;
  createdOn: DateKey;
  pausePeriods?: Array<{ start: DateKey; end?: DateKey }>;
  /** Target and scheduled weekdays as they changed over time. */
  settingsHistory?: Array<{ effectiveFrom: DateKey; target: number; scheduleDays: Weekday[] }>;
  archived?: boolean;
  archivePeriods?: Array<{ start: DateKey; end?: DateKey }>;
};

/** Local calendar date formatted as YYYY-MM-DD. */
export type DateKey = `${number}-${number}-${number}`;

/** One habit's recorded amount for a date. Check habits use 0 or 1. */
export type HabitLog = Record<string, Record<string, number>>;

export type HabitDayProgress = {
  habitId: string;
  date: DateKey;
  scheduled: boolean;
  value: number;
  target: number;
  complete: boolean;
  fraction: number;
};

export type DailySummary = {
  date: DateKey;
  due: number;
  complete: number;
  fraction: number;
  perfect: boolean;
};
