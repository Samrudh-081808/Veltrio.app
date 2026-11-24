import type { Goal, GoalSubStep } from '../../features/habits/habit-storage';

export const USE_SAMPLE_GOALS = true;

const dateNow = '2026-11-24';
const makeSteps = (goalId: string, total: number, done = 0): GoalSubStep[] => Array.from({ length: total }, (_, index) => ({
  id: `${goalId}-step-${index + 1}`,
  title: `Step ${index + 1}`,
  completed: index < done,
}));

export const SAMPLE_LONG_TERM_GOALS: Goal[] = [
  { id: 'sample-lt-c-basics', title: 'Finish C programming basics', type: 'long-term', targetDate: '2026-09-15', completed: true, createdOn: dateNow, progress: 4, progressTarget: 4, subSteps: makeSteps('c-basics', 4, 4) },
  { id: 'sample-lt-first-5k', title: 'Run a first 5K', type: 'long-term', targetDate: '2026-10-05', completed: true, createdOn: dateNow },
  { id: 'sample-lt-study-routine', title: 'Set up a daily study routine', type: 'long-term', targetDate: '2026-11-10', completed: true, createdOn: dateNow, progress: 3, progressTarget: 3, subSteps: makeSteps('study-routine', 3, 3) },
  { id: 'sample-lt-exams', title: 'Pass first-semester exams', type: 'long-term', targetDate: '2026-12-12', completed: false, createdOn: dateNow, progress: 2, progressTarget: 5, subSteps: makeSteps('exams', 5, 2) },
  { id: 'sample-lt-stretch', title: 'Start a morning stretch habit', type: 'long-term', targetDate: '2026-12-15', completed: false, createdOn: dateNow },
  { id: 'sample-lt-portfolio', title: 'Build a personal portfolio website', type: 'long-term', targetDate: '2027-01-30', completed: false, createdOn: dateNow, progress: 0, progressTarget: 8, subSteps: makeSteps('portfolio', 8) },
  { id: 'sample-lt-books', title: 'Read 12 books this year', type: 'long-term', targetDate: '2027-03-14', completed: false, createdOn: dateNow, progress: 0, progressTarget: 3, subSteps: makeSteps('books', 3) },
  { id: 'sample-lt-laptop', title: 'Save for a new laptop', type: 'long-term', targetDate: '2027-04-02', completed: false, createdOn: dateNow, progress: 0, progressTarget: 4, subSteps: makeSteps('laptop', 4) },
  { id: 'sample-lt-language', title: 'Learn enough of a second language to hold a ten minute conversation with a native speaker', type: 'long-term', targetDate: '2027-06-20', completed: false, createdOn: dateNow, progress: 0, progressTarget: 6, subSteps: makeSteps('language', 6) },
  { id: 'sample-lt-internship', title: 'Complete a summer internship application round', type: 'long-term', targetDate: '2027-10-15', completed: false, createdOn: dateNow, progress: 0, progressTarget: 5, subSteps: makeSteps('internship', 5) },
  { id: 'sample-lt-10k', title: 'Run a 10K', type: 'long-term', targetDate: '2027-12-31', completed: false, createdOn: dateNow },
];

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

