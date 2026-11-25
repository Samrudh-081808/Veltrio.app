import type { Goal, GoalSubStep } from '../../features/habits/habit-storage';

type RoadmapPoint = { x: number; y: number };
let decorationCacheKey = '';
let decorationCacheMarkup = '';
let milepostCacheMarkup = '';
const roadmapIcons: Record<string, string> = {
  flag: '<path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21zM4 5.5v15.5"/>',
  star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
};

const makeSteps = (goalId: string, total: number, done = 0): GoalSubStep[] => Array.from({ length: total }, (_, index) => ({
  id: `${goalId}-step-${index + 1}`,
  title: `Step ${index + 1}`,
  completed: index < done,
}));

export type RoadmapState = {
  expandedId: string | null;
  activeStepId: string | null;
  moreOpenId: string | null;
};

export function goalSteps(goal: Goal): GoalSubStep[] {
  if (goal.subSteps?.length) return goal.subSteps;
  const count = Math.max(0, Math.floor(goal.progressTarget ?? 0));
  return count > 1 ? makeSteps(goal.id, count, Math.min(count, Math.floor(goal.progress ?? 0))) : [];
}

export function renderStepDatePicker(goalId: string, step: GoalSubStep, fieldName = `stepDate:${step.id}`, kind: 'step' | 'milestone' = 'step'): string {
  const date = step.targetDate ? new Date(`${step.targetDate}T00:00:00`) : new Date();
  const year = date.getFullYear();
  const month = date.getMonth();
  const label = step.targetDate ? formatDate(step.targetDate) : 'Set date';
  return `<div class="roadmap-step-date-picker ${step.targetDate ? 'has-date' : ''}" data-road-date-picker data-road-date-kind="${kind}" data-road-date-goal="${esc(goalId)}" data-road-date-step="${kind === 'step' ? esc(step.id) : ''}"><button type="button" class="roadmap-step-date-trigger" data-road-date-open aria-expanded="false" aria-label="${esc(label === 'Set date' ? 'Set' : 'Change')} target date for ${esc(step.title)}" title="${esc(label)}"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3.5" width="12" height="10" rx="2"/><path d="M5 2v3M11 2v3M2 6.5h12"/></svg></button><input type="hidden" name="${esc(fieldName)}" value="${esc(step.targetDate ?? '')}" data-road-date-value><div class="roadmap-step-date-calendar" data-road-date-calendar data-calendar-month="${year}-${String(month + 1).padStart(2, '0')}" hidden>${renderStepDateCalendar(year, month, step.targetDate)}</div></div>`;
}

export function renderMilestoneDatePicker(goal: Goal): string {
  return renderStepDatePicker(goal.id, { id: 'milestone-target-date', title: 'milestone', completed: false, targetDate: goal.targetDate }, 'targetDate', 'milestone');
}

export function renderStepDateCalendar(year: number, month: number, selectedDate?: string): string {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(year, month, 1));
  const blanks = Array.from({ length: firstDay }, () => '<span class="roadmap-date-blank" aria-hidden="true"></span>').join('');
  const days = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date(year, month, day));
    return `<button type="button" class="roadmap-date-day ${selectedDate === dateKey ? 'is-selected' : ''}" data-road-date-choice="${dateKey}" aria-label="${weekday} ${day} ${monthLabel}" aria-pressed="${selectedDate === dateKey}">${day}</button>`;
  }).join('');
  return `<div class="roadmap-date-calendar-header"><button type="button" data-road-date-nav="-1" aria-label="Previous month">‹</button><strong>${monthLabel}</strong><button type="button" data-road-date-nav="1" aria-label="Next month">›</button></div><div class="roadmap-date-weekdays" aria-hidden="true"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div><div class="roadmap-date-days">${blanks}${days}</div><button type="button" class="roadmap-date-clear" data-road-date-clear>Clear date</button>`;
}

