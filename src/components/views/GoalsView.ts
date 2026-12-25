import type { Goal } from '../../features/habits/habit-storage';
import { renderLongTermRoadmap } from './LongTermGoalsRoadmap';
import { renderRoadmapInsights } from './RoadmapInsightsView';
import type { InsightsRange } from '../../features/goals/roadmap-insights';

export function renderGoalsView(goals: Goal[], selectedId: string | null, type: 'quick' | 'long-term', editorOpen = false, openMenuId: string | null = null, detailsId: string | null = null, focusDurationMinutes = 25, remainingSeconds = focusDurationMinutes * 60, timerRunning = false, calendarMonth = new Date(), selectedCalendarDate = new Date(), focusTimerColor = '#36d6aa', focusColorPickerOpen = false, pendingQuickGoalMoves: ReadonlySet<string> = new Set(), managingMilestoneId: string | null = null, quickGoalArrivalId: string | null = null, creatingGoal: Goal | null = null, roadmapTipDismissed = false, insightsOpen = false, insightsRange: InsightsRange = 'all'): string {
  const items = goals.filter((goal) => goal.type === type);
  if (type === 'long-term' && insightsOpen) return `<div class="goals-view goals-view--insights">${renderRoadmapInsights(items, insightsRange)}</div>`;
  const quickGoalOrder = type === 'quick'
    ? editorOpen && selectedId
      ? [
        ...items.filter((goal) => goal.id === selectedId),
        ...items.filter((goal) => goal.id !== selectedId && (!goal.completed || pendingQuickGoalMoves.has(goal.id))),
        ...items.filter((goal) => goal.id !== selectedId && goal.completed && !pendingQuickGoalMoves.has(goal.id)).map((goal, index) => ({ goal, index, time: Date.parse(goal.completedAt ?? '') }))
          .sort((a, b) => {
            const aKnown = Number.isFinite(a.time);
            const bKnown = Number.isFinite(b.time);
            if (aKnown && bKnown) return b.time - a.time || b.index - a.index;
            if (aKnown !== bKnown) return aKnown ? -1 : 1;
            return b.index - a.index;
          }).map(({ goal }) => goal),
      ]
      : [
      ...items.filter((goal) => !goal.completed || pendingQuickGoalMoves.has(goal.id)),
      ...items.filter((goal) => goal.completed && !pendingQuickGoalMoves.has(goal.id)).map((goal, index) => ({ goal, index, time: Date.parse(goal.completedAt ?? '') }))
        .sort((a, b) => {
          const aKnown = Number.isFinite(a.time);
          const bKnown = Number.isFinite(b.time);
          if (aKnown && bKnown) return b.time - a.time || b.index - a.index;
          if (aKnown !== bKnown) return aKnown ? -1 : 1;
          return b.index - a.index;
        })
        .map(({ goal }) => goal),
    ]
    : items;
  const rows = quickGoalOrder.filter((goal) => goal.title || (editorOpen && goal.id === selectedId)).map((goal) => {
    if (editorOpen && goal.id === selectedId) return `<article class="goal-habit-card goal-habit-card--editing" data-goal-card="${esc(goal.id)}" style="--habit:${safeGoalColor(goal.color)};--goal-accent:${safeGoalColor(goal.color)}"><label class="goal-color-swatch" title="Choose a Veltrio color"><select data-goal-color="${esc(goal.id)}" aria-label="Choose goal color">${colorOptions(goal.color)}</select><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6 4 4M4 20l4.5-1 10.8-10.8a2.12 2.12 0 0 0-3-3L5.5 16 4 20Z"/></svg></label>
      <form class="goal-inline-editor" data-goal-editor><label class="visually-hidden" for="goal-title-inline">Goal name</label><input id="goal-title-inline" name="title" maxlength="72" placeholder="Goal name" required value="${attr(goal.title)}" autofocus /><label class="visually-hidden" for="goal-description-inline">Description</label><textarea id="goal-description-inline" name="description" maxlength="180" rows="2" placeholder="Description (optional)">${esc(goal.description ?? '')}</textarea>
      ${type === 'long-term' ? `<div class="goal-inline-extra"><label>Target<input name="progressTarget" type="number" min="1" max="9999" value="${goal.progressTarget ?? 1}" /></label><label>Date<input name="targetDate" type="date" value="${goal.targetDate ?? ''}" /></label></div>` : ''}
      <div class="goal-inline-actions"><button type="button" class="soft-button" data-goal-cancel>Cancel</button><button type="submit" class="habit-new-button soft-button">Save</button></div></form></article>`;
    const target = type === 'quick' ? 1 : goal.progressTarget ?? 1;
    const progress = type === 'quick' ? Number(goal.completed) : goal.completed ? target : Math.min(goal.progress ?? 0, target);
    const percent = Math.round(progress / target * 100);
    const color = safeGoalColor(goal.color);
    return `<article class="goal-habit-card ${goal.id === selectedId ? 'is-selected' : ''} ${goal.completed ? 'is-done' : ''}" data-goal-card="${esc(goal.id)}" style="--habit:${color};--goal-accent:${color}"><span class="habit-card__completion-fill" aria-hidden="true"></span>
      <button type="button" class="goal-habit-card-select" data-goal-select="${esc(goal.id)}" aria-label="Select goal ${esc(goal.title)}"><span class="goal-habit-card-top"><span class="goal-habit-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2"/></svg></span></span><span class="habit-card__completion-burst" aria-hidden="true"><b>+10</b></span>
      <span class="goal-habit-text"><strong class="goal-habit-title">${esc(goal.title)}</strong>${goal.description ? `<span class="goal-habit-description">${esc(goal.description)}</span>` : ''}</span>${type === 'long-term' ? `<span class="goal-habit-card-bottom"><span>${goal.completed ? 'Completed' : `${progress} / ${target}`}</span><span class="goal-mini-track"><i style="width:${percent}%"></i></span></span>` : ''}</button>
      <div class="goal-card-menu-wrap"><button type="button" class="goal-card-menu-button" data-goal-menu="${esc(goal.id)}" aria-label="More options for ${esc(goal.title)}" aria-haspopup="menu" aria-expanded="${openMenuId === goal.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg></button>${openMenuId === goal.id ? `<div class="goal-card-menu" role="menu"><button type="button" role="menuitem" data-goal-edit="${esc(goal.id)}">Edit</button><button type="button" role="menuitem" data-goal-details="${esc(goal.id)}">Details</button></div>` : ''}</div>
      ${detailsId === goal.id ? `<section class="goal-details-popover" aria-label="${esc(goal.title)} details"><button type="button" class="goal-details-close" data-goal-details-close aria-label="Close details">×</button><strong>${esc(goal.title)}</strong><dl><div><dt>Created</dt><dd>${dateLabel(goal.createdOn)}</dd></div><div><dt>Status</dt><dd>${goal.completed ? 'Done' : 'Not done'}</dd></div>${goal.completed && goal.completedAt ? `<div><dt>Completed</dt><dd>${dateTimeLabel(goal.completedAt)}</dd></div>` : ''}</dl></section>` : ''}
      ${type === 'quick' ? `<div class="goal-card-footer"><span class="goal-status-chip ${goal.completed ? 'is-done' : 'is-pending'}"><i class="goal-status-dot" aria-hidden="true"></i>${goal.completed ? 'Done' : 'Not done'}</span><button type="button" class="complete-button goal-card-progress-button goal-quick-complete ${goal.completed ? 'is-checked' : ''}" data-goal-card-progress="${esc(goal.id)}" aria-label="${goal.completed ? 'Mark incomplete' : 'Mark done'}: ${esc(goal.title)}"><span class="complete-button__icon" aria-hidden="true">✓</span></button></div>` : `<button type="button" class="goal-card-progress-button" data-goal-card-progress="${esc(goal.id)}" aria-label="${goal.completed ? 'Goal completed' : 'Add progress to'} ${esc(goal.title)}" ${goal.completed ? 'disabled' : ''}>${goal.completed ? '✓' : '+'}</button>`}</article>`;
  }).join('');
  const creatingQuickGoal = type === 'quick' && editorOpen && Boolean(items.find((goal) => goal.id === selectedId && !goal.title));
  const showQuickGoalCreator = type === 'quick' && !creatingQuickGoal && !quickGoalArrivalId && !editorOpen;
  const content = type === 'long-term'
    ? renderLongTermRoadmap(items, editorOpen ? selectedId : null, managingMilestoneId, creatingGoal, roadmapTipDismissed)
    : `<section class="panel goals-list-panel"><div class="goals-list">${showQuickGoalCreator ? '<button type="button" class="goal-create-card" data-goal-new><span>＋</span><strong>New goal</strong></button>' : ''}${rows}</div></section>`;
  const goalTypeNav = `<nav class="goal-type-nav" aria-label="Goal type"><button type="button" data-goal-type="quick" class="${type === 'quick' ? 'is-active' : ''}">Quick Goals</button><button type="button" data-goal-type="long-term" class="${type === 'long-term' ? 'is-active' : ''}">Long-term goals</button></nav>`;
  return `<div class="goals-view"><header class="goals-heading"><h1>${type === 'quick' ? 'Quick Goals' : 'Long-term goals'}</h1>${goalTypeNav}</header><div class="goals-layout ${type === 'long-term' ? 'goals-layout--long-term' : ''}">${content}${type === 'quick' ? `<aside class="panel goal-editor-panel">${renderGoalSidebar(focusDurationMinutes, remainingSeconds, timerRunning, calendarMonth, selectedCalendarDate, items, focusTimerColor, focusColorPickerOpen)}</aside>` : ''}</div></div>`;
}

