import type { Habit } from '../../features/habits/habit-types';
import { progressOn } from '../../features/habits/habit-calculations';
import type { DateKey, HabitLog } from '../../features/habits/habit-types';

export function renderProgressRing(habits: Habit[], logs: HabitLog, date: DateKey): string {
  const completed = habits.filter((habit) => progressOn(habit, logs, date).complete).length;
  const total = habits.length;
  const progress = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  const segmentSize = total > 0 ? 100 / total : 100;
  const segments = habits.flatMap((habit, index) => {
    const start = index * segmentSize;
    const end = (index + 1) * segmentSize;
    const gap = Math.min(1.2, segmentSize * 0.12);
    const color = progressOn(habit, logs, date).complete ? habit.color : '#35353b';
    return [`${color} ${start}% ${Math.max(start, end - gap)}%`, `transparent ${Math.max(start, end - gap)}% ${end}%`];
  }).join(', ') || '#35353b 0 100%';
  return `
    <div class="progress-ring" style="--progress: ${progress}%; background: conic-gradient(from -90deg, ${segments})" role="img" aria-label="${completed} of ${total} habits complete">
      <div class="progress-ring__center"><strong>${completed}<span>/${total}</span></strong><small>DONE TODAY</small></div>
    </div>
  `;
}