export function renderLongTermRoadmap(goals: Goal[], editingId: string | null, managingId: string | null = null): string {
  const sorted = [...goals].sort((a, b) => (a.targetDate ?? '9999-12-31').localeCompare(b.targetDate ?? '9999-12-31'));
  const managingGoal = sorted.find((goal) => goal.id === managingId);
  const currentId = sorted.find((goal) => !goal.completed)?.id ?? sorted[0]?.id;
  const points = [...sorted.map((_, index) => `<i class="roadmap-waypoint" data-road-point="${index}" aria-hidden="true"></i>`), `<i class="roadmap-waypoint" data-road-point="${sorted.length}" aria-hidden="true"></i>`].join('');
  return `<section class="panel roadmap-panel" aria-label="Long-term goals roadmap"><div class="roadmap-toolbar"><div><span class="eyebrow">YOUR ROADMAP</span><p>One step at a time. Keep moving forward.</p></div><span class="roadmap-count">${sorted.length} milestones</span></div>${editingId ? `<div class="roadmap-editing-note">Finish editing your goal above before opening the roadmap.</div>` : ''}<div class="roadmap-scroll" data-road-scroll tabindex="0" aria-label="Scrollable goals roadmap"><div class="roadmap-canvas" data-road-canvas><svg class="roadmap-svg" data-road-svg aria-hidden="true"><path class="road-path-base" data-road-base d=""/><path class="road-path-center" data-road-center d=""/><path class="road-path-progress" data-road-progress d=""/></svg>${points}<div class="roadmap-markers" data-road-markers>${sorted.map((goal, index) => {
    const steps = goalSteps(goal);
    const completeSteps = steps.filter((step) => step.completed).length;
    const current = goal.id === currentId && !goal.completed;
    const status = goal.completed ? 'done' : current ? 'current' : 'upcoming';
    const target = goal.targetDate ? formatDate(goal.targetDate) : 'No target date';
    return `<div class="roadmap-milestone roadmap-milestone--${status} ${index % 2 ? 'is-below' : 'is-above'}" data-road-milestone="${esc(goal.id)}" data-road-index="${index}"><button type="button" class="roadmap-dot" data-road-expand="${esc(goal.id)}" aria-label="${esc(goal.title)}, ${status}, target ${target}" aria-expanded="false">${goal.completed ? '<span aria-hidden="true">✓</span>' : ''}${steps.length ? `<svg class="roadmap-step-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="roadmap-step-progress" cx="22" cy="22" r="19" style="--step-progress:${completeSteps / steps.length}"/></svg>` : ''}</button><span class="roadmap-milestone-label"><small>${target}</small><strong title="${esc(goal.title)}">${esc(goal.title)}</strong>${current ? '<em>You are here</em>' : ''}</span><div class="roadmap-branch-layer" data-road-branches="${esc(goal.id)}"></div></div>`;
  }).join('')}<div class="roadmap-create-node" data-road-create-node><button type="button" class="roadmap-create-dot" data-road-create aria-expanded="false" aria-label="Create milestone">＋</button><span class="roadmap-create-label">Create milestone</span></div><span class="roadmap-finish" data-road-finish aria-hidden="true">✦</span><div class="roadmap-more-popover" data-road-more-popover hidden></div><form class="roadmap-create-form" data-road-create-form hidden><strong>New milestone</strong><input name="title" maxlength="72" placeholder="Milestone name" required aria-label="Milestone name"><input name="targetDate" type="date" aria-label="Target date"><div><button type="button" data-road-create-cancel>Cancel</button><button type="submit">Create</button></div></form></div></div></div>${managingGoal ? renderMilestoneManager(managingGoal) : ''}</section>`;
}

function renderMilestoneManager(goal: Goal): string {
  const steps = goalSteps(goal);
  const completed = steps.filter((step) => step.completed).length;
  return `<div class="roadmap-manager-backdrop" data-road-manager-backdrop><section class="roadmap-manager" role="dialog" aria-modal="true" aria-label="Manage milestone: ${esc(goal.title)}" data-road-manager data-goal-id="${esc(goal.id)}" style="--milestone-accent:var(--color-mint)"><button type="button" class="roadmap-manager-close" data-road-manager-close aria-label="Close milestone manager">×</button><div class="roadmap-manager-intro"><span class="roadmap-manager-orbit" aria-hidden="true"><i></i></span><span class="eyebrow">MILESTONE</span><h2>${esc(goal.title)}</h2><span class="roadmap-manager-progress">${completed} of ${steps.length} steps done</span><span class="roadmap-manager-progress roadmap-manager-created-badge">Created · ${formatDate(goal.createdOn)}</span></div><article class="roadmap-manager-card"><button type="button" class="roadmap-manager-edit" data-road-manager-edit aria-label="Edit milestone">Edit</button><div class="roadmap-manager-card-top"><span class="roadmap-manager-icon" aria-hidden="true">${goal.completed ? '✓' : '◎'}</span><span class="eyebrow">${goal.completed ? 'COMPLETED' : 'IN PROGRESS'}</span></div><div class="roadmap-manager-readonly"><h3>${esc(goal.title)}</h3><p>${goal.targetDate ? `Target · ${formatDate(goal.targetDate)}` : 'Target date not set'}</p><div class="roadmap-manager-track"><i style="width:${steps.length ? Math.round(completed / steps.length * 100) : 0}%"></i></div><div class="roadmap-manager-step-list">${steps.map((step) => `<div class="roadmap-manager-step ${step.completed ? 'is-done' : ''}"><button type="button" data-road-manager-toggle-step="${esc(step.id)}" aria-label="${step.completed ? 'Mark not done' : 'Mark done'}: ${esc(step.title)}">${step.completed ? '✓' : ''}</button><span>${esc(step.title)}</span></div>`).join('')}${steps.length === 0 ? '<p class="roadmap-manager-empty">Add steps to turn this goal into a plan.</p>' : ''}</div></div><form class="roadmap-manager-form" data-road-manager-form hidden><div class="roadmap-manager-form-top-row"><label>Milestone name<input name="title" maxlength="100" required value="${esc(goal.title)}"></label><div class="roadmap-manager-date-field"><span>Target date</span><div class="roadmap-manager-target-date">${renderMilestoneDatePicker(goal)}<span data-road-target-date-display>${goal.targetDate ? formatDate(goal.targetDate) : 'No target date'}</span></div></div></div><span class="roadmap-manager-subtargets-label">Subtargets</span><div class="roadmap-manager-step-list">${steps.map((step) => `<div class="roadmap-manager-step-edit"><div class="roadmap-step-title-container"><input name="step:${esc(step.id)}" maxlength="100" value="${esc(step.title)}" aria-label="Step name">${renderStepDatePicker(goal.id, step)}</div><button type="button" data-road-manager-remove-step="${esc(step.id)}" aria-label="Remove ${esc(step.title)}">×</button></div>`).join('')}</div><button type="button" class="roadmap-manager-add-step" data-road-manager-add-step>＋ Add step</button><div class="roadmap-manager-actions"><button type="button" data-road-manager-cancel>Cancel</button><button type="submit">Save changes</button></div></form></article></section></div>`;
}