export function renderGoalSidebar(focusDurationMinutes: number, remainingSeconds: number, timerRunning: boolean, calendarMonth: Date, selectedCalendarDate: Date, goals: Goal[], focusTimerColor = '#36d6aa', focusColorPickerOpen = false): string {
  const today = new Date();
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(calendarMonth);
  const todayKey = today.toDateString();
  const viewingCurrentMonth = year === today.getFullYear() && month === today.getMonth();
  const selectedIsToday = selectedCalendarDate.toDateString() === todayKey;
  const cells = `${Array.from({ length: firstWeekday }, () => '<span class="goal-calendar-blank" aria-hidden="true"></span>').join('')}${Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const cellDate = new Date(year, month, day);
    const todayMatch = cellDate.toDateString() === today.toDateString();
    const selected = cellDate.toDateString() === selectedCalendarDate.toDateString();
    const past = cellDate < new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return `<button type="button" role="gridcell" class="goal-calendar-day ${todayMatch ? 'is-today' : ''} ${past ? 'is-past' : ''} ${selected ? 'is-selected' : ''}" data-goal-calendar-day="${key}" aria-label="${new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(cellDate)}" aria-pressed="${selected}" ${todayMatch ? 'aria-current="date"' : ''}>${day}</button>`;
  }).join('')}`;
  const circumference = 2 * Math.PI * 48;
  const totalSeconds = focusDurationMinutes * 60;
  const offset = circumference * (1 - Math.max(0, Math.min(totalSeconds, remainingSeconds)) / totalSeconds);
  const elapsedRatio = 1 - Math.max(0, Math.min(totalSeconds, remainingSeconds)) / totalSeconds;
  const glowRadius = 4 + elapsedRatio * 12;
  const glowStrength = Math.round(30 + elapsedRatio * 48);
  const minutes = Math.floor(remainingSeconds / 60).toString().padStart(2, '0');
  const seconds = (remainingSeconds % 60).toString().padStart(2, '0');
  const selectedLabel = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }).format(selectedCalendarDate);
  const completedGoals = goals.filter((goal) => goal.completed).length;
  const goalCount = goals.length;
  const completionPercent = goalCount ? Math.round(completedGoals / goalCount * 100) : 0;
  return `<section class="goal-focus-widget" style="--focus-color:${safeFocusColor(focusTimerColor)}"><div class="goal-widget-heading"><span class="eyebrow">FOCUS TIMER</span><div class="goal-focus-heading-actions"><div class="goal-focus-color-wrap"><button type="button" class="goal-focus-color-edit" data-focus-color-edit aria-label="Edit focus timer color" aria-expanded="${focusColorPickerOpen}" title="Edit timer color"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6 4 4M4 20l4.5-1 10.8-10.8a2.12 2.12 0 0 0-3-3L5.5 16 4 20Z"/></svg></button>${focusColorPickerOpen ? `<div class="goal-focus-color-popover" role="group" aria-label="Focus timer color"><label class="goal-focus-custom-color">Custom color<input type="color" data-focus-color-custom value="${safeFocusColor(focusTimerColor)}" aria-label="Choose a custom timer color"></label><span class="goal-focus-color-caption">VELTRIO COLORS</span><div class="goal-focus-color-swatches">${focusPalette.map(({ name, value }) => `<button type="button" data-focus-color="${value}" aria-label="${name}" title="${name}" class="${safeFocusColor(focusTimerColor) === value ? 'is-selected' : ''}" style="--swatch:${value}"></button>`).join('')}</div></div>` : ''}</div><button type="button" class="goal-focus-fullscreen" data-focus-fullscreen aria-label="Enter fullscreen focus timer" title="Fullscreen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v4M16 4h4v4M20 16v4h-4M4 16v4h4"/></svg></button></div></div><button type="button" class="goal-focus-fullscreen-close" data-focus-fullscreen-close aria-label="Exit fullscreen focus timer" title="Exit fullscreen">×</button><div class="goal-focus-clock"><svg viewBox="0 0 112 112" aria-hidden="true"><circle class="goal-focus-track" cx="56" cy="56" r="48"/><circle class="goal-focus-progress" data-focus-ring cx="56" cy="56" r="48" style="stroke-dasharray:${circumference};stroke-dashoffset:${offset};--focus-glow-radius:${glowRadius}px;--focus-glow-strength:${glowStrength}%"/></svg><strong data-focus-time>${minutes}:${seconds}</strong></div><div class="goal-focus-adjust" aria-label="Adjust focus duration"><button type="button" data-focus-adjust="-5" aria-label="Reduce focus duration by five minutes" ${timerRunning ? 'disabled' : ''}>−</button><span>${focusDurationMinutes} min</span><button type="button" data-focus-adjust="5" aria-label="Increase focus duration by five minutes" ${timerRunning ? 'disabled' : ''}>＋</button></div><div class="goal-focus-actions"><button type="button" class="goal-focus-toggle" data-focus-toggle aria-label="${timerRunning ? 'Pause' : 'Start'} focus timer">${timerRunning ? 'Pause' : 'Start'}</button><button type="button" class="goal-focus-reset" data-focus-reset ${remainingSeconds === totalSeconds ? 'disabled' : ''}>Reset</button></div></section><section class="goal-calendar-widget"><div class="goal-widget-heading"><span class="eyebrow">YOUR MONTH</span><div class="goal-calendar-month"><button type="button" data-goal-calendar-shift="-1" aria-label="Previous month">‹</button><strong>${monthName}</strong><button type="button" data-goal-calendar-shift="1" aria-label="Next month">›</button>${!selectedIsToday || !viewingCurrentMonth ? '<button type="button" class="goal-calendar-today-pill" data-goal-calendar-today>Today</button>' : ''}</div></div><div class="goal-calendar-grid" role="grid" aria-label="${monthName}"><span class="goal-calendar-weekday" role="columnheader">S</span><span class="goal-calendar-weekday" role="columnheader">M</span><span class="goal-calendar-weekday" role="columnheader">T</span><span class="goal-calendar-weekday" role="columnheader">W</span><span class="goal-calendar-weekday" role="columnheader">T</span><span class="goal-calendar-weekday" role="columnheader">F</span><span class="goal-calendar-weekday" role="columnheader">S</span>${cells}</div><div class="goal-calendar-selected">Selected <strong>${selectedLabel}</strong></div></section><section class="goal-quick-summary"><div class="goal-quick-summary-head"><span class="eyebrow">QUICK GOALS</span><strong>${completedGoals} <span>/ ${goalCount}</span></strong></div><div class="goal-quick-summary-track" role="progressbar" aria-label="Quick goals completed" aria-valuenow="${completedGoals}" aria-valuemin="0" aria-valuemax="${Math.max(goalCount, 1)}" aria-valuetext="${completedGoals} of ${goalCount} goals done"><i style="width:${completionPercent}%"></i></div><div class="goal-quick-summary-counts"><span><strong>${completedGoals}</strong> Done</span><span><strong>${goalCount}</strong> Created</span></div></section>`;
}