export function renderLongTermRoadmap(goals: Goal[], editingId: string | null, managingId: string | null = null, creatingGoal: Goal | null = null, tipDismissed = false): string {
  const sorted = [...goals].sort((a, b) => (a.targetDate ?? '9999-12-31').localeCompare(b.targetDate ?? '9999-12-31'));
  const managingGoal = sorted.find((goal) => goal.id === managingId) ?? (creatingGoal?.id === managingId ? creatingGoal : undefined);
  const creating = Boolean(managingGoal && creatingGoal?.id === managingGoal.id);
  const completedCount = sorted.filter((goal) => goal.completed).length;
  const nextGoal = sorted.find((goal) => !goal.completed);
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const daysUntil = nextGoal?.targetDate ? Math.round((Date.parse(`${nextGoal.targetDate}T00:00:00Z`) - today) / 86400000) : undefined;
  const nextLabel = !nextGoal ? 'all milestones complete' : daysUntil === undefined ? 'next date not set' : daysUntil < 0 ? `overdue by ${Math.abs(daysUntil)} days` : daysUntil === 0 ? 'due today' : `next in ${daysUntil} days`;
  const currentId = nextGoal?.id ?? sorted[0]?.id;
  const placeholderCount = Math.max(0, 8 - sorted.length);
  const routeSlotCount = sorted.length + 1 + placeholderCount;
  const points = Array.from({ length: routeSlotCount + 1 }, (_, index) => `<i class="roadmap-waypoint" data-road-point="${index}" aria-hidden="true"></i>`).join('');
  return `<section class="panel roadmap-panel" aria-label="Long-term goals roadmap"><div class="roadmap-toolbar"><div><span class="eyebrow">YOUR ROADMAP</span><p>One step at a time. Keep moving forward.</p></div><div class="roadmap-toolbar-meta"><span class="roadmap-progress-summary">${completedCount} of ${sorted.length} done · ${nextLabel}</span><button type="button" class="roadmap-count roadmap-count--insights" data-roadmap-insights-open aria-label="Open roadmap insights">${sorted.length} milestones<span aria-hidden="true">↗</span></button></div></div>${editingId ? `<div class="roadmap-editing-note">Finish editing your goal above before opening the roadmap.</div>` : ''}<div class="roadmap-scroll" data-road-scroll tabindex="0" aria-label="Scrollable goals roadmap"><div class="roadmap-canvas" data-road-canvas><svg class="roadmap-decoration-layer" data-road-decoration aria-hidden="true"><defs><radialGradient id="roadmap-corner-light" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="420"><stop offset="0" stop-color="#36d6aa" stop-opacity=".04"/><stop offset="1" stop-color="#36d6aa" stop-opacity="0"/></radialGradient><radialGradient id="roadmap-current-glow" data-road-current-glow-gradient gradientUnits="userSpaceOnUse" r="120"><stop offset="0" stop-color="#36d6aa" stop-opacity=".08"/><stop offset="1" stop-color="#36d6aa" stop-opacity="0"/></radialGradient><clipPath id="roadmap-decoration-clip"><rect data-road-decoration-clip /></clipPath></defs><g clip-path="url(#roadmap-decoration-clip)"><circle cx="0" cy="0" r="420" fill="url(#roadmap-corner-light)"/><g data-road-decoration-content></g></g></svg><svg class="roadmap-svg" data-road-svg aria-hidden="true"><defs><linearGradient id="roadmap-ahead-gradient" data-road-ahead-gradient gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient><mask id="roadmap-ahead-mask" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse"><rect data-road-ahead-mask /></mask></defs><path class="road-path-base" data-road-base d=""/><path class="road-path-kerb" data-road-kerb d="" transform="translate(0 -7)"/><path class="road-path-kerb" data-road-kerb d="" transform="translate(0 7)"/><path class="road-path-center" data-road-center d=""/><path class="road-path-progress" data-road-progress d=""/><g data-road-gap-ticks></g></svg>${points}<div class="roadmap-markers" data-road-markers>${sorted.map((goal, index) => {
    const steps = goalSteps(goal);
    const completeSteps = steps.filter((step) => step.completed).length;
    const current = goal.id === currentId && !goal.completed;
    const status = goal.completed ? 'done' : current ? 'current' : 'upcoming';
    const target = goal.targetDate ? formatDate(goal.targetDate) : 'No target date';
    return `<div class="roadmap-milestone roadmap-milestone--${status} ${index % 2 ? 'is-below' : 'is-above'}" data-road-milestone="${esc(goal.id)}" data-road-index="${index}"><button type="button" class="roadmap-dot" data-road-expand="${esc(goal.id)}" aria-label="${esc(goal.title)}, ${status}, target ${target}" aria-expanded="false"><svg class="roadmap-goal-icon" viewBox="0 0 24 24" aria-hidden="true"><g data-road-icon="${esc(goal.icon ?? 'flag')}">${roadmapIcons[goal.icon ?? 'flag'] ?? roadmapIcons.flag}</g></svg>${steps.length ? `<svg class="roadmap-step-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="roadmap-step-progress" cx="22" cy="22" r="19" style="--step-progress:${completeSteps / steps.length}"/></svg>` : ''}</button><span class="roadmap-milestone-label"><small>${target}</small><strong title="${esc(goal.title)}">${esc(goal.title)}</strong>${current ? '<em>You are here</em>' : ''}</span><div class="roadmap-branch-layer" data-road-branches="${esc(goal.id)}"></div></div>`;
  }).join('')}${Array.from({ length: placeholderCount }, (_, index) => `<div class="roadmap-milestone roadmap-milestone--placeholder" data-road-index="${sorted.length + 1 + index}" aria-hidden="true"><span class="roadmap-placeholder-dot"></span></div>`).join('')}<div class="roadmap-create-node" data-road-create-node><button type="button" class="roadmap-create-dot" data-road-create aria-expanded="${creating}" aria-label="Create milestone">＋</button><span class="roadmap-create-label">Create milestone</span></div><span class="roadmap-finish" data-road-finish aria-hidden="true">✦</span><div class="roadmap-more-popover" data-road-more-popover hidden></div></div></div></div>${tipDismissed ? '' : `<details class="roadmap-tip"><summary class="roadmap-tip-badge"><span class="roadmap-tip-icon" aria-hidden="true">✦</span><span class="roadmap-tip-title"><strong>Place milestones between others</strong><small>Hover for the quick tip</small></span><span class="roadmap-tip-cue" aria-hidden="true">↗</span></summary><div class="roadmap-tip-panel"><p>Set a target date between neighboring milestones to place a new milestone there.</p><button type="button" data-road-tip-dismiss>I’ve checked it out</button></div></details>`}${managingGoal ? renderMilestoneManager(managingGoal, creating, sorted) : ''}</section>`;
}

