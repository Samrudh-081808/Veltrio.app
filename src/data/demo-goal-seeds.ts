import type { Goal, GoalSubStep } from '../features/habits/habit-storage';

const DEMO_TODAY = '2026-11-24';
const DEMO_COLORS = ['#ff795f', '#ffd044', '#b7f33a', '#36d6aa', '#47b6f2', '#a47cf3', '#ec5e9c', '#e5ddc7'];

const QUICK_GOAL_TITLES = [
  'Read ten pages', 'Take a short walk', 'Review today’s notes', 'Stretch for five minutes', 'Write a journal entry',
  'Tidy the desk', 'Drink a glass of water', 'Prepare tomorrow’s lunch', 'Practice a new word', 'Finish one small task',
  'Plan the day', 'Water the plants', 'Clear the inbox', 'Pack the work bag', 'Take a screen break',
  'Make the bed', 'Listen to a short lesson', 'Review the calendar', 'Sort one drawer', 'Send a thoughtful message',
  'Do a breathing exercise', 'Prep a healthy snack', 'Read one article', 'Update the task list', 'Wipe the kitchen counter',
  'Practice handwriting', 'Step outside for fresh air', 'Save one useful link', 'Clean the water bottle', 'Set out clothes for tomorrow',
  'Do ten squats', 'Review a vocabulary card', 'Write down one idea', 'Organize the downloads folder', 'Take vitamins',
  'Check the weekly budget', 'Put away five items', 'Practice an instrument', 'Sketch for ten minutes', 'Make a cup of tea mindfully',
  'Read a chapter', 'Sweep one room', 'Back up an important file', 'Reply to one pending email', 'Do a quick mobility routine',
  'Prepare the study space', 'Learn one keyboard shortcut', 'Update a project note', 'Walk after lunch', 'Review one flashcard set',
  'Write a gratitude note', 'Refill the water bottle', 'Clear the bedside table', 'Plan tomorrow’s first task', 'Check in with a friend',
  'Practice a language phrase', 'Clean the phone screen', 'Sort today’s photos', 'Review one lesson', 'Take the stairs once',
  'Add one item to the shopping list', 'Put fresh sheets on the bed', 'Read a poem', 'Do a five-minute cleanup', 'Log today’s spending',
  'Set a focus timer', 'Stretch before bed', 'Write a project update', 'Choose a healthy breakfast', 'Organize one shelf',
  'Practice mindful eating', 'Review a saved note', 'Take a short movement break', 'Check tomorrow’s weather', 'Clean the keyboard',
  'Write a short plan', 'Read about a new topic', 'Put laundry in the basket', 'Prepare the coffee area', 'Do a posture reset',
  'Review one personal goal', 'Update a habit note', 'Sort the mail', 'Plan a screen-free hour', 'Learn a new recipe step',
  'Walk around the block', 'Write a quick reflection', 'Delete five unused files', 'Choose tomorrow’s outfit', 'Make a small donation',
  'Practice a calming breath', 'Review the meal plan', 'Clean one kitchen item', 'Save today’s work', 'Send a thank-you message',
  'Pick tomorrow’s reading', 'Put the phone away for ten minutes', 'Celebrate one small win', 'Set a bedtime reminder', 'Take a mindful pause',
];

const LONG_TERM_TITLES = [
  'Complete a personal development sprint', 'Build a consistent study schedule', 'Finish an introductory programming course',
  'Create a weekly budgeting habit', 'Complete a 30-day reading challenge', 'Train for a first 5K run',
  'Build a personal portfolio website', 'Learn conversational Spanish basics', 'Save an emergency fund',
  'Finish a creative writing project', 'Prepare thoroughly for semester exams', 'Learn spreadsheet essentials',
  'Volunteer regularly in the community', 'Improve my sleep schedule', 'Complete a beginner photography course',
  'Plan and take a weekend trip', 'Build a simple mobile app', 'Read twelve books this year',
  'Practice public speaking confidently', 'Create a home workout routine', 'Complete a summer internship application round',
  'Learn to cook ten reliable recipes', 'Declutter and organize my workspace', 'Earn a first-aid certificate',
  'Grow a small herb garden', 'Complete an online design course', 'Save for a new laptop', 'Run a 10K race',
  'Build and share a useful side project', 'Learn basic sign language', 'Plan a community event',
];

const LONG_TERM_STEP_TITLES = [
  ['Choose a learning resource', 'Set a weekly schedule', 'Complete the first module', 'Review progress'],
  ['Define the target outcome', 'Break the work into weeks', 'Complete the first checkpoint', 'Share the result'],
  ['Gather the materials', 'Create a simple plan', 'Finish the first section', 'Reflect and adjust'],
  ['Research the next step', 'Set a realistic practice goal', 'Complete a practice session', 'Record what I learned'],
  ['Choose a starting point', 'Make the first draft', 'Get feedback', 'Finish the final version'],
  ['Pick a date', 'Prepare the essentials', 'Practice consistently', 'Review the result'],
];

const makeDate = (offsetDays: number): string => {
  const date = new Date(`${DEMO_TODAY}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
};

function makeSteps(goalId: string, index: number, completeCount: number): GoalSubStep[] {
  const source = LONG_TERM_STEP_TITLES[index % LONG_TERM_STEP_TITLES.length];
  const total = 3 + (index % 4);
  return Array.from({ length: total }, (_, stepIndex) => ({
    id: `${goalId}-step-${stepIndex + 1}`,
    title: source[stepIndex % source.length] + (stepIndex >= source.length ? ` ${Math.floor(stepIndex / source.length) + 1}` : ''),
    completed: stepIndex < completeCount,
  }));
}

export const DEMO_QUICK_GOALS: Goal[] = QUICK_GOAL_TITLES.map((title, index) => {
  const completed = index < 32;
  return {
    id: `demo-quick-${String(index + 1).padStart(3, '0')}`,
    title,
    description: index % 3 === 0 ? 'A small, achievable step for today.' : undefined,
    color: DEMO_COLORS[index % DEMO_COLORS.length],
    type: 'quick',
    completed,
    ...(completed ? { completedAt: `${DEMO_TODAY}T${String(8 + (index % 10)).padStart(2, '0')}:${String((index * 7) % 60).padStart(2, '0')}:00.000Z` } : {}),
    createdOn: makeDate(-Math.min(30, 1 + (index % 30))),
  };
});

export const DEMO_LONG_TERM_GOALS: Goal[] = LONG_TERM_TITLES.map((title, index) => {
  const id = `demo-long-${String(index + 1).padStart(2, '0')}`;
  const completed = index < 5;
  const progressTarget = 3 + (index % 4);
  const progress = completed ? progressTarget : index === 5 ? 2 : 0;
  const targetDate = index < 5 ? makeDate(-140 + index * 24) : makeDate(14 + (index - 5) * 19);
  return {
    id,
    title,
    description: 'A longer-term milestone with clear checkpoints.',
    color: DEMO_COLORS[(index + 3) % DEMO_COLORS.length],
    type: 'long-term',
    targetDate,
    completed,
    ...(completed ? { completedAt: `${targetDate}T16:30:00.000Z` } : {}),
    createdOn: makeDate(-180),
    progress,
    progressTarget,
    subSteps: makeSteps(id, index, progress),
  };
});

/** Returns demo seeds only when the supplied store has no saved goals at all. */
export function seedDemoGoalsIfEmpty(existingGoals: Goal[] | undefined): Goal[] {
  if (existingGoals?.length) return existingGoals;
  return [...DEMO_QUICK_GOALS, ...DEMO_LONG_TERM_GOALS].map((goal) => structuredClone(goal));
}
