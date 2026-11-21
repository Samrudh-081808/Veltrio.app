import { addDays, completionTotals, currentStreak, dailySummary, fromDateKey, longestPerfectStreak, longestStreak, perfectDayCount, progressOn, toDateKey } from '../../features/habits/habit-calculations';
import type { DateKey, Habit, HabitLog } from '../../features/habits/habit-types';
import { renderHabitIcon } from '../ui/HabitIcon';

const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export type YearSelection = { mode: 'year'; year: number } | { mode: 'range'; startYear: number; endYear: number } | { mode: 'all-time' };
export const milestones = [
  { label: 'One-week streak', kind: 'streak', goal: 7, color: 'var(--color-coral)' },
  { label: '30-day streak', kind: 'streak', goal: 30, color: 'var(--color-coral)' },
  { label: '100-day streak', kind: 'streak', goal: 100, color: 'var(--color-warm-white)' },
  { label: '500 check-ins', kind: 'checkins', goal: 500, color: 'var(--color-blue)' },
  { label: '1,000 check-ins', kind: 'checkins', goal: 1000, color: 'var(--color-blue)' },
  { label: '2,500 check-ins', kind: 'checkins', goal: 2500, color: 'var(--color-blue)' },
  { label: '25 perfect days', kind: 'perfect', goal: 25, color: 'var(--color-mint)' },
  { label: '100 perfect days', kind: 'perfect', goal: 100, color: 'var(--color-mint)' },
];

export function renderYearStatsPanel(habits: Habit[], logs: HabitLog, date: DateKey, filterId: string | null, period: 'yearly' | 'monthly' | 'weekly' | 'daily' | 'all-time'): string {
  const year = date.slice(0, 4);
  const selectedHabit = habits.find((habit) => habit.id === filterId) ?? null;
  const start = periodStart(period, date, habits, logs);
  const summary = completionTotals(selectedHabit ? [selectedHabit] : habits, logs, start, date);
  const rangeCheckins = countCheckins(logs, start, date, filterId);
  const perfectDays = perfectDayCount(habits, logs, start, date);
  const longestPerfect = longestPerfectStreak(habits, logs, start, date);
  const ticker = (key: string, value: number): string => `<span class="number-ticker" data-number-key="glance-${period}-${filterId ?? 'all'}-${key}" data-number-value="${value}">0</span>`;
  const rail = selectedHabit
    ? `<div class="year-stat"><span>Current streak</span><strong>${ticker('current-streak', currentStreak(selectedHabit, logs, date))} <small>days</small></strong></div>
       <div class="year-stat"><span>Longest streak</span><strong>${ticker('longest-streak', longestStreak(selectedHabit, logs, start, date))} <small>in range</small></strong></div>
       <div class="year-stat"><span>Check-ins logged</span><strong>${ticker('checkins', rangeCheckins)} <small>in range</small></strong></div>
       <div class="year-stat"><span>Completion</span><strong>${ticker('completion', summary.due ? Math.round(summary.complete / summary.due * 100) : 0)}<small>% in range</small></strong></div>
       <div class="year-stat"><span>Days tracked</span><strong>${ticker('days-tracked', daysBetweenDate(start, date))} <small>in this view</small></strong></div>`
    : `<div class="year-stat"><span>Perfect days</span><strong>${ticker('perfect-days', perfectDays)} <small>in range</small></strong></div>
       <div class="year-stat"><span>Perfect days in a row</span><strong>${ticker('perfect-streak', longestPerfect)} <small>longest run</small></strong></div>
       <div class="year-stat"><span>Check-ins</span><strong>${ticker('checkins', rangeCheckins)} <small>in range</small></strong></div>
       <div class="year-stat"><span>Completion</span><strong>${ticker('completion', summary.due ? Math.round(summary.complete / summary.due * 100) : 0)}<small>% in range</small></strong></div>
       <div class="year-stat"><span>Longest habit streak</span><strong>${ticker('longest-habit-streak', Math.max(0, ...habits.map((habit) => longestStreak(habit, logs, start, date))))} <small>days</small></strong></div>`;
  const buckets = periodBuckets(period, start, date, habits);
  const chartBars = buckets.map((bucket) => {
    const totals = completionTotals(selectedHabit ? [selectedHabit] : habits, logs, bucket.from, bucket.through);
    const rate = totals.due ? Math.round(totals.complete / totals.due * 100) : 0;
    return { ...bucket, rate, title: `${bucket.label}: ${totals.complete} of ${totals.due} due done` };
  });
  const heading = period === 'yearly' ? `${year} AT A GLANCE` : period === 'monthly' ? `${fromDateKey(date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }).toUpperCase()} AT A GLANCE` : period === 'weekly' ? 'THIS WEEK AT A GLANCE' : period === 'daily' ? `${fromDateKey(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }).toUpperCase()} AT A GLANCE` : 'ALL TIME AT A GLANCE';
  const graphHeading = period === 'yearly' ? 'MONTHLY COMPLETION' : period === 'monthly' ? 'DAILY COMPLETION' : period === 'weekly' ? 'DAILY COMPLETION' : period === 'daily' ? 'HABITS TODAY' : 'YEARLY COMPLETION';
  return `<section class="panel year-stats-panel"><div class="year-summary-heading"><span class="eyebrow">${heading}</span></div><div class="year-stats">${rail}</div><div class="month-chart-title eyebrow" title="Completion rate: completed scheduled habits divided by habits due">${graphHeading} · % OF DUE</div><div class="month-bars" aria-label="${graphHeading.toLowerCase()}, completed scheduled habits divided by habits due">${chartBars.map((item) => `<div class="month-bar-column" title="${item.title}"><i style="height:${item.rate}%"></i><span>${item.label}</span></div>`).join('')}</div></section>`;
}