function renderMilestoneManager(goal: Goal, creating = false, milestones: Goal[] = []): string {
  const steps = goalSteps(goal);
  const completed = steps.filter((step) => step.completed).length;
  const nextGoal = milestones.find((item) => item.id !== goal.id && !item.completed && item.targetDate && (!goal.targetDate || item.targetDate > goal.targetDate));
  const daysLeft = goal.targetDate ? Math.ceil((Date.parse(`${goal.targetDate}T00:00:00`) - new Date(new Date().toDateString()).getTime()) / 86400000) : undefined;
  const total = steps.length;
  const progress = steps.length ? Math.round(completed / steps.length * 100) : 0;
  const elapsed = goal.targetDate ? Math.max(0, Math.min(1, (Date.now() - Date.parse(`${goal.createdOn}T00:00:00Z`)) / Math.max(86400000, Date.parse(`${goal.targetDate}T00:00:00Z`) - Date.parse(`${goal.createdOn}T00:00:00Z`)))) : 0;
  const paceLabel = completed >= total ? 'Completed' : completed > total * elapsed ? 'Ahead of pace' : 'On pace';
  const isCurrentMilestone = milestones.find((item) => !item.completed)?.id === goal.id;
  const currentStep = steps.findIndex((step) => !step.completed);
  const todo = steps.filter((step, index) => !step.completed && index !== currentStep).length;
  const start = Date.parse(`${goal.createdOn}T00:00:00Z`) || Date.now();
  const end = goal.targetDate ? Date.parse(`${goal.targetDate}T00:00:00Z`) : start + 90 * 86400000;
  const span = Math.max(86400000, end - start);
  const x = (time: number): number => 44 + Math.max(0, Math.min(1, (time - start) / span)) * 552;
  const y = (count: number): number => 176 - Math.max(0, Math.min(1, count / Math.max(total, 1))) * 142;
  const datedCompletions = steps.filter((step) => step.doneAt).sort((a, b) => a.doneAt!.localeCompare(b.doneAt!));
  const actualPoints = [{ x: 44, y: 176 }, ...datedCompletions.map((step, index) => ({ x: x(Date.parse(step.doneAt!)), y: y(index + 1) }))];
  const actualPath = actualPoints.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const axis = [0, 1, 2, 3].map((index) => { const py = 34 + index * 47; const value = Math.round(total * (1 - index / 3)); return `<g><line x1="44" y1="${py}" x2="596" y2="${py}" stroke="#ffffff12"/><text x="34" y="${py + 4}" text-anchor="end">${value}</text></g>`; }).join('');
  const stepRows = steps.map((step, index) => `<div class="roadmap-manager-step ${step.completed ? 'is-done' : ''}"><button type="button" class="roadmap-manager-step-state ${step.completed ? 'is-done' : index === currentStep ? 'is-current' : ''}" data-road-manager-toggle-step="${esc(step.id)}" aria-label="${step.completed ? 'Mark not done' : 'Mark done'}: ${esc(step.title)}">${step.completed ? '✓' : index === currentStep ? '<i></i>' : ''}</button><span><strong>${esc(step.title)}</strong><small>${step.completed ? `Finished ${step.doneAt ? formatDate(step.doneAt.slice(0, 10)) : ''}` : index === currentStep ? 'In progress' : 'To do'}</small></span><time>${step.targetDate ? new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(new Date(`${step.targetDate}T00:00:00Z`)) : ''}</time></div>`).join('');
  const activity = steps.filter((step) => step.doneAt).reverse();
  const activityList = activity.length ? activity.map((step) => `<li><i></i><span>Finished “${esc(step.title)}”<small>${formatDate(step.doneAt!.slice(0, 10))}</small></span></li>`).join('') : '<li class="roadmap-manager-no-activity">No milestone activity yet.</li>';
  const focusBars = Array.from({ length: 7 }, (_, index) => { const day = new Date(); day.setDate(day.getDate() - 6 + index); return `<div><i></i><small>${new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(day)}</small></div>`; }).join('');
  const milestoneNumber = milestones.findIndex((item) => item.id === goal.id) + 1;
  return `<div class="roadmap-manager-backdrop" data-road-manager-backdrop><section class="roadmap-manager roadmap-manager--page" role="dialog" aria-modal="true" aria-label="${creating ? 'Create milestone' : `Milestone ${milestoneNumber} of ${milestones.length}: ${esc(goal.title)}`}" data-road-manager data-goal-id="${esc(goal.id)}" style="--milestone-accent:var(--color-mint)">
    <nav class="roadmap-manager-breadcrumb"><button type="button" data-road-manager-close aria-label="Back to roadmap">←</button><span>LONG-TERM GOALS</span><span aria-hidden="true">/</span><span>ROADMAP</span><span aria-hidden="true">/</span><strong>MILESTONE ${milestoneNumber} OF ${milestones.length}</strong></nav>
    <header class="roadmap-manager-page-header"><div><div class="roadmap-manager-chips"><span class="roadmap-manager-status">${goal.completed ? '✓ Complete' : isCurrentMilestone ? '● You are here' : 'Upcoming'}</span><span class="roadmap-manager-due">${goal.targetDate ? `Due ${formatDate(goal.targetDate)}` : 'No due date'}</span><span class="roadmap-manager-pace-badge">${paceLabel}</span></div><h2>${creating ? 'Create milestone' : esc(goal.title)}</h2><p>${esc(goal.description ?? '')}</p></div>${creating ? '' : `<div class="roadmap-manager-header-actions"><button type="button" class="roadmap-manager-edit" data-road-manager-edit>Edit milestone</button><button type="button" class="roadmap-manager-done" data-road-manager-complete>${goal.completed ? 'Mark as active' : 'Mark as done'}</button></div>`}</header>
    <div class="roadmap-manager-top-row"><article class="roadmap-manager-card roadmap-manager-completion"><span class="roadmap-manager-label">STEPS COMPLETE</span><div class="roadmap-manager-ring-row"><div class="roadmap-manager-ring" style="--progress:${progress}%"><span><strong>${completed}<small>/${total}</small></strong><em>${progress}% done</em></span></div><div class="roadmap-manager-legend"><span><i class="is-done"></i>${completed} done</span><span><i class="is-current"></i>${currentStep >= 0 ? 1 : 0} in progress</span><span><i class="is-todo"></i>${todo} to do</span></div></div></article><article class="roadmap-manager-card roadmap-manager-pace-chart"><div class="roadmap-manager-card-heading"><span class="roadmap-manager-label">PACE · STEPS OVER TIME</span><div><small><i></i>Your steps</small><small><i></i>Needed pace</small></div></div><svg viewBox="0 0 640 220" role="img" aria-label="${completed} of ${total} steps completed over time, compared with the pace needed to finish by ${goal.targetDate ? formatDate(goal.targetDate) : 'the target date'}"><g fill="#ffffff99" font-family="var(--font-mono)" font-size="11">${axis}</g><path d="M44 176 L596 34" fill="none" stroke="#ffffff70" stroke-width="2" stroke-dasharray="5 6"/><path d="${actualPath}" fill="none" stroke="var(--color-mint)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${datedCompletions.map((step, index) => `<circle cx="${x(Date.parse(step.doneAt!))}" cy="${y(index + 1)}" r="5" fill="#1b1c20" stroke="var(--color-mint)" stroke-width="2"/>`).join('')}<g fill="#ffffff99" font-family="var(--font-mono)" font-size="11"><text x="44" y="206">${formatDate(goal.createdOn)}</text><text x="320" y="206" text-anchor="middle">Today</text><text x="596" y="206" text-anchor="end">${goal.targetDate ? formatDate(goal.targetDate) : 'No due date'}</text></g></svg></article><article class="roadmap-manager-card roadmap-manager-stat--time"><span class="roadmap-manager-label">TIME LEFT</span><strong>${daysLeft === undefined ? '—' : daysLeft < 0 ? Math.abs(daysLeft) : daysLeft}</strong><p>${daysLeft === undefined ? 'Set a due date' : daysLeft < 0 ? `days overdue · ${formatDate(goal.targetDate!)}` : `days to ${formatDate(goal.targetDate!)}`}</p><small>${daysLeft !== undefined && total - completed > 0 ? `${total - completed} steps left. You need about 1 step every ${Math.max(1, Math.round(Math.max(0, daysLeft) / (total - completed)))} days.` : 'Keep moving forward, one step at a time.'}</small></article></div>
    <div class="roadmap-manager-second-row"><article class="roadmap-manager-card roadmap-manager-steps-card"><div class="roadmap-manager-steps-heading"><span class="roadmap-manager-label">STEPS</span><button type="button" data-road-manager-add-visible-step>Add step</button></div><div class="roadmap-manager-step-list">${stepRows}${total === 0 ? '<p class="roadmap-manager-empty">Add your first step to get started.</p>' : ''}</div><form class="roadmap-manager-form" data-road-manager-form ${creating ? '' : 'hidden'}><div class="roadmap-manager-form-top-row"><label>Milestone name<input name="title" maxlength="100" required value="${esc(goal.title)}"></label><div class="roadmap-manager-date-field"><span>Target date</span><div class="roadmap-manager-target-date">${renderMilestoneDatePicker(goal)}<span data-road-target-date-display>${goal.targetDate ? formatDate(goal.targetDate) : 'No target date'}</span></div></div></div><label class="roadmap-manager-description">Description<textarea name="description" maxlength="300">${esc(goal.description ?? '')}</textarea></label><span class="roadmap-manager-subtargets-label">Steps</span><div class="roadmap-manager-step-list">${steps.map((step) => `<div class="roadmap-manager-step-edit"><div class="roadmap-step-title-container"><input name="step:${esc(step.id)}" maxlength="100" value="${esc(step.title)}" aria-label="Step name">${renderStepDatePicker(goal.id, step)}</div><button type="button" data-road-manager-remove-step="${esc(step.id)}" aria-label="Remove ${esc(step.title)}">×</button></div>`).join('')}</div><button type="button" class="roadmap-manager-add-step" data-road-manager-add-step>＋ Add step</button><div class="roadmap-manager-actions"><button type="button" class="roadmap-manager-delete" data-road-manager-delete>Delete milestone</button><button type="button" data-road-manager-cancel>Cancel</button><button type="submit">Save changes</button></div></form></article><aside class="roadmap-manager-side-column"><article class="roadmap-manager-card roadmap-manager-focus"><div class="roadmap-manager-side-heading"><span class="roadmap-manager-label">FOCUS TIME · LAST 7 DAYS</span><strong>0m</strong></div><div class="roadmap-manager-focus-chart"><div class="roadmap-manager-focus-bars">${focusBars}</div></div></article><article class="roadmap-manager-card roadmap-manager-activity"><span class="roadmap-manager-label">ACTIVITY</span><ul>${activityList}</ul></article></aside></div>
    ${nextGoal ? `<article class="roadmap-manager-card roadmap-manager-next"><div><span class="roadmap-manager-label">NEXT ON THE ROAD · ${nextGoal.targetDate ? Math.max(0, Math.round((Date.parse(`${nextGoal.targetDate}T00:00:00Z`) - Date.now()) / 86400000)) : '—'} DAYS LATER</span><strong>${esc(nextGoal.title)}</strong><small>${nextGoal.targetDate ? formatDate(nextGoal.targetDate) : 'No due date'} · ${goalSteps(nextGoal).filter((step) => step.completed).length} of ${goalSteps(nextGoal).length} steps</small></div><svg viewBox="0 0 420 70" aria-hidden="true"><path d="M14 46 C 80 46, 110 18, 170 22 S 300 56, 400 30" fill="none" stroke="#ffffff20" stroke-width="10" stroke-linecap="round"/><path d="M14 46 C 80 46, 110 18, 170 22 S 300 56, 400 30" fill="none" stroke="#ffffff66" stroke-width="1.5" stroke-dasharray="4 6"/><circle cx="14" cy="46" r="9" fill="#141517" stroke="var(--color-mint)" stroke-width="3"/><circle cx="400" cy="30" r="8" fill="#141517" stroke="#ffffff66" stroke-width="2"/></svg><button type="button" data-road-manager-next="${esc(nextGoal.id)}">Open milestone</button></article>` : ''}
  </section></div>`;
}

