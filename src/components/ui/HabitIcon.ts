export const habitIcons = [
  ['sunrise', 'Sunrise'], ['brain', 'Brain'], ['activity', 'Activity'], ['droplets', 'Water'], ['book-open', 'Book'],
  ['languages', 'Languages'], ['pen-line', 'Write'], ['mountain', 'Mountain'], ['glasses', 'Glasses'], ['dumbbell', 'Exercise'],
  ['bike', 'Bike'], ['heart', 'Heart'], ['leaf', 'Leaf'], ['salad', 'Salad'], ['apple', 'Apple'], ['coffee', 'Coffee'],
  ['bed', 'Bed'], ['phone', 'Call'], ['smartphone', 'Phone'], ['pill', 'Medicine'], ['music', 'Music'], ['link', 'Link'],
  ['palette', 'Art'], ['wallet', 'Wallet'], ['sparkles', 'Sparkles'],
] as const;

export type HabitIconId = (typeof habitIcons)[number][0];

const knownIcons = new Set<string>(habitIcons.map(([id]) => id));
const legacyIcons: Record<string, HabitIconId> = {
  '☀': 'sunrise', '◉': 'brain', '∿': 'activity', '♧': 'droplets', '▣': 'book-open', '文': 'languages',
  '✎': 'pen-line', '△': 'mountain', '♨': 'coffee', '♡': 'heart', '♪': 'music', '⌂': 'bed', '✦': 'sparkles',
  '☾': 'sparkles', '↗': 'link', '✿': 'leaf',
};

export function normalizeHabitIcon(icon: string): HabitIconId {
  if (knownIcons.has(icon)) return icon as HabitIconId;
  return legacyIcons[icon] ?? 'sparkles';
}

export function habitIconLabel(icon: string): string {
  const id = normalizeHabitIcon(icon);
  return habitIcons.find(([candidate]) => candidate === id)?.[1] ?? 'Sparkles';
}

export function renderHabitIcon(icon: string): string {
  const id = normalizeHabitIcon(icon);
  return `<svg class="habit-symbol" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="/icons/habit-set.svg#${id}"></use></svg>`;
}
