import type { Habit } from '../../features/habits/habit-types';
import type { DateKey, HabitLog } from '../../features/habits/habit-types';
import { addDays, completedTaskCount, currentStreak, dueHabits, fromDateKey, isScheduledOn, longestStreak, perfectDayCount, perfectStreakCount, progressOn, toDateKey } from '../../features/habits/habit-calculations';
import { renderProgressRing } from '../ui/ProgressRing';
import { panel } from '../ui/Panel';
import { renderHabitIcon } from '../ui/HabitIcon';
import { milestones } from './YearView';
import { renderEmptyHabitsWelcome } from './EmptyHabitsWelcome';

export function renderTodayView(habits: Habit[], logs: HabitLog, date: DateKey, userName = 'Lucia', weekStartsMonday = true, completionTimes: Record<string, Record<string, string>> = {}): string {
  const dueToday = dueHabits(habits, date);
  const completed = dueToday.filter((habit) => progressOn(habit, logs, date).complete).length;
  const historyStart = habits.length ? habits.reduce((earliest, habit) => habit.createdOn < earliest ? habit.createdOn : earliest, habits[0].createdOn) : date;
  const perfectDays = perfectDayCount(habits, logs, historyStart, date);
  const totalTasks = completedTaskCount(habits, logs, date);
  const bestHabitStreak = Math.max(0, ...habits.map((habit) => longestStreak(habit, logs, habit.createdOn, date)));
  const nextMilestone = milestones
    .filter((milestone) => milestone.kind !== 'checkins')
    .map((milestone) => ({
      ...milestone,
      value: milestone.kind === 'streak' ? bestHabitStreak : perfectDays,
    }))
    .filter((milestone) => milestone.value < milestone.goal)
    .sort((a, b) => b.value / b.goal - a.value / a.goal)[0];
  const todayKey = toDateKey(new Date());
  const selectedDay = fromDateKey(date);
  const weekOffset = weekStartsMonday ? (selectedDay.getDay() + 6) % 7 : selectedDay.getDay();
  const weekStart = addDays(date, -weekOffset);
  const dateItems = Array.from({ length: 7 }, (_, index) => {
    const key = addDays(weekStart, index);
    const day = fromDateKey(key);
    const due = dueHabits(habits, key);
    const future = key > todayKey;
    const complete = future ? 0 : due.filter((habit) => progressOn(habit, logs, key).complete).length;
    const perfect = due.length > 0 && complete === due.length && !future;
    const label = future
      ? `${day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: future, no habits logged`
      : due.length === 0
        ? `${day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: no habits due`
        : `${day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: ${complete} of ${due.length} done`;
    return {
      key,
      day: day.toLocaleDateString('en-US', { weekday: 'narrow' }),
      date: day.getDate(),
      state: key === date ? 'selected' : future ? 'future' : 'past',
      future,
      due: due.length,
      complete,
      fraction: due.length ? complete / due.length : 0,
      perfect,
      label,
    };
  });
  const weekEnd = addDays(weekStart, 6);
  const weekStartDate = fromDateKey(weekStart);
  const weekEndDate = fromDateKey(weekEnd);
  const spansMonths = weekStartDate.getMonth() !== weekEndDate.getMonth() || weekStartDate.getFullYear() !== weekEndDate.getFullYear();
  const monthLabel = spansMonths
    ? weekStartDate.getFullYear() === weekEndDate.getFullYear()
      ? `${weekStartDate.toLocaleDateString('en-US', { month: 'short' })} – ${weekEndDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
      : `${weekStartDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} – ${weekEndDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
    : '';
  const nextWeekDisabled = addDays(date, 7) > todayKey;

  const cards = dueToday.map((habit) => renderHabitCard(habit, logs, date, dateItems, completionTimes, todayKey)).join('');
  const newHabitTile = '<button class="new-habit-tile" type="button" data-new-habit aria-label="Create a new habit"><span>＋</span><small>New habit</small></button>';

  return `
    <div class="today-layout">
      <section class="today-main">
        <div class="today-heading">
          <div>
            <span class="eyebrow">WEEK ${Math.ceil((dayOfYear(selectedDay) + weekOffset) / 7)} · HELLO ${escapeHtml((userName.trim() || 'there').toLocaleUpperCase())}</span>
            <h1>${selectedDay.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
            <p>${dueToday.length - completed} ${(dueToday.length - completed) === 1 ? 'habit' : 'habits'} left${dueToday.length === completed ? ' — nothing left, enjoy the day.' : ''}</p>
          </div>
          <div class="date-picker">
            ${monthLabel || date !== todayKey ? `<div class="date-strip-tools"><span class="date-month">${monthLabel}</span>${date !== todayKey ? '<button class="today-jump" type="button" data-jump-today>Today</button>' : ''}</div>` : ''}
            <div class="date-strip" role="group" aria-label="Choose a date">
              <button class="date-arrow" type="button" data-date-shift="-7" aria-label="Previous week">‹</button>
              ${dateItems.map((item) => `<button class="date-item ${item.state} ${item.due > 0 && !item.future ? 'has-progress-ring' : ''} ${item.perfect ? 'is-perfect' : ''}" type="button" data-date="${item.key}" style="--day-progress:${item.fraction * 100}%" aria-label="${item.label}" title="${item.label}" aria-pressed="${item.key === date}" ${item.future ? 'disabled' : ''}><span class="date-letter">${item.day}</span><strong><span class="date-number">${item.date}</span>${item.perfect ? '<i class="date-perfect-check" aria-hidden="true">✓</i>' : ''}</strong></button>`).join('')}
              <button class="date-arrow" type="button" data-date-shift="7" aria-label="Next week" ${nextWeekDisabled ? 'disabled' : ''}>›</button>
            </div>
          </div>
        </div>
        <div class="habit-grid ${habits.length ? '' : 'is-empty'}">${habits.length ? `${cards}${newHabitTile}` : renderEmptyHabitsWelcome()}</div>
      </section>

      <aside class="today-rail" aria-label="Daily progress">
        ${panel(`
          ${renderProgressRing(dueToday, logs, date)}
          <div class="habit-legend">${dueToday.length ? dueToday.map((habit) => `<span class="legend-chip ${progressOn(habit, logs, date).complete ? '' : 'is-pending'}" style="--habit: ${habit.color}"><i></i>${habit.name}</span>`).join('') : '<span class="legend-empty">Your daily progress will appear here.</span>'}</div>
        `, 'progress-panel')}
        ${panel(`<div class="streak-icon">🔥</div><div class="streak-copy"><div class="streak-headline"><strong class="rail-number number-ticker" data-number-key="perfect-streak" data-number-value="${perfectStreakCount(habits, logs, date)}">0</strong><span class="rail-copy">perfect days<br>in a row</span></div><small class="eyebrow">CURRENT RUN</small></div>`, 'streak-panel')}
        ${panel(`<div class="streak-icon" aria-hidden="true">✓</div><div class="streak-copy"><div class="streak-headline"><strong class="rail-number number-ticker" data-number-key="total-tasks" data-number-value="${totalTasks}">0</strong><span class="rail-copy">tasks<br>completed</span></div><small class="eyebrow">ALL TIME</small></div>`, 'tasks-panel')}
        ${panel(`<div class="streak-icon trophy-icon" aria-hidden="true">🏆</div><div class="streak-copy"><div class="streak-headline"><strong class="rail-number ${nextMilestone ? 'number-ticker' : ''}" ${nextMilestone ? `data-number-key="next-milestone" data-number-value="${nextMilestone.goal}"` : ''}>${nextMilestone ? '0' : '✓'}</strong><span class="rail-copy">${nextMilestone ? (nextMilestone.kind === 'streak' ? 'day<br>streak' : 'perfect<br>days') : 'milestones<br>reached'}</span></div><small class="eyebrow">${nextMilestone ? `${nextMilestone.goal - nextMilestone.value} TO GO` : 'KEEP IT UP'}</small></div>`, 'milestone-panel')}
      </aside>
    </div>
  `;
}

function renderHabitCard(habit: Habit, logs: HabitLog, date: DateKey, dateItems: Array<{ key: DateKey; day: string; date: number; state: string }>, completionTimes: Record<string, Record<string, string>>, todayKey: DateKey): string {
  const progress = progressOn(habit, logs, date);
  const done = progress.complete;
  const progressPercent = Math.min(100, Math.max(0, progress.value / habit.target * 100));
  const progressUnit = habit.unit ?? (habit.type === 'count' ? 'times' : 'min');
  const isAtTarget = progress.value === habit.target;
  const doneTime = done ? completionTimes[date]?.[habit.id] : undefined;
  return `
    <article class="habit-card habit-card--${habit.type} ${done ? 'is-done' : ''}" style="--habit: ${habit.color}; --progress: ${progress.fraction}" data-habit-card="${habit.id}" data-progress="${progress.fraction}" ${habit.type === 'check' || habit.type === 'minutes' ? 'tabindex="0" role="group"' : ''} aria-label="${habit.name}, ${done ? 'Done' : 'Not done'}">
      <span class="habit-card__completion-fill" aria-hidden="true"></span>
      <div class="habit-card__top">
        <span class="habit-card__icon" aria-hidden="true">${renderHabitIcon(habit.icon)}</span>
        <span class="habit-streak ${currentStreak(habit, logs, date) === 0 ? 'is-inactive' : ''}" title="Best streak: ${longestStreak(habit, logs, habit.createdOn, date)} days"><span class="card-flame-emoji" aria-hidden="true">🔥</span> ${currentStreak(habit, logs, date)} ${currentStreak(habit, logs, date) === 1 ? 'day' : 'days'}</span>
      </div>
      <span class="habit-card__completion-burst" aria-hidden="true"><b>+10</b></span>
      <div class="week-dashes" aria-label="Weekly progress">${dateItems.map((item) => {
        const scheduled = isScheduledOn(habit, item.key);
        const isFuture = item.key > todayKey;
        const complete = !isFuture && progressOn(habit, logs, item.key).complete;
        const state = complete ? 'is-complete' : !scheduled ? 'is-not-due' : isFuture ? 'is-upcoming' : item.key < todayKey ? 'is-missed' : 'is-scheduled';
        return `<span class="week-day ${item.key === todayKey ? 'is-today' : ''}" title="${item.key}: ${complete ? 'done' : scheduled ? item.key > date ? 'upcoming' : 'due' : 'not scheduled'}"><small>${item.day}</small><i class="${state}"></i></span>`;
      }).join('')}</div>
      <div class="habit-card__meta">${habit.timeOfDay.toUpperCase()} · ${habit.scheduleDays.length} ${habit.scheduleDays.length === 1 ? 'DAY' : 'DAYS'}/WEEK</div>
      <h2>${habit.name}</h2>
      <small class="habit-done-time ${doneTime ? 'is-visible' : ''}" ${doneTime ? '' : 'aria-hidden="true"'}>${doneTime ? `Done at ${doneTime} ✓` : 'Done at 00:00 ✓'}</small>
      <div class="habit-card__bottom ${habit.type === 'check' ? 'habit-card__bottom--check' : `habit-card__bottom--${habit.type}`} ">
        ${habit.type === 'check'
          ? `<span class="habit-check-label ${done ? 'is-done' : ''}">${done ? '✓ Done' : 'Not done yet'}</span>`
          : `<div class="habit-progress-info ${habit.type === 'count' && progress.value > habit.target ? 'is-over-target' : ''}"><span class="habit-progress-label">${progress.value} / ${habit.target} ${progressUnit}${habit.type === 'count' && progress.value > habit.target ? ` <span class="over-target-label">+${progress.value - habit.target} over</span>` : ''}</span><div class="habit-progress-track" role="progressbar" aria-label="${habit.name} progress" aria-valuenow="${Math.min(progress.value, habit.target)}" aria-valuemin="0" aria-valuemax="${habit.target}" aria-valuetext="${progress.value} / ${habit.target} ${progressUnit}${progress.value > habit.target ? `, ${progress.value - habit.target} over target` : ''}"><span class="habit-progress-fill" style="width:${progressPercent}%"></span></div></div>`}
        ${habit.type === 'count' ? `<button class="round-control quantity-decrement" type="button" data-action="decrement" data-habit-id="${habit.id}" aria-label="Decrease ${habit.name}" ${progress.value <= 0 ? 'disabled' : ''}><svg class="control-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button><button class="round-control quantity-increment ${isAtTarget ? 'is-at-target' : ''}" type="button" data-action="increment" data-habit-id="${habit.id}" aria-label="Increase ${habit.name}">${isAtTarget ? '<span class="quantity-at-target" aria-hidden="true">✓</span>' : ''}<svg class="control-icon quantity-plus" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg></button>` : ''}
        ${habit.type !== 'count' ? `<button class="complete-button ${done ? 'is-checked' : ''}" type="button" data-action="toggle" data-habit-id="${habit.id}" aria-label="${done ? 'Long press to mark ' + habit.name + ' not done' : 'Mark ' + habit.name + ' done'}"><span class="complete-button__icon" aria-hidden="true">✓</span><span class="complete-button__hint" aria-hidden="true">Mark done</span></button>` : ''}
      </div>
    </article>
  `;
}

function dayOfYear(date: Date): number {
  const first = new Date(date.getFullYear(), 0, 1, 12);
  return Math.floor((date.getTime() - first.getTime()) / 86400000) + 1;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