export function mountLongTermRoadmap(root: ParentNode, goals: Goal[], state: RoadmapState, preserveScroll = 0, preservePosition = false): void {
  const scroller = root.querySelector<HTMLElement>('[data-road-scroll]');
  const canvas = root.querySelector<HTMLElement>('[data-road-canvas]');
  const decorations = root.querySelector<SVGSVGElement>('[data-road-decoration]');
  const svg = root.querySelector<SVGSVGElement>('[data-road-svg]');
  const waypoints = Array.from(root.querySelectorAll<HTMLElement>('[data-road-point]'));
  if (!scroller || !canvas || !decorations || !svg || !waypoints.length) return;
  const sorted = [...goals].sort((a, b) => (a.targetDate ?? '9999-12-31').localeCompare(b.targetDate ?? '9999-12-31'));
  const currentId = sorted.find((goal) => !goal.completed)?.id ?? sorted[0]?.id;
  const viewportWidth = Math.max(scroller.clientWidth, Math.min(window.innerWidth * 0.9, 3200), 320);
  const sidePadding = Math.max(112, Math.min(160, viewportWidth * 0.07));
  const slotCount = Math.max(1, waypoints.length - 1);
  const slotGap = Math.max(158, (viewportWidth - sidePadding * 2) / slotCount);
  let x = sidePadding;
  const height = Math.max(360, scroller.clientHeight);
  const totalRoutePoints = Math.max(waypoints.length, 2);
  const waveCycles = Math.max(0.5, Math.round(((totalRoutePoints - 1) * 1.05) / (Math.PI) ) / 2);
  const positions = waypoints.map((_, index) => {
    if (index > 0) {
      x += slotGap;
    }
    const amplitude = Math.min(Math.max(34, (height - 320) / 2.2), 45 + viewportWidth * 0.04);
    const progress = index / Math.max(totalRoutePoints - 1, 1);
    const wavePhase = progress * waveCycles * Math.PI * 2;
    const center = height - 160 - progress * Math.max(0, height - 320);
    const availableAmplitude = Math.max(0, Math.min(center - 150, height - 150 - center));
    const visibleAmplitude = Math.min(amplitude, availableAmplitude);
    const y = center + Math.sin(wavePhase + Math.PI / 2) * visibleAmplitude;
    return { x, y };
  });
  const width = Math.max(viewportWidth, (positions.at(-1)?.x ?? 0) + Math.max(260, sidePadding + 110));
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  decorations.setAttribute('viewBox', `0 0 ${width} ${height}`);
  decorations.setAttribute('width', String(width));
  decorations.setAttribute('height', String(height));
  const clipRect = decorations.querySelector<SVGRectElement>('[data-road-decoration-clip]');
  clipRect?.setAttribute('width', String(width));
  clipRect?.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  const bounds = positions.map(({ x: px, y: py }) => ({ x: px, y: py }));
  const path = catmullRomPath(bounds);
  const base = svg.querySelector<SVGPathElement>('[data-road-base]');
  const centerLine = svg.querySelector<SVGPathElement>('[data-road-center]');
  const kerbs = svg.querySelectorAll<SVGPathElement>('[data-road-kerb]');
  const progressPath = svg.querySelector<SVGPathElement>('[data-road-progress]');
  const aheadGradient = svg.querySelector<SVGLinearGradientElement>('[data-road-ahead-gradient]');
  const aheadMask = svg.querySelector<SVGRectElement>('[data-road-ahead-mask]');
  base?.setAttribute('d', path);
  base?.setAttribute('pathLength', '1000');
  kerbs.forEach((kerb) => kerb.setAttribute('d', path));
  centerLine?.setAttribute('d', path);
  progressPath?.setAttribute('d', path);
  aheadMask?.setAttribute('x', '0');
  aheadMask?.setAttribute('y', '0');
  aheadMask?.setAttribute('width', String(width));
  aheadMask?.setAttribute('height', String(height));
  aheadMask?.setAttribute('fill', 'url(#roadmap-ahead-gradient)');
  const upcomingIndex = sorted.findIndex((goal) => !goal.completed);
  const currentGlowGradient = decorations.querySelector<SVGRadialGradientElement>('[data-road-current-glow-gradient]');
  const currentPosition = positions[upcomingIndex >= 0 ? upcomingIndex : 0];
  if (currentPosition) {
    currentGlowGradient?.setAttribute('cx', String(currentPosition.x));
    currentGlowGradient?.setAttribute('cy', String(currentPosition.y));
  }
  const lastGoalPosition = positions[sorted.length - 1];
  if (upcomingIndex >= 0 && upcomingIndex < sorted.length - 1 && positions[upcomingIndex] && lastGoalPosition) {
    aheadGradient?.setAttribute('x1', String(positions[upcomingIndex].x));
    aheadGradient?.setAttribute('y1', '0');
    aheadGradient?.setAttribute('x2', String(lastGoalPosition.x));
    aheadGradient?.setAttribute('y2', '0');
    base?.setAttribute('mask', 'url(#roadmap-ahead-mask)');
    centerLine?.setAttribute('mask', 'url(#roadmap-ahead-mask)');
  } else {
    base?.removeAttribute('mask');
    centerLine?.removeAttribute('mask');
  }
  const pathNode = svg.querySelector<SVGPathElement>('[data-road-base]');
  if (pathNode) {
    const totalLength = pathNode.getTotalLength();
    let completedPrefix = 0;
    while (completedPrefix < sorted.length && sorted[completedPrefix].completed) completedPrefix += 1;
    let splitLength = 0;
    if (completedPrefix > 0 && completedPrefix < positions.length) {
      const target = positions[completedPrefix - 1];
      let low = 0;
      let high = totalLength;
      for (let iteration = 0; iteration < 18; iteration += 1) {
        const middle = (low + high) / 2;
        const point = pathNode.getPointAtLength(middle);
        if (point.x < target.x) low = middle;
        else high = middle;
      }
      splitLength = (low + high) / 2;
    } else if (completedPrefix === sorted.length && sorted.length) {
      const target = positions[sorted.length - 1];
      let low = 0;
      let high = totalLength;
      for (let iteration = 0; iteration < 18; iteration += 1) {
        const middle = (low + high) / 2;
        if (pathNode.getPointAtLength(middle).x < target.x) low = middle;
        else high = middle;
      }
      splitLength = (low + high) / 2;
    }
    progressPath?.setAttribute('pathLength', '1000');
    progressPath?.setAttribute('stroke-dasharray', `${totalLength ? Math.max(0, Math.min(1000, splitLength / totalLength * 1000)) : 0} 1000`);
  }
  const decorationContent = decorations.querySelector<SVGGElement>('[data-road-decoration-content]');
  const mileposts = svg.querySelector<SVGGElement>('[data-road-gap-ticks]');
  const nextDecorationKey = JSON.stringify([width, height, positions, sorted.map((goal) => [goal.id, goal.targetDate, goal.completed])]);
  if (nextDecorationKey !== decorationCacheKey && pathNode) {
    decorationCacheKey = nextDecorationKey;
    const markup = roadmapDecorationMarkup(sorted, positions, width, height, pathNode);
    decorationCacheMarkup = markup.decorations;
    milepostCacheMarkup = markup.mileposts;
  }
  if (decorationContent) decorationContent.innerHTML = decorationCacheMarkup;
  if (mileposts) mileposts.innerHTML = milepostCacheMarkup;
  positions.forEach((position, index) => {
    waypoints[index].style.left = `${position.x}px`;
    waypoints[index].style.top = `${position.y}px`;
    const milestone = root.querySelector<HTMLElement>(`.roadmap-milestone[data-road-index="${index}"]`);
    if (milestone && sorted[index]) {
      milestone.style.left = `${position.x}px`;
      milestone.style.top = `${position.y}px`;
      milestone.classList.toggle('is-expanded', state.expandedId === sorted[index].id);
      milestone.querySelector<HTMLButtonElement>('[data-road-expand]')?.setAttribute('aria-expanded', String(state.expandedId === sorted[index].id));
    }
  });
  const createPosition = positions[sorted.length];
  const finishPosition = positions.at(-1);
  const currentIndex = sorted.findIndex((goal) => goal.id === currentId);
  if (preservePosition) {
    scroller.scrollLeft = preserveScroll;
    scroller.dataset.roadCentered = 'true';
  }
  if (scroller.dataset.roadCentered !== 'true' && currentIndex >= 0 && positions[currentIndex]) {
    scroller.scrollLeft = Math.max(0, positions[currentIndex].x - scroller.clientWidth * 0.48);
    scroller.dataset.roadCentered = 'true';
  }
  const finish = root.querySelector<HTMLElement>('[data-road-finish]');
  if (createPosition) {
    const create = root.querySelector<HTMLElement>('[data-road-create-node]');
    if (create) { create.style.left = `${createPosition.x}px`; create.style.top = `${createPosition.y}px`; }
  }
  if (finishPosition && finish) { finish.style.left = `${finishPosition.x + 34}px`; finish.style.top = `${finishPosition.y - 25}px`; }
  drawBranches(root, sorted, state);
}