const focusPalette = [{ name: 'Coral', value: '#ff795f' }, { name: 'Sunshine', value: '#ffd044' }, { name: 'Lime', value: '#b7f33a' }, { name: 'Mint', value: '#36d6aa' }, { name: 'Sky', value: '#47b6f2' }, { name: 'Violet', value: '#a47cf3' }, { name: 'Pink', value: '#ec5e9c' }, { name: 'Warm white', value: '#e5ddc7' }];
function safeFocusColor(value: string): string { return /^#[\da-f]{6}$/i.test(value) ? value : '#36d6aa'; }

function dateLabel(value: string): string { return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)); }
function dateTimeLabel(value: string): string { return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value)); }
const goalColors = [{ name: 'Coral', value: '#ff795f' }, { name: 'Sunshine', value: '#ffd044' }, { name: 'Lime', value: '#b7f33a' }, { name: 'Mint', value: '#36d6aa' }, { name: 'Sky', value: '#47b6f2' }, { name: 'Violet', value: '#a47cf3' }, { name: 'Pink', value: '#ec5e9c' }, { name: 'Warm white', value: '#e5ddc7' }];
function safeGoalColor(value?: string): string { return goalColors.some((color) => color.value === value?.toLowerCase()) ? value!.toLowerCase() : '#b7f33a'; }
function colorOptions(value?: string): string { return goalColors.map(({ name, value: color }) => `<option value="${color}" ${safeGoalColor(value) === color ? 'selected' : ''}>${name}</option>`).join(''); }
function esc(value: string): string { return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c); }
function attr(value: string): string { return esc(value); }