export function renderYearView(habits: Habit[], logs: HabitLog, _date: DateKey, filterId: string | null, revealDay?: number, replayRunning = false, selection?: YearSelection, selectorOpen = false, selectorMode?: YearSelection['mode']): string {
  const currentYear = new Date().getFullYear();
  const today = toDateKey(new Date());
  const firstHabitYear = habits.length ? Math.min(...habits.map((habit) => Number(habit.createdOn.slice(0, 4)))) : currentYear;
  const firstLogYear = Object.entries(logs).filter(([day, entries]) => day <= toDateKey(new Date()) && Object.values(entries).some((value) => value > 0)).reduce((earliest, [day]) => Math.min(earliest, Number(day.slice(0, 4))), currentYear);
  const registrationYear = Math.min(firstHabitYear, firstLogYear, currentYear);
  const activeSelection: YearSelection = selection ?? { mode: 'year', year: currentYear };
  const openMode = selectorMode ?? activeSelection.mode;
  const rawStart = activeSelection.mode === 'all-time' ? registrationYear : activeSelection.mode === 'range' ? activeSelection.startYear : activeSelection.year;
  const rawEnd = activeSelection.mode === 'all-time' ? currentYear : activeSelection.mode === 'range' ? activeSelection.endYear : activeSelection.year;
  const startYear = Math.max(registrationYear, Math.min(currentYear, rawStart));
  const endYear = Math.max(startYear, Math.min(currentYear, rawEnd));
  const years = Array.from({ length: endYear - startYear + 1 }, (_, index) => startYear + index);
  const label = activeSelection.mode === 'all-time' ? 'All time' : startYear === endYear ? `${startYear}` : `${startYear}–${endYear}`;
  const options = Array.from({ length: currentYear - registrationYear + 1 }, (_, index) => currentYear - index);
  const menu = openMode === 'year'
    ? `<label class="year-selector-field"><span>Year</span><select data-year-single>${options.map((year) => `<option value="${year}" ${year === startYear ? 'selected' : ''}>${year}</option>`).join('')}</select></label><button class="year-selector-apply" type="button" data-year-apply>Show year</button>`
    : openMode === 'range'
      ? `<div class="year-selector-range"><label class="year-selector-field"><span>From</span><select data-year-start>${options.slice().reverse().map((year) => `<option value="${year}" ${year === startYear ? 'selected' : ''}>${year}</option>`).join('')}</select></label><label class="year-selector-field"><span>To</span><select data-year-end>${options.map((year) => `<option value="${year}" ${year === endYear ? 'selected' : ''}>${year}</option>`).join('')}</select></label></div><button class="year-selector-apply" type="button" data-year-apply>Show range</button>`
      : `<p class="year-selector-note">${registrationYear}–${currentYear}, from your first recorded habit or check-in.</p><button class="year-selector-apply" type="button" data-year-apply data-year-all-time>Show all time</button>`;
  const selector = `<div class="year-selector"><button class="year-selector-trigger" type="button" data-year-selector-toggle aria-expanded="${selectorOpen}"><span>${label}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button><div class="year-selector-menu" ${selectorOpen ? '' : 'hidden'}><div class="year-selector-modes"><button type="button" class="${openMode === 'year' ? 'is-active' : ''}" data-year-mode="year" aria-pressed="${openMode === 'year'}">Year</button><button type="button" class="${openMode === 'range' ? 'is-active' : ''}" data-year-mode="range" aria-pressed="${openMode === 'range'}">Range</button><button type="button" class="${openMode === 'all-time' ? 'is-active' : ''}" data-year-mode="all-time" aria-pressed="${openMode === 'all-time'}">All time</button></div>${menu}</div></div>`;
  const heatmaps = years.map((year, index) => {
    const yearEnd = year === currentYear ? today : `${year}-12-31` as DateKey;
    return renderYearHeatmap(habits, logs, yearEnd, filterId, activeSelection.mode === 'year' ? revealDay : undefined, replayRunning && activeSelection.mode === 'year', index === 0, activeSelection.mode === 'year', selector);
  }).join('');
  return `<div class="year-view-scroll ${years.length === 1 ? 'is-single-year' : ''}">${heatmaps}</div>`;
}