export function refreshLongTermBranches(root: ParentNode, goals: Goal[], state: RoadmapState): void {
  const sorted = [...goals].sort((a, b) => (a.targetDate ?? '9999-12-31').localeCompare(b.targetDate ?? '9999-12-31'));
  root.querySelectorAll<HTMLElement>('.roadmap-milestone').forEach((milestone) => {
    const expanded = milestone.dataset.roadMilestone === state.expandedId;
    milestone.classList.toggle('is-expanded', expanded);
    milestone.querySelector<HTMLButtonElement>('[data-road-expand]')?.setAttribute('aria-expanded', String(expanded));
  });
  drawBranches(root, sorted, state);
}

function roadmapDecorationMarkup(goals: Goal[], positions: RoadmapPoint[], width: number, height: number, road: SVGPathElement): { decorations: string; mileposts: string } {
  const anchors = goals.flatMap((goal, index) => {
    const date = goal.targetDate ? Date.parse(`${goal.targetDate}T00:00:00Z`) : NaN;
    return Number.isFinite(date) && positions[index] ? [{ date, x: positions[index].x }] : [];
  }).sort((a, b) => a.date - b.date);
  const firstX = positions[0]?.x ?? 0;
  const lastX = positions.at(-1)?.x ?? firstX;
  const yearStart = Date.UTC(2026, 0, 1);
  const yearEnd = Date.UTC(2028, 0, 1);
  const xAtDate = (date: number): number => {
    if (anchors.length > 1) {
      let right = anchors.findIndex((anchor) => anchor.date >= date);
      if (right < 0) right = anchors.length;
      const leftIndex = Math.max(0, Math.min(anchors.length - 2, right - 1));
      const left = anchors[leftIndex];
      const next = anchors[leftIndex + 1];
      const span = next.date - left.date;
      return span ? left.x + ((date - left.date) / span) * (next.x - left.x) : left.x;
    }
    if (anchors.length === 1) return anchors[0].x + ((date - anchors[0].date) / (yearEnd - yearStart)) * (lastX - firstX);
    return firstX + ((date - yearStart) / (yearEnd - yearStart)) * (lastX - firstX);
  };
  const totalLength = road.getTotalLength();
  const lengthAtX = (x: number): number => {
    let low = 0;
    let high = totalLength;
    for (let index = 0; index < 22; index += 1) {
      const middle = (low + high) / 2;
      if (road.getPointAtLength(middle).x < x) low = middle;
      else high = middle;
    }
    return (low + high) / 2;
  };
  const currentIndex = goals.findIndex((goal) => !goal.completed);
  const current = positions[currentIndex];
  const currentGlow = current ? `<circle class="roadmap-current-glow" cx="${current.x}" cy="${current.y}" r="120" fill="url(#roadmap-current-glow)"/>` : '';
  const mileposts: string[] = [];
  goals.slice(0, -1).forEach((_, index) => {
    const start = positions[index];
    const end = positions[index + 1];
    if (!start || !end) return;
    const startLength = lengthAtX(start.x);
    const endLength = lengthAtX(end.x);
    if (endLength - startLength < 110) return;
    const midpointLength = (startLength + endLength) / 2;
    const midpoint = road.getPointAtLength(midpointLength);
    const tangentStart = road.getPointAtLength(Math.max(startLength, midpointLength - 4));
    const tangentEnd = road.getPointAtLength(Math.min(endLength, midpointLength + 4));
    const tangentX = tangentEnd.x - tangentStart.x;
    const tangentY = tangentEnd.y - tangentStart.y;
    const tangentLength = Math.hypot(tangentX, tangentY) || 1;
    const normalX = -tangentY / tangentLength * 4;
    const normalY = tangentX / tangentLength * 4;
    mileposts.push(`<line class="roadmap-mile-post" x1="${midpoint.x - normalX}" y1="${midpoint.y - normalY}" x2="${midpoint.x + normalX}" y2="${midpoint.y + normalY}"/>`);
  });
  const contours = [-4, -3, -2, -1, 1, 2, 3, 4].map((distance) => {
    const magnitude = Math.abs(distance);
    const direction = distance < 0 ? 'n' : '';
    return `<path class="roadmap-contour roadmap-contour--${direction}${magnitude}" d="${catmullRomPath(positions)}" transform="translate(0 ${distance * 90})"/>`;
  }).join('');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const months: string[] = [];
  for (let date = yearStart; date < yearEnd; date = new Date(Date.UTC(new Date(date).getUTCFullYear(), new Date(date).getUTCMonth() + 1, 1)).getTime()) {
    const month = new Date(date).getUTCMonth();
    const x = xAtDate(date);
    const size = month === 0 ? 12 : 6;
    months.push(`<line class="roadmap-month-tick" x1="${x}" y1="${height - 24}" x2="${x}" y2="${height - 24 - size}"/><text class="roadmap-month-label" x="${x}" y="${height - 6}" text-anchor="middle">${monthNames[month]}</text>`);
  }
  return { decorations: `${currentGlow}${contours}<line class="roadmap-month-baseline" x1="0" y1="${height - 24}" x2="${width}" y2="${height - 24}"/>${months.join('')}`, mileposts: mileposts.join('') };
}

