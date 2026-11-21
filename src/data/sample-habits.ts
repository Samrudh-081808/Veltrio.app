import type { Habit } from '../features/habits/habit-types';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6] as const;
const WEEKDAYS = [1, 2, 3, 4, 5] as const;
const MON_TO_SAT = [1, 2, 3, 4, 5, 6] as const;

export const sampleHabits: Habit[] = [
  { id: 'wake', name: 'Up by 6:30', icon: 'sunrise', color: 'var(--color-yellow)', colorName: 'yellow', scheduleDays: [...WEEKDAYS], timeOfDay: 'Morning', type: 'check', target: 1, createdOn: '2025-11-01' },
  { id: 'meditate', name: 'Meditate', icon: 'brain', color: 'var(--color-violet)', colorName: 'violet', scheduleDays: [...EVERY_DAY], timeOfDay: 'Morning', type: 'minutes', target: 10, unit: 'min', createdOn: '2025-11-01' },
  { id: 'move', name: 'Move 30 minutes', icon: 'activity', color: 'var(--color-coral)', colorName: 'coral', scheduleDays: [...MON_TO_SAT], timeOfDay: 'Morning', type: 'minutes', target: 30, unit: 'min', createdOn: '2025-11-01' },
  { id: 'spanish', name: 'Spanish lesson', icon: 'languages', color: 'var(--color-pink)', colorName: 'pink', scheduleDays: [...WEEKDAYS], timeOfDay: 'Afternoon', type: 'check', target: 1, createdOn: '2026-03-02' },
  { id: 'reading', name: 'Read 20 pages', icon: 'book-open', color: 'var(--color-lime)', colorName: 'lime', scheduleDays: [...EVERY_DAY], timeOfDay: 'Evening', type: 'check', target: 1, createdOn: '2025-11-01' },
  { id: 'journal', name: 'Journal', icon: 'pen-line', color: 'var(--color-mint)', colorName: 'mint', scheduleDays: [...EVERY_DAY], timeOfDay: 'Evening', type: 'check', target: 1, createdOn: '2026-06-01' },
  { id: 'water', name: 'Drink water', icon: 'droplets', color: 'var(--color-blue)', colorName: 'blue', scheduleDays: [...EVERY_DAY], timeOfDay: 'Any time', type: 'count', target: 8, unit: 'glasses', createdOn: '2025-11-01' },
];
