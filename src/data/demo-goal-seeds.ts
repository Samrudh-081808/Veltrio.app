import demoGoals from './demo-goals.json';
import type { Goal } from '../features/habits/habit-storage';

export const DEMO_QUICK_GOALS = demoGoals.quickGoals as Goal[];
export const DEMO_LONG_TERM_GOALS = demoGoals.longTermGoals as Goal[];

/** Seeds goals only in the isolated demo session. */
export function seedDemoGoalsIfEmpty(existingGoals: Goal[] | undefined): Goal[] {
  if (existingGoals?.length) return existingGoals;
  return structuredClone([...DEMO_QUICK_GOALS, ...DEMO_LONG_TERM_GOALS]);
}