export function mountLongTermRoadmap(root: ParentNode, goals: Goal[], state: RoadmapState, preserveScroll = 0, preservePosition = false): void {
  const scroller = root.querySelector<HTMLElement>('[data-road-scroll]');
  const canvas = root.querySelector<HTMLElement>('[data-road-canvas]');
  const svg = root.querySelector<SVGSVGElement>('[data-road-svg]');
  const waypoints = Array.from(root.querySelectorAll<HTMLElement>('[data-road-point]'));
  if (!scroller || !canvas || !svg || !waypoints.length) return;
  const sorted = [...goals].sort((a, b) => (a.targetDate ?? '9999-12-31').localeCompare(b.targetDate ?? '9999-12-31'));
  const currentId = sorted.find((goal) => !goal.completed)?.id ?? sorted[0]?.id;
  const viewportWidth = Math.max(scroller.clientWidth, Math.min(window.innerWidth * 0.9, 3200), 320);
  const sidePadding = Math.max(112, Math.min(160, viewportWidth * 0.07));
  const slotCount = Math.max(1, sorted.length);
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
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  const bounds = positions.map(({ x: px, y: py }) => ({ x: px, y: py }));
  const path = catmullRomPath(bounds);
  const base = svg.querySelector<SVGPathElement>('[data-road-base]');
  const centerLine = svg.querySelector<SVGPathElement>('[data-road-center]');
  const progressPath = svg.querySelector<SVGPathElement>('[data-road-progress]');
  base?.setAttribute('d', path);
  base?.setAttribute('pathLength', '1000');
  centerLine?.setAttribute('d', path);
  progressPath?.setAttribute('d', path);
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
  positions.forEach((position, index) => {
    waypoints[index].style.left = `${position.x}px`;
    waypoints[index].style.top = `${position.y}px`;
    const milestone = root.querySelector<HTMLElement>(`[data-road-index="${index}"]`);
    if (milestone && sorted[index]) {
      milestone.style.left = `${position.x}px`;
      milestone.style.top = `${position.y}px`;
      milestone.classList.toggle('is-expanded', state.expandedId === sorted[index].id);
      milestone.querySelector<HTMLButtonElement>('[data-road-expand]')?.setAttribute('aria-expanded', String(state.expandedId === sorted[index].id));
    }
  });
  const createPosition = positions.at(-1);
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
    if (finish) { finish.style.left = `${createPosition.x + 34}px`; finish.style.top = `${createPosition.y - 25}px`; }
  }
  const createForm = root.querySelector<HTMLFormElement>('[data-road-create-form]');
  const createButton = root.querySelector<HTMLButtonElement>('[data-road-create]');
  if (createForm && createPosition) {
    createForm.style.left = `${Math.min(width - 220, createPosition.x - 100)}px`;
    createForm.style.top = `${Math.max(12, createPosition.y - 150)}px`;
    createButton?.setAttribute('aria-expanded', String(!createForm.hidden));
  }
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
