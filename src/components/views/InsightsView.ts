import { addDays, completionRate, completionTotals, daysBetween, fromDateKey, progressOn } from '../../features/habits/habit-calculations';
import type { DateKey, Habit, HabitLog, Weekday } from '../../features/habits/habit-types';
import { renderHabitIcon } from '../ui/HabitIcon';
import { renderYearStatsPanel } from './YearView';

export type Period = 'yearly' | 'monthly' | 'weekly' | 'daily' | 'all-time';
const weekdays: Array<{ day: Weekday; label: string; name: string }> = [
  { day: 1, label: 'M', name: 'Monday' }, { day: 2, label: 'T', name: 'Tuesday' }, { day: 3, label: 'W', name: 'Wednesday' }, { day: 4, label: 'T', name: 'Thursday' },
  { day: 5, label: 'F', name: 'Friday' }, { day: 6, label: 'S', name: 'Saturday' }, { day: 0, label: 'S', name: 'Sunday' },
];

export function renderInsightsView(habits: Habit[], logs: HabitLog, date: DateKey, period: Period, filterId: string | null): string {
  const activeHabit = habits.find((habit) => habit.id === filterId) ?? null;
  const rangeStart = getPeriodStart(period, date, habits, logs);
  const rangeDays = daysBetween(rangeStart, date) + 1;
  const previousRange = getPreviousRange(period, date, rangeStart);
  const previousStart = previousRange.from;
  const candidates = activeHabit ? [activeHabit] : habits;
  // Include every habit and let its effective dates, schedule, pause, and archive windows determine due days.
  // Requiring a check-in here would silently drop missed habits from the completion rate.
  const tracked = candidates;
  const totals = completionTotals(tracked, logs, rangeStart, date);
  const previousEnd = previousRange.through;
  const earlier = completionTotals(tracked, logs, previousStart, previousEnd);
  const rate = totals.due ? totals.complete / totals.due : 0;
  const priorRate = earlier.due ? earlier.complete / earlier.due : null;
  const delta = period === 'all-time' || priorRate === null || !hasEnoughLoggedData(tracked, logs, previousStart, previousEnd, rangeDays) ? null : Math.round((rate - priorRate) * 100);

  const trend = buildTrend(tracked, logs, rangeStart, date, period);
  const weekdayRates = weekdays.map(({ day, label, name }) => ({ label, name, ...weekdayRate(tracked, logs, rangeStart, date, day) }));
  const strongestDay = [...weekdayRates].sort((a, b) => b.rate - a.rate)[0];
  const weakestDay = [...weekdayRates].sort((a, b) => a.rate - b.rate)[0];
  const daySpread = ((strongestDay?.rate ?? 0) - (weakestDay?.rate ?? 0)) * 100;
  const tiedDays = weekdayRates.filter((item) => Math.round(item.rate * 100) === Math.round((strongestDay?.rate ?? 0) * 100));
  const timeRates = (['Morning', 'Afternoon', 'Evening', 'Any time'] as const).map((time) => ({ time, rate: rateForTime(tracked, logs, rangeStart, date, time) }));
  const strongestTime = [...timeRates].sort((a, b) => b.rate - a.rate)[0];
  const tiedTimes = timeRates.filter((item) => Math.round(item.rate * 100) === Math.round((strongestTime?.rate ?? 0) * 100));

  const ranked = habits.map((habit) => {
    const hasCurrentData = hasLoggedData([habit], logs, habit.createdOn > rangeStart ? habit.createdOn : rangeStart, date);
    const current = hasCurrentData ? completionRate(habit, logs, rangeStart, date) : null;
    const previous = completionRate(habit, logs, previousStart, previousEnd);
    const hasEarlierData = period !== 'all-time' && hasEnoughLoggedData([habit], logs, previousStart, previousEnd, rangeDays);
    return { habit, current, delta: hasCurrentData && hasEarlierData ? Math.round(((current ?? 0) - previous) * 100) : null };
  }).sort((a, b) => (b.current ?? -1) - (a.current ?? -1));

  const trendBars = trend.map((item, index) => `<div class="trend-column" title="${formatShort(item.from)}–${formatShort(item.through)}: ${item.complete} of ${item.due} due habits done"><i style="height:${item.rate * 100}%;--bar-index:${index}"></i></div>`).join('');
  const weekdaysBars = weekdayRates.map((item) => `<div class="weekday-column" title="${item.name}: ${item.complete} of ${item.due} due habits done"><strong>${Math.round(item.rate * 100)}%</strong><i style="height:${item.rate * 100}%"></i><span>${item.label}</span></div>`).join('');
  const habitRows = ranked.map(({ habit, current, delta: change }) => `<button type="button" class="insight-habit-row ${activeHabit?.id === habit.id ? 'is-selected' : ''}" data-insight-habit="${habit.id}"><span class="list-habit-icon" style="--habit:${habit.color}">${renderHabitIcon(habit.icon)}</span><strong>${escapeHtml(habit.name)}</strong><span class="insight-track"><i style="width:${Math.round((current ?? 0) * 100)}%;--habit:${habit.color}"></i></span><b>${current === null ? '–' : `${Math.round(current * 100)}%`}</b><small class="${change !== null && change > 0 ? 'is-positive' : change !== null ? 'is-neutral' : ''}">${change === null ? (current === null ? 'New' : '') : change > 0 ? `↗ ${change}%` : `↘ ${Math.abs(change)}%`}</small></button>`).join('');
  return `
    <div class="insights-view">
      <div class="insights-heading-row"><div><h1>Insights</h1></div><div class="insight-controls">${activeHabit ? `<button type="button" class="insight-filter-chip" style="--habit:${activeHabit.color}" data-clear-insight>${renderHabitIcon(activeHabit.icon)} ${escapeHtml(activeHabit.name)} <b>×</b></button>` : ''}<div class="period-switch">${(['yearly', 'monthly', 'weekly', 'daily', 'all-time'] as Period[]).map((option) => `<button type="button" class="${period === option ? 'is-active' : ''}" data-period="${option}">${option === 'all-time' ? 'All time' : option[0].toUpperCase() + option.slice(1)}</button>`).join('')}</div></div></div>
      ${habits.length ? '' : '<section class="view-empty-banner"><span class="view-empty-mark" aria-hidden="true">↗</span><div><span class="eyebrow">INSIGHTS THAT GROW WITH YOU</span><h2>Your patterns will show up here.</h2><p>Start with one habit. Weekly rhythm, streaks, and progress trends will fill in over time.</p></div><button type="button" class="empty-state-cta" data-new-habit>Create a habit <span aria-hidden="true">↗</span></button></section>'}
      <div class="insight-top-grid">
        <section class="panel done-panel"><span class="eyebrow">DONE OUT OF DUE</span><div class="done-content"><div class="insight-donut" style="--rate:${Math.round(rate * 100)}%"><strong><span class="number-ticker" data-number-key="insight-rate" data-number-value="${Math.round(rate * 100)}">0</span><small>%</small></strong></div><div class="period-change">${delta === null ? `<b>${period === 'all-time' ? 'All time' : 'No earlier period'}</b><span>${period === 'all-time' ? 'Since your first tracked habit' : 'Nothing was tracked before this range'}</span>` : `<b class="${delta > 0 ? 'is-positive' : 'is-neutral'}">${delta > 0 ? '↗' : '↘'} ${Math.abs(delta)} pts</b><span>against the previous ${period === 'yearly' ? 'year' : period === 'monthly' ? 'month' : period === 'weekly' ? 'week' : 'day'}</span>`}</div></div><p><strong>${totals.complete.toLocaleString()}</strong> done out of <strong>${totals.due.toLocaleString()}</strong> due</p></section>
        <section class="panel trend-panel"><div class="chart-heading"><span class="eyebrow">${period === 'yearly' ? 'MONTH BY MONTH' : period === 'monthly' ? 'WEEK BY WEEK' : period === 'weekly' ? 'DAY BY DAY' : period === 'all-time' ? 'ALL-TIME TREND' : `DAY ${formatShort(date)}`}</span><span class="eyebrow">SHARE DONE</span></div><div class="trend-chart">${trendBars}</div><div class="chart-date-labels"><span>${formatShort(rangeStart)}</span><span>${formatShort(addDays(rangeStart, Math.floor(rangeDays / 2)))}</span><span>${formatShort(date)}</span></div></section>
        <section class="panel weekday-panel"><div class="chart-heading"><span class="eyebrow">BY WEEKDAY</span><span class="eyebrow">COMPLETION</span></div><div class="weekday-chart">${period === 'daily' ? '<p class="chart-empty">Choose Weekly or a longer view to compare weekdays.</p>' : totals.due ? weekdaysBars : '<p class="chart-empty">No scheduled habits in this period.</p>'}</div></section>
      </div>
      <div class="insight-bottom-grid">
        <section class="panel ranking-panel"><div class="chart-heading"><span class="eyebrow">HABIT BY HABIT</span><span class="eyebrow">CLICK ONE TO LOOK AT IT ALONE</span></div><div class="insight-habit-list">${habitRows || '<p class="chart-empty">Add habits to compare completion rates.</p>'}</div></section>
        <section class="panel narrative-panel"><span class="eyebrow">WHAT THE NUMBERS SAY</span><div class="narrative-lines">${!totals.due ? '<p class="chart-empty">Once you have scheduled habits and check-ins, patterns will appear here.</p>' : `<p><span>▦</span>${period === 'daily' ? 'Weekday patterns appear when you switch to Weekly or a longer view.' : daySpread < 5 ? 'Your week looks pretty even.' : tiedDays.length > 1 ? `${tiedDays.map((item) => item.name).join(' and ')} are tied at ${Math.round(strongestDay!.rate * 100)}%.` : `${strongestDay!.name}s are the strongest day at ${Math.round(strongestDay!.rate * 100)}%. ${weakestDay!.name}s are the weakest at ${Math.round(weakestDay!.rate * 100)}%.`}</p><p><span>◴</span>${tiedTimes.length > 1 ? `${tiedTimes.map((item) => item.time.toLowerCase()).join(' and ')} are tied at ${Math.round(strongestTime!.rate * 100)}%.` : strongestTime ? `${strongestTime.time} habits are the most reliable: ${Math.round(strongestTime.rate * 100)}% done.` : 'No time-of-day pattern yet.'}</p>${delta !== null ? `<p><span>${delta > 0 ? '↗' : '↘'}</span>${delta > 0 ? `Completion is up ${delta} points` : `Completion is down ${Math.abs(delta)} points`} compared with the prior period.</p>` : ''}`}</div><div class="time-rate-row">${timeRates.map((item) => `<div><strong>${Math.round(item.rate * 100)}%</strong><span>${item.time.toUpperCase()}</span></div>`).join('')}</div></section>
      </div>
      ${renderYearStatsPanel(habits, logs, date, filterId, period)}
    </div>
  `;
}