function renderYearHeatmap(habits: Habit[], logs: HabitLog, date: DateKey, filterId: string | null, revealDay: number | undefined, replayRunning: boolean, showFilters: boolean, showReplay: boolean, selector: string): string {
  const year = fromDateKey(date).getFullYear();
  const start = `${year}-01-01` as DateKey;
  const selectedHabit = habits.find((habit) => habit.id === filterId) ?? null;
  const endOfView = revealDay === undefined ? date : addDays(start, Math.max(0, Math.min(revealDay, dayOfYearOffset(date)) - 1));
  const summary = completionTotals(selectedHabit ? [selectedHabit] : habits, logs, start, endOfView);
  const checkins = countCheckins(logs, start, endOfView, filterId);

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
      let dayDue = 0;
      let dayComplete = 0;
      if (selectedHabit) {
        const state = progressOn(selectedHabit, logs, dayKey);
        isDue = state.scheduled;
        fraction = state.fraction;
        dayDue = state.scheduled ? 1 : 0;
        dayComplete = state.complete ? 1 : 0;
      } else {
        const daySummary = dailySummary(habits, logs, dayKey);
        isDue = daySummary.due > 0;
        fraction = daySummary.fraction;
        dayDue = daySummary.due;
        dayComplete = daySummary.complete;
      }
      if (isDue) due += 1;
      if (isDue && fraction >= 1) complete += 1;
      const intensity = selectedHabit ? fraction >= 1 ? 4 : 0 : fraction >= 1 ? 4 : fraction > .66 ? 3 : fraction > .33 ? 2 : fraction > 0 ? 1 : 0;
      const title = `${monthName} ${dayIndex + 1}: ${dayComplete} of ${dayDue} due habits done${isDue ? ` · ${Math.round(fraction * 100)}%` : ' · no habits due'}`;
      return `<button class="heat-cell heat-level-${intensity} ${isDue ? 'is-due' : ''} ${selectedHabit ? 'is-habit-filter' : ''}" type="button" data-year-date="${dayKey}" title="${title}" aria-label="${title}"></button>`;
    }).join('');
    const monthRate = due === 0 ? 0 : Math.round((complete / due) * 100);
    return `<div class="heat-row"><span class="heat-month">${monthName}</span><div class="heat-days">${cells}</div><span class="heat-percent">${available.length ? `${monthRate}%` : ''}</span></div>`;
  }).join('');

  const checkinsForHeading = selectedHabit ? checkins : summary.complete;
  const isReplaying = replayRunning;

  return `
    <div class="year-layout" style="--year-heat:${selectedHabit?.color ?? 'var(--color-warm-white)'}">
        <section class="panel year-heat-panel">
          <div class="year-heading">
            <div><span class="eyebrow">${selectedHabit ? escapeHtml(selectedHabit.name.toUpperCase()) : 'ALL HABITS'} · DAY ${dayOfYearOffset(date)}</span><h1>${year}</h1><p>${checkinsForHeading.toLocaleString()} ${selectedHabit ? 'days done' : 'check-ins'} in this year${isReplaying ? ' · REPLAYING' : ''}</p></div>
            <div class="year-actions">${showFilters ? selector : ''}${showReplay ? `<button class="replay-button" type="button" data-replay-year>${isReplaying ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg> Pause replay' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.8c0-.8.9-1.3 1.6-.9l9.2 5.2a1 1 0 0 1 0 1.8l-9.2 5.2c-.7.4-1.6-.1-1.6-.9z"/></svg> Replay the year'}</button>` : ''}</div>
          </div>
          ${showFilters ? `<div class="year-filters">${filters}<button class="year-edit" type="button" aria-label="Edit habits" data-view="habits">✎</button></div>` : ''}
          <div class="heatmap-wrap">
            <div class="heat-axis"><span></span><div>${Array.from({ length: 16 }, (_, index) => `<span>${index * 2 + 1}</span>`).join('')}</div><span></span></div>
            <div class="heatmap-grid">${rows}</div>
          </div>
          <div class="heatmap-legend">${selectedHabit ? '<span>NOT DONE</span><i class="heat-state-off"></i><span>DONE</span><i class="heat-state-on"></i>' : '<span>LESS</span><i class="heat-level-0"></i><i class="heat-level-1"></i><i class="heat-level-2"></i><i class="heat-level-3"></i><i class="heat-level-4"></i><span>PERFECT</span>'}<small>Click a day to open it and correct it</small></div>
    </div>
  `;
}

