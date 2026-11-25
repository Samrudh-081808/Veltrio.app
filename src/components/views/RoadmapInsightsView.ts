import type { Goal } from '../../features/habits/habit-storage';
import { formatInsightDate, roadmapInsightData, type InsightsRange } from '../../features/goals/roadmap-insights';

export function renderRoadmapInsights(goals: Goal[], range: InsightsRange): string {
  const data = roadmapInsightData(goals, range);
  const summary = data.milestones.length
    ? `${range === 'all' ? 'All' : 'Next 90 days:'} ${data.milestones.length} milestones, ${data.totalSteps} steps. ${data.remainingSteps ? `At one step a week you finish every step by ${formatInsightDate(data.estimatedFinish)}.` : 'Every step is complete.'}`
    : 'Your roadmap insights will appear here when you add a long-term milestone.';
  const nextDue = data.nextDue
    ? `${data.nextDueDays! < 0 ? `Overdue by ${Math.abs(data.nextDueDays!)} days` : data.nextDueDays === 0 ? 'Due today' : `In ${data.nextDueDays} days`} · ${escapeHtml(data.nextDue.title)} · ${formatInsightDate(data.nextDue.date)}`
    : 'No upcoming dates';
  const dueMax = Math.max(1, ...data.months.map((month) => month.count));
  const bestMonth = data.tallestMonth?.count ? `${data.tallestMonth.label} is the heaviest month` : 'No dated steps ahead';
  const maxWeek = Math.max(1, ...data.weeks.map((week) => week.count));
  const bestWeekLabel = data.bestWeek?.count ? `Best week: ${data.bestWeek.label}, ${data.bestWeek.count} steps` : 'No dated completions yet';
  const start = new Date(data.rangeStart);
  const end = new Date(data.rangeEnd);
  const axisMonths: Array<{ label: string; left: number }> = [];
  for (let time = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1); time <= data.rangeEnd; time = new Date(Date.UTC(new Date(time).getUTCFullYear(), new Date(time).getUTCMonth() + 1, 1)).getTime()) {
    axisMonths.push({ label: new Intl.DateTimeFormat(undefined, { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(time)), left: Math.max(0, Math.min(100, (time - data.rangeStart) / Math.max(86400000, data.rangeEnd - data.rangeStart) * 100)) });
  }
  const todayOffset = Math.max(0, Math.min(100, (Date.now() - data.rangeStart) / Math.max(86400000, data.rangeEnd - data.rangeStart) * 100));
  const timelineDescription = data.timeline.length
    ? `Timeline of ${data.timeline.length} milestones from ${formatInsightDate(start)} to ${formatInsightDate(end)}.`
    : 'No milestones to display.';
  const chartMonths = data.months.length ? data.months.map((month) => `<div class="roadmap-insights-month"><strong>${month.count}</strong><span class="roadmap-insights-month-bar ${month.count === data.tallestMonth?.count && month.count ? 'is-best' : ''}" style="--bar-height:${Math.max(4, month.count / dueMax * 100)}%"></span><small>${escapeHtml(month.label)}</small></div>`).join('') : '<p class="roadmap-insights-empty">No upcoming dated steps.</p>';
  const weeklyBars = data.weeks.map((week) => `<div class="roadmap-insights-week"><strong>${week.count}</strong><span class="roadmap-insights-week-bar ${week.count === data.bestWeek?.count && week.count ? 'is-best' : ''}" style="--bar-height:${week.count ? Math.max(4, week.count / maxWeek * 100) : 4}px"></span><small>${escapeHtml(week.label)}</small></div>`).join('');
  const notes = data.notes.length ? data.notes.map((note) => `<li class="${note.good ? 'is-good' : 'is-warning'}"><i aria-hidden="true"></i><span>${escapeHtml(note.text)}</span></li>`).join('') : '<li class="is-good"><i aria-hidden="true"></i><span>Nothing needs attention.</span></li>';

  return `<section class="roadmap-insights-page" aria-labelledby="roadmap-insights-title">
    <header class="roadmap-insights-header"><div><h1 id="roadmap-insights-title">Roadmap insights</h1><p>${escapeHtml(summary)}</p></div><button type="button" class="roadmap-insights-back" data-roadmap-insights-back aria-label="Back to roadmap"><span class="roadmap-insights-back-icon" aria-hidden="true">←</span><span>Back to roadmap</span></button></header>
    <section class="roadmap-insights-stats" aria-label="Roadmap summary">
      <article class="roadmap-insights-stat roadmap-insights-stat--featured"><span class="roadmap-insights-kicker">MILESTONES DONE</span><strong>${data.doneMilestones}<small>/${data.milestones.length}</small></strong><div class="roadmap-insights-progress" role="progressbar" aria-label="Milestones done" aria-valuenow="${data.doneMilestones}" aria-valuemin="0" aria-valuemax="${Math.max(1, data.milestones.length)}"><i style="width:${data.milestones.length ? data.doneMilestones / data.milestones.length * 100 : 0}%"></i></div></article>
      <article class="roadmap-insights-stat roadmap-insights-stat--featured roadmap-insights-stat--next"><span class="roadmap-insights-kicker">NEXT DUE</span><strong>${data.nextDueDays === undefined ? '—' : data.nextDueDays < 0 ? `${Math.abs(data.nextDueDays)}d` : `${data.nextDueDays}d`}</strong><p>${escapeHtml(nextDue)}</p></article>
      <article class="roadmap-insights-stat"><span class="roadmap-insights-kicker">FOCUS THIS MONTH</span><strong>—</strong><p>No sessions yet</p></article>
      <article class="roadmap-insights-stat"><span class="roadmap-insights-kicker">PACE</span><strong>${data.pace.toFixed(1)}<small>/wk</small></strong><p>Average steps finished over the last 4 weeks</p></article>
    </section>
    <section class="roadmap-insights-card roadmap-insights-timeline-card"><div class="roadmap-insights-card-head"><div><span class="roadmap-insights-kicker">ROADMAP</span><h2>Milestone timeline</h2></div><span class="roadmap-insights-caption">${data.timeline.length} milestones</span></div>
      ${data.timeline.length ? `<div class="roadmap-insights-timeline-scroll"><div class="roadmap-insights-timeline" role="img" aria-label="${escapeHtml(timelineDescription)}"><div class="roadmap-insights-axis"><div class="roadmap-insights-axis-spacer"></div><div class="roadmap-insights-axis-track">${axisMonths.map((month) => `<span style="left:${month.left}%">${escapeHtml(month.label)}</span>`).join('')}<b class="roadmap-insights-today-axis" style="left:${todayOffset}%">Today</b></div></div>${data.timeline.map((item) => `<div class="roadmap-insights-timeline-row"><div class="roadmap-insights-timeline-label"><strong>${escapeHtml(item.goal.title)}</strong><small>${item.total ? `${item.done} of ${item.total} steps` : 'No steps'} · ${item.dueDate ? item.overdue ? `overdue by ${Math.abs(Math.round((Date.parse(`${item.dueDate}T00:00:00Z`) - Date.now()) / 86400000))} days` : `due ${formatInsightDate(item.dueDate)}` : 'no target date'}</small></div><div class="roadmap-insights-track">${item.width ? `<span class="roadmap-insights-grid-lines">${axisMonths.map((month) => `<i style="left:${month.left}%"></i>`).join('')}</span><span class="roadmap-insights-today" style="left:${todayOffset}%"></span><span class="roadmap-insights-bar ${item.overdue ? 'is-overdue' : ''} ${item.done ? '' : 'is-empty'}" style="left:${item.left}%;width:${item.width}%"><i class="is-done" style="width:${item.total ? item.done / item.total * 100 : 0}%"></i></span>` : '<span class="roadmap-insights-undated">No dates</span>'}</div></div>`).join('')}</div></div>` : '<p class="roadmap-insights-empty">Add milestone dates to see them on a shared timeline.</p>'}
    </section>
    <section class="roadmap-insights-card-pair"><article class="roadmap-insights-card"><div class="roadmap-insights-card-head"><div><span class="roadmap-insights-kicker">OPEN STEP DATES</span><h2>Steps due per month</h2></div><span class="roadmap-insights-caption">${escapeHtml(bestMonth)}</span></div><div class="roadmap-insights-month-chart" role="img" aria-label="Open steps due by month. ${escapeHtml(bestMonth)}">${chartMonths}</div></article>
      <article class="roadmap-insights-card"><div class="roadmap-insights-card-head"><div><span class="roadmap-insights-kicker">FOCUS TIME</span><h2>Where focus time went</h2></div><span class="roadmap-insights-caption">This month</span></div><p class="roadmap-insights-empty">No sessions yet.</p><!-- TODO: Add milestone-linked focus sessions when the app records them. --></article></section>
    <section class="roadmap-insights-card-pair"><article class="roadmap-insights-card"><div class="roadmap-insights-card-head"><div><span class="roadmap-insights-kicker">COMPLETION PACE</span><h2>Steps finished per week</h2></div><span class="roadmap-insights-caption">${escapeHtml(bestWeekLabel)}</span></div><div class="roadmap-insights-week-chart" role="img" aria-label="Steps finished per week over the last eight weeks. ${escapeHtml(bestWeekLabel)}">${weeklyBars}</div></article>
      <article class="roadmap-insights-card"><div class="roadmap-insights-card-head"><div><span class="roadmap-insights-kicker">ROADMAP SIGNALS</span><h2>Worth a look</h2></div></div><ul class="roadmap-insights-notes">${notes}</ul></article></section>
  </section>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