function weekdayRate(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey, weekday: Weekday): { rate: number; due: number; complete: number } {
  let due = 0;
  let complete = 0;
  for (let date = from; date <= through; date = addDays(date, 1)) {
    if (fromDateKey(date).getDay() !== weekday) continue;
    for (const habit of habits) {
      const state = progressOn(habit, logs, date);
      if (state.scheduled) { due += 1; if (state.complete) complete += 1; }
    }
  }
  return { rate: due ? complete / due : 0, due, complete };
}

function rateForTime(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey, time: Habit['timeOfDay']): number {
  return rateForSubset(habits.filter((habit) => habit.timeOfDay === time), logs, from, through);
}

function rateForSubset(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): number {
  const totals = completionTotals(habits, logs, from, through);
  return totals.due ? totals.complete / totals.due : 0;
}

function hasLoggedData(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey): boolean {
  const ids = new Set(habits.map((habit) => habit.id));
  return Object.entries(logs).some(([date, day]) => date >= from && date <= through
    && Object.entries(day).some(([id, value]) => ids.has(id) && value > 0));
}

function hasEnoughLoggedData(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey, rangeDays: number): boolean {
  const ids = new Set(habits.map((habit) => habit.id));
  let loggedDays = 0;
  for (const [date, day] of Object.entries(logs)) {
    if (date >= from && date <= through && Object.entries(day).some(([id, value]) => ids.has(id) && value > 0)) loggedDays += 1;
  }
  return loggedDays >= Math.max(1, Math.ceil(rangeDays * 0.2));
}

