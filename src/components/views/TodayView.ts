import type { Habit } from '../../features/habits/habit-types';
import type { DateKey, HabitLog } from '../../features/habits/habit-types';
import { addDays, currentStreak, dueHabits, fromDateKey, isScheduledOn, perfectStreakCount, progressOn, scheduleLabel } from '../../features/habits/habit-calculations';
import { renderProgressRing } from '../ui/ProgressRing';
import { panel } from '../ui/Panel';
import { renderHabitIcon } from '../ui/HabitIcon';

export function renderTodayView(habits: Habit[], logs: HabitLog, date: DateKey, userName = 'Lucia', weekStartsMonday = true): string {
  const dueToday = dueHabits(habits, date);
  const completed = dueToday.filter((habit) => progressOn(habit, logs, date).complete).length;
  const selectedDay = fromDateKey(date);
  const weekOffset = weekStartsMonday ? (selectedDay.getDay() + 6) % 7 : selectedDay.getDay();
  const weekStart = addDays(date, -weekOffset);
  const dateItems = Array.from({ length: 7 }, (_, index) => {
    const key = addDays(weekStart, index);
    const day = fromDateKey(key);
    return { key, day: day.toLocaleDateString('en-US', { weekday: 'narrow' }), date: day.getDate(), state: key === date ? 'selected' : key < date ? 'past' : 'future' };
  });

  const cards = dueToday.map((habit) => {
    const progress = progressOn(habit, logs, date);
    const done = progress.complete;
    return `
    <article class="habit-card habit-card--${habit.type} ${done ? 'is-done' : ''}" style="--habit: ${habit.color}; --progress: ${progress.fraction}" data-habit-card="${habit.id}" data-progress="${progress.fraction}" aria-label="${habit.name}">
      <span class="habit-card__completion-fill" aria-hidden="true"></span>
      <div class="habit-card__top">
        <span class="habit-card__icon" aria-hidden="true">${renderHabitIcon(habit.icon)}</span>
        <span class="habit-streak">${done ? '<img class="card-flame" src="/icons/flame-silhouette.svg" alt="" />' : '<span class="card-flame-emoji" aria-hidden="true">🔥</span>'} ${currentStreak(habit, logs, date)}</span>
      </div>
      <span class="habit-card__completion-burst" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><b>+10</b></span>
      <div class="week-dashes" aria-hidden="true">${dateItems.map((item) => `<i class="${progressOn(habit, logs, item.key).complete ? 'is-complete' : ''} ${isScheduledOn(habit, item.key) ? 'is-scheduled' : ''}"></i>`).join('')}</div>
      <div class="habit-card__meta">${habit.timeOfDay.toUpperCase()} · ${scheduleLabel(habit.scheduleDays)}</div>
      <h2>${habit.name}</h2>
      <div class="habit-card__bottom ${habit.type === 'check' ? 'habit-card__bottom--check' : `habit-card__bottom--${habit.type}`} ">
        ${habit.type === 'check'
          ? `<span>${done ? 'Done' : 'Tap when done'}</span>`
          : `<strong class="habit-value">${progress.value}<small> / ${habit.target} ${habit.unit}</small></strong>`}
        ${habit.type === 'minutes' ? `<button class="round-control reset-control" type="button" data-action="reset" data-habit-id="${habit.id}" aria-label="Reset ${habit.name}"><svg class="control-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.5 8.5a8 8 0 1 1-.4 5"/><path d="M4.5 3.8v4.8h4.8"/></svg></button>` : ''}
        ${habit.type === 'count' ? `<button class="round-control" type="button" data-action="decrement" data-habit-id="${habit.id}" aria-label="Decrease ${habit.name}" ${progress.value <= 0 ? 'disabled' : ''}><svg class="control-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button><button class="round-control ${done ? 'counter-complete-control is-checked' : ''}" type="button" data-action="${done ? 'count-complete' : 'increment'}" data-habit-id="${habit.id}" aria-label="${done ? habit.name + ' completed' : 'Increase ' + habit.name}">${done ? '<svg class="control-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12 4 4L19 6"/></svg>' : '<svg class="control-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>'}</button>` : ''}
        ${habit.type !== 'count' ? `<button class="complete-button ${done ? 'is-checked' : ''}" type="button" data-action="toggle" data-habit-id="${habit.id}" aria-label="${done ? 'Mark ' + habit.name + ' incomplete' : 'Mark ' + habit.name + ' complete'}">${done ? '✓' : ''}</button>` : ''}
      </div>
    </article>
  `;
  }).join('');

  return `
    <div class="today-layout">
      <section class="today-main">
        <div class="today-heading">
          <div>
            <span class="eyebrow">WEEK ${Math.ceil((dayOfYear(selectedDay) + weekOffset) / 7)} · HELLO ${escapeHtml(userName.toUpperCase())}</span>
            <h1>${selectedDay.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
            <p>${dueToday.length - completed} habits left: ${dueToday.filter((habit) => !progressOn(habit, logs, date).complete).map((habit) => habit.name).join(', ') || 'Nothing — enjoy the day.'}</p>
          </div>
          <div class="date-strip" aria-label="Choose a date">
            <button class="date-arrow" type="button" data-date-shift="-7" aria-label="Previous week">‹</button>
            ${dateItems.map((item) => `<button class="date-item ${item.state}" type="button" data-date="${item.key}"><span>${item.day}</span><strong>${item.date}</strong></button>`).join('')}
            <button class="date-arrow" type="button" data-date-shift="7" aria-label="Next week">›</button>
          </div>
        </div>
        <div class="habit-grid">${cards}<button class="new-habit-tile" type="button" data-new-habit aria-label="Create a new habit"><span>＋</span><small>New habit</small></button></div>
      </section>

      <aside class="today-rail" aria-label="Daily progress">
        ${panel(`
          ${renderProgressRing(dueToday, logs, date)}
          <div class="habit-legend">${dueToday.map((habit) => `<span class="legend-chip ${progressOn(habit, logs, date).complete ? '' : 'is-pending'}" style="--habit: ${habit.color}"><i></i>${habit.name}</span>`).join('')}</div>
        `, 'progress-panel')}
        ${panel(`<div class="streak-icon">🔥</div><div class="streak-copy"><div class="streak-headline"><strong class="rail-number">${perfectStreakCount(habits, logs, date)}</strong><span class="rail-copy">perfect days<br>in a row</span></div><small class="eyebrow">CURRENT RUN</small></div>`, 'streak-panel')}
        ${panel(`<div class="level-top"><div><span class="eyebrow">LEVEL</span><strong class="level-number">16</strong></div><div class="points"><strong>${(15636 + (completed - 5) * 10 + (completed === dueToday.length ? 20 : 0)).toLocaleString()}</strong><span>POINTS</span></div></div><div class="level-track"><i style="width:${Math.max(8, 17 + (completed - 5) * 1.5)}%"></i></div><small class="eyebrow">1,704 POINTS TO LEVEL 17</small>`, 'level-panel')}
        ${panel('<div class="medal-icon">♙</div><div class="milestone-copy"><strong>100 perfect days</strong><div class="milestone-track"><i></i></div></div><small class="eyebrow">35 TO GO</small>', 'milestone-panel')}
      </aside>
    </div>
  `;
}

function dayOfYear(date: Date): number {
  const first = new Date(date.getFullYear(), 0, 1, 12);
  return Math.floor((date.getTime() - first.getTime()) / 86400000) + 1;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
