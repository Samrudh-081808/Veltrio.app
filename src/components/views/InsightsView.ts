import { addDays, completionRate, fromDateKey, progressOn } from '../../features/habits/habit-calculations';
import type { DateKey, Habit, HabitLog, Weekday } from '../../features/habits/habit-types';
import { renderHabitIcon } from '../ui/HabitIcon';

type Period = 28 | 84 | 365;
const weekdays: Array<{ day: Weekday; label: string; name: string }> = [
  { day: 1, label: 'M', name: 'Monday' }, { day: 2, label: 'T', name: 'Tuesday' }, { day: 3, label: 'W', name: 'Wednesday' }, { day: 4, label: 'T', name: 'Thursday' },
  { day: 5, label: 'F', name: 'Friday' }, { day: 6, label: 'S', name: 'Saturday' }, { day: 0, label: 'S', name: 'Sunday' },
];

export function renderInsightsView(habits: Habit[], logs: HabitLog, date: DateKey, period: Period, filterId: string | null): string {
  const activeHabit = habits.find((habit) => habit.id === filterId) ?? null;
  const rangeStart = addDays(date, -(period - 1));
  const previousStart = addDays(rangeStart, -period);
  const tracked = activeHabit ? [activeHabit] : habits;
  const totals = totalsFor(tracked, logs, rangeStart, date);
  const earlier = totalsFor(tracked, logs, previousStart, addDays(rangeStart, -1));
  const rate = totals.due ? totals.complete / totals.due : 0;
  const priorRate = earlier.due ? earlier.complete / earlier.due : null;
  const delta = priorRate === null ? null : Math.round((rate - priorRate) * 100);

  const trend = Array.from({ length: Math.ceil(period / 7) }, (_, index) => {
    const firstWeekday = fromDateKey(rangeStart).getDay();
    const offset = (firstWeekday + 6) % 7;
    const from = addDays(rangeStart, index * 7);
    const bucketStart = index === 0 ? from : addDays(from, -offset);
    const bucketEnd = addDays(bucketStart, 6);
    const fromInRange = bucketStart < rangeStart ? rangeStart : bucketStart;
    const through = bucketEnd > date ? date : bucketEnd;
    const totalsForWeek = totalsFor(tracked, logs, fromInRange, through);
    return { rate: totalsForWeek.due ? totalsForWeek.complete / totalsForWeek.due : 0, from: fromInRange, through };
  });
  const maxRate = Math.max(.2, ...trend.map((item) => item.rate));
  const weekdayRates = weekdays.map(({ day, label, name }) => ({ label, name, rate: weekdayRate(tracked, logs, rangeStart, date, day) }));
  const strongestDay = [...weekdayRates].sort((a, b) => b.rate - a.rate)[0];
  const weakestDay = [...weekdayRates].sort((a, b) => a.rate - b.rate)[0];
  const timeRates = (['Morning', 'Afternoon', 'Evening', 'Any time'] as const).map((time) => ({ time, rate: rateForTime(tracked, logs, rangeStart, date, time) }));
  const strongestTime = [...timeRates].sort((a, b) => b.rate - a.rate)[0];

  const ranked = habits.map((habit) => {
    const current = completionRate(habit, logs, rangeStart, date);
    const previous = completionRate(habit, logs, previousStart, addDays(rangeStart, -1));
    return { habit, current, delta: Math.round((current - previous) * 100) };
  }).sort((a, b) => b.current - a.current);

  const trendBars = trend.map((item, index) => `<div class="trend-column" title="${Math.round(item.rate * 100)}%"><i style="height:${item.rate ? Math.max(4, item.rate / maxRate * 100) : 0}%;--bar-index:${index}"></i></div>`).join('');
  const weekdaysBars = weekdayRates.map((item) => `<div class="weekday-column" title="${item.name}: ${Math.round(item.rate * 100)}% completion"><strong>${Math.round(item.rate * 100)}%</strong><i style="height:${Math.max(6, item.rate * 100)}%"></i><span>${item.label}</span></div>`).join('');
  const habitRows = ranked.map(({ habit, current, delta: change }) => `<button type="button" class="insight-habit-row ${activeHabit?.id === habit.id ? 'is-selected' : ''}" data-insight-habit="${habit.id}"><span class="list-habit-icon" style="--habit:${habit.color}">${renderHabitIcon(habit.icon)}</span><strong>${escapeHtml(habit.name)}</strong><span class="insight-track"><i style="width:${Math.round(current * 100)}%;--habit:${habit.color}"></i></span><b>${Math.round(current * 100)}%</b><small class="${change > 0 ? 'is-positive' : change < 0 ? 'is-negative' : ''}">${change > 0 ? '↗ ' : change < 0 ? '↘ ' : '– '}${Math.abs(change)}%</small></button>`).join('');
  const dateLabel = `${formatShort(rangeStart)} TO ${formatShort(date)}`;

  return `
    <div class="insights-view">
      <div class="insights-heading-row"><div><span class="eyebrow">${dateLabel}${activeHabit ? ` · ${escapeHtml(activeHabit.name.toUpperCase())}` : ' · ALL HABITS'}</span><h1>Insights</h1></div><div class="insight-controls">${activeHabit ? `<button type="button" class="insight-filter-chip" style="--habit:${activeHabit.color}" data-clear-insight>${renderHabitIcon(activeHabit.icon)} ${escapeHtml(activeHabit.name)} <b>×</b></button>` : ''}<div class="period-switch">${([28, 84, 365] as Period[]).map((option) => `<button type="button" class="${period === option ? 'is-active' : ''}" data-period="${option}">${option === 28 ? '4 weeks' : option === 84 ? '12 weeks' : 'Year'}</button>`).join('')}</div></div></div>
      <div class="insight-top-grid">
        <section class="panel done-panel"><span class="eyebrow">DONE OUT OF DUE</span><div class="done-content"><div class="insight-donut" style="--rate:${Math.round(rate * 100)}%"><strong>${Math.round(rate * 100)}<small>%</small></strong></div><div class="period-change">${delta === null ? '<b>No earlier period</b><span>Nothing was tracked before this range</span>' : `<b class="${delta >= 0 ? 'is-positive' : 'is-negative'}">${delta >= 0 ? '↗' : '↘'} ${Math.abs(delta)} pts</b><span>against the previous<br>${period === 365 ? 'year' : `${period / 7} weeks`}</span>`}</div></div><p><strong>${totals.complete.toLocaleString()}</strong> done out of <strong>${totals.due.toLocaleString()}</strong> due</p></section>
        <section class="panel trend-panel"><div class="chart-heading"><span class="eyebrow">WEEK BY WEEK</span><span class="eyebrow">SHARE DONE</span></div><div class="trend-chart">${trendBars}</div><div class="chart-date-labels"><span>${formatShort(rangeStart)}</span><span>${formatShort(addDays(rangeStart, Math.floor(period / 2)))}</span><span>${formatShort(date)}</span></div></section>
        <section class="panel weekday-panel"><div class="chart-heading"><span class="eyebrow">BY WEEKDAY</span><span class="eyebrow">COMPLETION</span></div><div class="weekday-chart">${totals.due ? weekdaysBars : '<p class="chart-empty">No scheduled habits in this period.</p>'}</div></section>
      </div>
      <div class="insight-bottom-grid">
        <section class="panel ranking-panel"><div class="chart-heading"><span class="eyebrow">HABIT BY HABIT</span><span class="eyebrow">CLICK ONE TO LOOK AT IT ALONE</span></div><div class="insight-habit-list">${habitRows || '<p class="chart-empty">Add habits to compare completion rates.</p>'}</div></section>
        <section class="panel narrative-panel"><span class="eyebrow">WHAT THE NUMBERS SAY</span><div class="narrative-lines">${!totals.due ? '<p class="chart-empty">Once you have scheduled habits and check-ins, patterns will appear here.</p>' : `<p><span>▦</span>${strongestDay ? `${strongestDay.name}s are the strongest day at ${Math.round(strongestDay.rate * 100)}%.` : 'Track habits to reveal your strongest days.'} ${weakestDay ? `${weakestDay.name}s are the weakest at ${Math.round(weakestDay.rate * 100)}%.` : ''}</p><p><span>◴</span>${strongestTime ? `${strongestTime.time} habits are the most reliable: ${Math.round(strongestTime.rate * 100)}% done.` : 'No time-of-day pattern yet.'}</p>${delta !== null ? `<p><span>↗</span>${delta >= 0 ? `Completion is up ${delta} points` : `Completion is down ${Math.abs(delta)} points`} compared with the prior period.</p>` : ''}`}</div><div class="time-rate-row">${timeRates.map((item) => `<div><strong>${Math.round(item.rate * 100)}%</strong><span>${item.time.toUpperCase()}</span></div>`).join('')}</div></section>
      </div>
    </div>
  `;
}

function totalsFor(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): { due: number; complete: number } {
  let due = 0;
  let complete = 0;
  for (let date = from; date <= through; date = addDays(date, 1)) {
    for (const habit of habits) {
      const state = progressOn(habit, logs, date);
      if (state.scheduled) { due += 1; if (state.complete) complete += 1; }
    }
  }
  return { due, complete };
}

function weekdayRate(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey, weekday: Weekday): number {
  let due = 0;
  let complete = 0;
  for (let date = from; date <= through; date = addDays(date, 1)) {
    if (fromDateKey(date).getDay() !== weekday) continue;
    for (const habit of habits) {
      const state = progressOn(habit, logs, date);
      if (state.scheduled) { due += 1; if (state.complete) complete += 1; }
    }
  }
  return due ? complete / due : 0;
}

function rateForTime(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey, time: Habit['timeOfDay']): number {
  return rateForSubset(habits.filter((habit) => habit.timeOfDay === time), logs, from, through);
}

function rateForSubset(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): number {
  const totals = totalsFor(habits, logs, from, through);
  return totals.due ? totals.complete / totals.due : 0;
}

function formatShort(date: DateKey): string {
  return fromDateKey(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
