import { addDays, currentStreak, dailySummary, fromDateKey, longestStreak, progressOn } from '../../features/habits/habit-calculations';
import type { DateKey, Habit, HabitLog } from '../../features/habits/habit-types';
import { renderHabitIcon } from '../ui/HabitIcon';

const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const milestones = [
  { label: 'One week', kind: 'days', goal: 7, color: 'var(--color-coral)' },
  { label: 'Thirty days', kind: 'days', goal: 30, color: 'var(--color-coral)' },
  { label: 'One hundred days', kind: 'days', goal: 100, color: 'var(--color-warm-white)' },
  { label: '500 check-ins', kind: 'checkins', goal: 500, color: 'var(--color-blue)' },
  { label: '1,000 check-ins', kind: 'checkins', goal: 1000, color: 'var(--color-blue)' },
  { label: '2,500 check-ins', kind: 'checkins', goal: 2500, color: 'var(--color-blue)' },
  { label: '25 perfect days', kind: 'perfect', goal: 25, color: 'var(--color-mint)' },
  { label: '100 perfect days', kind: 'perfect', goal: 100, color: 'var(--color-mint)' },
];

export function renderYearView(habits: Habit[], logs: HabitLog, date: DateKey, filterId: string | null, revealDay?: number, replayRunning = false): string {
  const dateObj = fromDateKey(date);
  const year = dateObj.getFullYear();
  const start = `${year}-01-01` as DateKey;
  const selectedHabit = habits.find((habit) => habit.id === filterId) ?? null;
  const endOfView = revealDay === undefined ? date : addDays(start, Math.max(0, Math.min(revealDay, dayOfYearOffset(date)) - 1));
  const summary = summarizeYear(selectedHabit ? [selectedHabit] : habits, logs, start, endOfView);
  const checkins = countCheckins(logs, start, endOfView, filterId);
  const perfectDays = countPerfectDays(habits, logs, start, endOfView);

  const filters = [
    `<button class="year-filter ${!selectedHabit ? 'is-active' : ''}" type="button" data-year-filter="all">All habits</button>`,
    ...habits.map((habit) => `<button class="year-filter ${selectedHabit?.id === habit.id ? 'is-active' : ''}" type="button" style="--habit:${habit.color}" data-year-filter="${habit.id}"><i>${renderHabitIcon(habit.icon)}</i>${escapeHtml(habit.name)}</button>`),
  ].join('');

  const rows = monthNames.map((monthName, monthIndex) => {
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const monthDates = Array.from({ length: daysInMonth }, (_, index) => `${monthKey}-${String(index + 1).padStart(2, '0')}` as DateKey);
    const available = monthDates.filter((day) => day <= endOfView);
    let due = 0;
    let complete = 0;
    const cells = Array.from({ length: 31 }, (_, dayIndex) => {
      const dayKey = monthDates[dayIndex];
      if (!dayKey) return '<span class="heat-cell is-calendar-gap"></span>';
      if (dayKey > date) return '<span class="heat-cell is-future"></span>';
      if (dayKey > endOfView) return '<span class="heat-cell is-replay-hidden"></span>';

      let fraction = 0;
      let isDue = false;
      if (selectedHabit) {
        const state = progressOn(selectedHabit, logs, dayKey);
        isDue = state.scheduled;
        fraction = state.fraction;
      } else {
        const daySummary = dailySummary(habits, logs, dayKey);
        isDue = daySummary.due > 0;
        fraction = daySummary.fraction;
      }
      if (isDue) due += 1;
      if (isDue && fraction >= 1) complete += 1;
      const intensity = !isDue ? 0 : fraction >= 1 ? 4 : fraction > .66 ? 3 : fraction > .33 ? 2 : fraction > 0 ? 1 : 0;
      const title = `${monthName} ${dayIndex + 1}: ${isDue ? `${Math.round(fraction * 100)}% complete` : 'no habits due'}`;
      return `<button class="heat-cell heat-level-${intensity} ${isDue ? 'is-due' : ''}" type="button" data-year-date="${dayKey}" title="${title}" aria-label="${title}"></button>`;
    }).join('');
    const monthRate = due === 0 ? 0 : Math.round((complete / due) * 100);
    return `<div class="heat-row"><span class="heat-month">${monthName}</span><div class="heat-days">${cells}</div><span class="heat-percent">${available.length ? `${monthRate}%` : ''}</span></div>`;
  }).join('');

  const ratesByMonth = monthNames.map((_, monthIndex) => {
    const from = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01` as DateKey;
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const through = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}` as DateKey;
    const cap = through > date ? date : through;
    if (from > date) return 0;
    if (selectedHabit) return rateForSingleHabit(selectedHabit, logs, from, cap);
    const totals = summarizeYear(habits, logs, from, cap);
    return totals.due ? Math.round((totals.complete / totals.due) * 100) : 0;
  });

  const rail = selectedHabit
    ? `<div class="year-stat"><span>Current streak</span><strong>${currentStreak(selectedHabit, logs, date)} <small>days</small></strong></div>
       <div class="year-stat"><span>Longest streak</span><strong>${longestStreak(selectedHabit, logs, selectedHabit.createdOn, date)} <small>days</small></strong></div>
       <div class="year-stat"><span>Days done</span><strong>${checkins} <small>of ${summary.due} due</small></strong></div>
       <div class="year-stat"><span>Completion</span><strong>${summary.due ? Math.round(summary.complete / summary.due * 100) : 0}<small>% this year</small></strong></div>
       <div class="year-stat"><span>Days tracked</span><strong>${daysBetweenDate(selectedHabit.createdOn, date)} <small>since ${selectedHabit.createdOn.slice(0, 7)}</small></strong></div>`
    : `<div class="year-stat"><span>Perfect days in a row</span><strong>${perfectStreak(habits, logs, date)} <small>your longest run</small></strong></div>
       <div class="year-stat"><span>Perfect days</span><strong>${perfectDays} <small>since the start</small></strong></div>
       <div class="year-stat"><span>Check-ins</span><strong>${checkins.toLocaleString()} <small>since the start</small></strong></div>
       <div class="year-stat"><span>Completion</span><strong>${summary.due ? Math.round(summary.complete / summary.due * 100) : 0}<small>% this year</small></strong></div>
       <div class="year-stat"><span>Longest streak</span><strong>${Math.max(0, ...habits.map((habit) => longestStreak(habit, logs, habit.createdOn, date)))} <small>days · ${escapeHtml(habits[0]?.name ?? '')}</small></strong></div>`;

  const milestoneValues = [
    { days: Math.max(...habits.map((habit) => currentStreak(habit, logs, date)), 0), checkins, perfect: perfectDays },
  ][0];
  const achieved = milestones.filter((item) => milestoneValues[item.kind as keyof typeof milestoneValues] >= item.goal).length;
  const milestoneCards = milestones.map((item) => {
    const value = milestoneValues[item.kind as keyof typeof milestoneValues];
    const unlocked = value >= item.goal;
    const badge = !unlocked
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1"/></svg>'
      : item.kind === 'checkins'
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>'
        : '<span class="milestone-flame" aria-hidden="true">🔥</span>';
    return `<div class="milestone-card ${unlocked ? 'is-unlocked' : ''}" style="--milestone:${item.color}"><span class="milestone-badge">${badge}</span><strong>${item.label}</strong><small>${unlocked ? 'Reached' : `${Math.min(value, item.goal)} / ${item.goal}`}</small><i><b style="width:${Math.min(100, Math.round(value / item.goal * 100))}%"></b></i></div>`;
  }).join('');

  const checkinsForHeading = selectedHabit ? checkins : summary.complete;
  const isReplaying = replayRunning;

  return `
    <div class="year-layout" style="--year-heat:${selectedHabit?.color ?? 'var(--color-lime)'}">
      <section class="year-main-column">
        <section class="panel year-heat-panel">
          <div class="year-heading">
            <div><span class="eyebrow">${selectedHabit ? escapeHtml(selectedHabit.name.toUpperCase()) : 'ALL HABITS'} · DAY ${dayOfYearOffset(date)}</span><h1>${year}</h1><p>${checkinsForHeading.toLocaleString()} ${selectedHabit ? 'days done' : 'check-ins'} in this year${isReplaying ? ' · REPLAYING' : ''}</p></div>
            <button class="replay-button" type="button" data-replay-year>${isReplaying ? 'Ⅱ Pause replay' : '▷ Replay the year'}</button>
          </div>
          <div class="year-filters">${filters}<button class="year-edit" type="button" aria-label="Edit habits" data-view="habits">✎</button></div>
          <div class="heatmap-wrap">
            <div class="heat-axis"><span></span><div>${Array.from({ length: 16 }, (_, index) => `<span>${index * 2 + 1}</span>`).join('')}</div><span></span></div>
            <div class="heatmap-grid">${rows}</div>
          </div>
          <div class="heatmap-legend"><span>LESS</span><i class="heat-level-0"></i><i class="heat-level-1"></i><i class="heat-level-2"></i><i class="heat-level-3"></i><i class="heat-level-4"></i><span>${selectedHabit ? 'DONE' : 'PERFECT'}</span><small>Click a day to open it and correct it</small></div>
        </section>
        <section class="panel milestones-panel"><div class="milestones-count"><span class="eyebrow">MILESTONES</span><strong>${achieved}/8</strong></div><div class="milestones-list">${milestoneCards}</div></section>
      </section>
      <aside class="panel year-stats-panel"><div class="year-stats">${rail}</div><div class="month-chart-title eyebrow">MONTH BY MONTH</div><div class="month-bars">${ratesByMonth.map((rate, index) => `<div class="month-bar-column"><i style="height:${rate}%"></i><span>${monthNames[index][0]}</span></div>`).join('')}</div></aside>
    </div>
  `;
}