function drawBranches(root: ParentNode, goals: Goal[], state: RoadmapState): void {
  const overlay = root.querySelector<HTMLElement>('[data-road-markers]');
  if (!overlay) return;
  root.querySelectorAll<HTMLElement>('[data-road-branches]').forEach((layer) => {
    layer.innerHTML = '';
    const goal = goals.find((item) => item.id === layer.dataset.roadBranches);
    if (!goal || goal.id !== state.expandedId) return;
    const steps = goalSteps(goal);
    const visible = steps.slice(0, 6);
    const milestone = layer.closest<HTMLElement>('.roadmap-milestone');
    if (!milestone) return;
    const y = Number.parseFloat(milestone.style.top || '0');
    const preferredSide = milestone.classList.contains('is-below') ? -1 : 1;
    const roomUp = Math.max(0, y - 42);
    const roomDown = Math.max(0, overlay.clientHeight - y - 42);
    const preferredRoom = preferredSide < 0 ? roomUp : roomDown;
    const side = preferredRoom >= 76 ? preferredSide : roomUp >= roomDown ? -1 : 1;
    layer.classList.toggle('branches-up', side < 0);
    const startX = Number.parseFloat(milestone.style.left || '0');
    const availableDepth = Math.max(54, Math.min(132, (side < 0 ? roomUp : roomDown) - 10));
    const hoverZone = document.createElement('span');
    hoverZone.className = 'roadmap-hover-zone';
    hoverZone.setAttribute('aria-hidden', 'true');
    hoverZone.style.left = '-76px';
    hoverZone.style.top = `${-availableDepth - 14}px`;
    hoverZone.style.height = `${availableDepth * 2 + 28}px`;
    layer.append(hoverZone);
    if (!steps.length) {
      const emptyNode = document.createElement('button');
      emptyNode.type = 'button';
      emptyNode.className = 'roadmap-empty-step';
      emptyNode.dataset.roadEmptyGoal = goal.id;
      emptyNode.setAttribute('aria-label', `View ${goal.title} details`);
      emptyNode.textContent = 'View goal';
      emptyNode.style.left = '0px';
      emptyNode.style.top = `${side * Math.min(82, availableDepth)}px`;
      layer.append(emptyNode);
      return;
    }
    visible.forEach((step, index) => {
      const branchX = startX + (index - (visible.length - 1) / 2) * 26;
      const branchY = y + side * Math.min(102, availableDepth - 22 + Math.abs(index - (visible.length - 1) / 2) * 4);
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = `roadmap-substep-dot ${step.completed ? 'is-done' : ''}`;
      dot.dataset.roadStep = step.id;
      dot.dataset.roadGoal = goal.id;
      dot.dataset.stepTitle = step.title;
      dot.setAttribute('aria-pressed', String(step.completed));
      dot.setAttribute('aria-label', `${step.title}, ${step.completed ? 'done' : 'not done'}`);
      dot.textContent = step.completed ? '✓' : '';
      dot.style.left = `${branchX - startX}px`;
      dot.style.top = `${branchY - y}px`;
      dot.style.animationDelay = `${index * 36}ms`;
      layer.append(dot);
      const branch = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      branch.setAttribute('class', 'roadmap-branch-svg');
      branch.setAttribute('aria-hidden', 'true');
      const dx = branchX - startX;
      const dy = branchY - y;
      branch.style.left = `${Math.min(0, dx)}px`;
      branch.style.top = `${Math.min(0, dy)}px`;
      branch.style.width = `${Math.abs(branchX - startX) + 1}px`;
      branch.style.height = `${Math.abs(branchY - y) + 1}px`;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const sx = dx >= 0 ? 0 : Math.abs(dx);
      const ex = dx >= 0 ? Math.abs(dx) : 0;
      const sy = dy >= 0 ? 0 : Math.abs(dy);
      const ey = dy >= 0 ? Math.abs(dy) : 0;
      path.setAttribute('d', `M ${sx} ${sy} Q ${(sx + ex) / 2 + (branchX - startX) * 0.15} ${(sy + ey) / 2} ${ex} ${ey}`);
      branch.append(path);
      layer.prepend(branch);
      requestAnimationFrame(() => { path.style.strokeDashoffset = '0'; });
    });
    if (steps.length > 6) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'roadmap-more-dot';
      more.dataset.roadMore = goal.id;
      more.textContent = `+${steps.length - 6} more`;
      more.style.left = '0px';
      more.style.top = `${side * availableDepth}px`;
      more.style.animationDelay = `${visible.length * 36}ms`;
      layer.append(more);
    }
  });
}

export function catmullRomPath(points: Array<{ x: number; y: number }>): string {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
}

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