function periodStart(period: 'yearly' | 'monthly' | 'weekly' | 'daily' | 'all-time', date: DateKey, habits: Habit[], logs: HabitLog): DateKey {
  if (period === 'yearly') return `${date.slice(0, 4)}-01-01` as DateKey;
  if (period === 'monthly') return `${date.slice(0, 7)}-01` as DateKey;
  if (period === 'weekly') return addDays(date, -((fromDateKey(date).getDay() + 6) % 7));
  if (period === 'daily') return date;
  const recordedLog = Object.entries(logs).filter(([day, entries]) => day <= date && Object.values(entries).some((value) => value > 0)).map(([day]) => day).sort()[0] as DateKey | undefined;
  const firstHabit = habits.reduce<DateKey | null>((earliest, habit) => !earliest || habit.createdOn < earliest ? habit.createdOn : earliest, null);
  if (firstHabit && recordedLog) return firstHabit < recordedLog ? firstHabit : recordedLog;
  return firstHabit ?? recordedLog ?? date;
}

function periodBuckets(period: 'yearly' | 'monthly' | 'weekly' | 'daily' | 'all-time', from: DateKey, through: DateKey, habits: Habit[]): Array<{ label: string; from: DateKey; through: DateKey }> {
  if (period === 'daily') return habits.map((habit) => ({ label: habit.name.slice(0, 3), from: through, through }));
  const result: Array<{ label: string; from: DateKey; through: DateKey }> = [];
  let cursor = from;
  while (cursor <= through) {
    let end: DateKey;
    let label: string;
    if (period === 'yearly') {
      const monthEnd = fromDateKey(cursor);
      monthEnd.setMonth(monthEnd.getMonth() + 1, 0);
      end = `${monthEnd.getFullYear()}-${String(monthEnd.getMonth() + 1).padStart(2, '0')}-${String(monthEnd.getDate()).padStart(2, '0')}` as DateKey;
      label = monthNames[monthEnd.getMonth()][0];
    } else if (period === 'all-time') {
      end = `${cursor.slice(0, 4)}-12-31` as DateKey;
      label = cursor.slice(2, 4);
    } else {
      end = cursor;
      label = period === 'weekly' ? fromDateKey(cursor).toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 1).toUpperCase() : cursor.slice(-2).replace(/^0/, '');
    }
    if (end > through) end = through;
    result.push({ label, from: cursor, through: end });
    cursor = addDays(end, 1);
  }
  return result;
}

function countCheckins(logs: HabitLog, from: DateKey, through: DateKey, habitId: string | null): number {
  let total = 0;
  for (let day = from; day <= through; day = addDays(day, 1)) {
    const dayLog = logs[day] ?? {};
    total += Object.entries(dayLog).filter(([id, value]) => (!habitId || id === habitId) && value > 0).length;
  }
  return total;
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