function getPeriodStart(period: Period, date: DateKey, habits: Habit[], logs: HabitLog): DateKey {
  if (period === 'yearly') return `${date.slice(0, 4)}-01-01` as DateKey;
  if (period === 'monthly') return `${date.slice(0, 7)}-01` as DateKey;
  if (period === 'weekly') {
    const weekday = fromDateKey(date).getDay();
    return addDays(date, -((weekday + 6) % 7));
  }
  if (period === 'daily') return date;
  const logDates = Object.keys(logs).filter((key) => key <= date).sort();
  const firstLog = logDates[0] as DateKey | undefined;
  const firstHabit = habits.reduce<DateKey | null>((earliest, habit) => !earliest || habit.createdOn < earliest ? habit.createdOn : earliest, null);
  if (firstHabit && firstLog) return firstHabit < firstLog ? firstHabit : firstLog;
  return firstHabit ?? firstLog ?? date;
}

function getPreviousRange(period: Period, date: DateKey, rangeStart: DateKey): { from: DateKey; through: DateKey } {
  if (period === 'yearly') {
    const previousYear = Number(date.slice(0, 4)) - 1;
    const priorDate = fromDateKey(date);
    const day = Math.min(priorDate.getDate(), new Date(previousYear, priorDate.getMonth() + 1, 0).getDate());
    return { from: `${previousYear}-01-01` as DateKey, through: `${previousYear}-${String(priorDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` as DateKey };
  }
  if (period === 'monthly') {
    const selected = fromDateKey(date);
    const previousMonthEnd = new Date(selected.getFullYear(), selected.getMonth(), 0, 12);
    const day = Math.min(selected.getDate(), previousMonthEnd.getDate());
    const through = `${previousMonthEnd.getFullYear()}-${String(previousMonthEnd.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` as DateKey;
    return { from: `${through.slice(0, 7)}-01` as DateKey, through };
  }
  if (period === 'weekly') return { from: addDays(rangeStart, -7), through: addDays(rangeStart, -1) };
  if (period === 'daily') return { from: addDays(rangeStart, -1), through: addDays(rangeStart, -1) };
  return { from: rangeStart, through: addDays(rangeStart, -1) };
}

function buildTrend(habits: Habit[], logs: HabitLog, from: DateKey, through: DateKey, period: Period): Array<{ rate: number; complete: number; due: number; from: DateKey; through: DateKey }> {
  const result: Array<{ rate: number; complete: number; due: number; from: DateKey; through: DateKey }> = [];
  let cursor = from;
  while (cursor <= through) {
    let end: DateKey;
    if (period === 'yearly' || period === 'all-time') {
      const nextMonth = fromDateKey(cursor);
      nextMonth.setMonth(nextMonth.getMonth() + 1, 0);
      end = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}-${String(nextMonth.getDate()).padStart(2, '0')}` as DateKey;
    } else if (period === 'monthly') {
      const weekday = fromDateKey(cursor).getDay();
      end = addDays(cursor, 6 - ((weekday + 6) % 7));
    } else end = cursor;
    if (end > through) end = through;
    const totals = completionTotals(habits, logs, cursor, end);
    result.push({ rate: totals.due ? totals.complete / totals.due : 0, complete: totals.complete, due: totals.due, from: cursor, through: end });
    cursor = addDays(end, 1);
  }
  return result;
}

function formatShort(date: DateKey): string {
  return fromDateKey(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