function summarizeYear(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): { due: number; complete: number } {
  let due = 0;
  let complete = 0;
  for (let day = from; day <= through; day = addDays(day, 1)) {
    const summary = dailySummary(habits, logs, day);
    due += summary.due;
    complete += summary.complete;
  }
  return { due, complete };
}

function rateForSingleHabit(habit: Habit, logs: HabitLog, from: DateKey, through: DateKey): number {
  let due = 0;
  let complete = 0;
  for (let day = from; day <= through; day = addDays(day, 1)) {
    const state = progressOn(habit, logs, day);
    if (state.scheduled) { due += 1; if (state.complete) complete += 1; }
  }
  return due ? Math.round(complete / due * 100) : 0;
}

function countCheckins(logs: HabitLog, from: DateKey, through: DateKey, habitId: string | null): number {
  let total = 0;
  for (let day = from; day <= through; day = addDays(day, 1)) {
    const dayLog = logs[day] ?? {};
    total += Object.entries(dayLog).filter(([id, value]) => (!habitId || id === habitId) && value > 0).length;
  }
  return total;
}

function countPerfectDays(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): number {
  let count = 0;
  for (let day = from; day <= through; day = addDays(day, 1)) if (dailySummary(habits, logs, day).perfect) count += 1;
  return count;
}

function perfectStreak(habits: Habit[], logs: HabitLog, date: DateKey): number {
  let streak = 0;
  for (let day = date; day >= addDays(date, -365); day = addDays(day, -1)) {
    const summary = dailySummary(habits, logs, day);
    if (!summary.perfect) break;
    streak += 1;
  }
  return streak;
}

function dayOfYearOffset(date: DateKey): number {
  return Math.floor((fromDateKey(date).getTime() - fromDateKey(`${date.slice(0, 4)}-01-01` as DateKey).getTime()) / 86400000) + 1;
}

function daysBetweenDate(start: DateKey, end: DateKey): number {
  return Math.floor((fromDateKey(end).getTime() - fromDateKey(start).getTime()) / 86400000) + 1;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
