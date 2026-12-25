import { sampleHabits } from '../data/sample-habits';
import { TODAY, sampleLogs } from '../data/sample-logs';
import { addDays, dailySummary, progressOn } from '../features/habits/habit-calculations';
import type { DateKey, HabitLog } from '../features/habits/habit-types';
import { renderHeader } from '../components/shell/AppHeader';
import { renderTodayView } from '../components/views/TodayView';
import { createHabitDraft, hasHabitDraftChanges, normalizeName, renderHabitsView } from '../components/views/HabitsView';
import type { HabitDraft } from '../components/views/HabitsView';
import { renderYearView } from '../components/views/YearView';
import type { YearSelection } from '../components/views/YearView';
import { renderInsightsView } from '../components/views/InsightsView';
import type { Period } from '../components/views/InsightsView';
import { renderSettingsPanel } from '../components/shell/SettingsPanel';
import { mountTooltipLayer } from '../components/ui/Tooltip';
import { mountSmoothCursor } from '../components/ui/SmoothCursor';
import { mountNumberTickers } from '../components/ui/NumberTicker';
import { defaultPreferences, downloadBackup, inspectAppData, loadAppData, saveAppData } from '../features/habits/habit-storage';
import type { AppDataCheck, AppPreferences, Goal, GoalSubStep, HabitAppData } from '../features/habits/habit-storage';
import { renderGoalsView } from '../components/views/GoalsView';
import { goalSteps, mountLongTermRoadmap, refreshLongTermBranches, renderStepDateCalendar, renderStepDatePicker } from '../components/views/LongTermGoalsRoadmap';
import type { RoadmapState } from '../components/views/LongTermGoalsRoadmap';
import type { InsightsRange } from '../features/goals/roadmap-insights';
import { seedDemoGoalsIfEmpty } from '../data/demo-goal-seeds';
import { removeAccountAvatar, uploadAccountAvatar } from '../supabase/client';
import type { Habit, HabitType, TimeOfDay, Weekday } from '../features/habits/habit-types';

export type AppView = 'today' | 'habits' | 'year' | 'insights' | 'goals';

const ROADMAP_TIP_DISMISSED_KEY = 'veltrio.roadmap-tip-dismissed.v1';

function roadmapTipWasDismissed(): boolean {
  try { return localStorage.getItem(ROADMAP_TIP_DISMISSED_KEY) === 'true'; }
  catch { return false; }
}

function rememberRoadmapTipDismissal(): void {
  try { localStorage.setItem(ROADMAP_TIP_DISMISSED_KEY, 'true'); }
  catch { /* Keep the tip dismissed for this session if browser storage is unavailable. */ }
}

export function renderApp(root: HTMLElement, accountData?: HabitAppData, accountEmail?: string, accountUserId?: string, isDemo = false): void {
  const hideTooltip = mountTooltipLayer(root);
  const smoothCursor = mountSmoothCursor();
  let activeView: AppView = 'today';
  let selectedDate: DateKey = TODAY;
  const savedData = accountData ?? loadAppData(sampleHabits, sampleLogs);
  let habits: Habit[] = savedData.habits.map(migrateHabitSettingsHistory);
  let logs: HabitLog = savedData.logs;
  let completionTimes = savedData.completionTimes ?? {};
  let goals: Goal[] = (savedData.goals ?? []).filter((goal) => !goal.id.startsWith('sample-lt-'));
  if (isDemo) goals = seedDemoGoalsIfEmpty(goals);
  const pendingQuickGoalMoves = new Set<string>();
  const quickGoalMoveTimers = new Map<string, number>();
  let selectedGoalId: string | null = null;
  let goalEditorOpen = false;
  let quickGoalArrivalId: string | null = null;
  let quickGoalArrivalTimer: number | undefined;
  let goalMenuId: string | null = null;
  let goalDetailsId: string | null = null;
  const roadmapState: RoadmapState = { expandedId: null, activeStepId: null, moreOpenId: null };
  let managingMilestoneId: string | null = null;
  let milestoneDraft: Goal | null = null;
  let roadmapManagerOrigin: { left: number; top: number; width: number; height: number } | null = null;
  let roadmapHoverSuppressedFor: string | null = null;
  let roadmapHoverLeaveTimer: number | undefined;
  let roadmapDrag: { pointerId: number; startX: number; startY: number; scrollLeft: number; scrollTop: number; moved: boolean } | null = null;
  let focusDurationMinutes = 25;
  let focusRemainingSeconds = 25 * 60;
  let focusTimerRunning = false;
  let focusTimerInterval: number | undefined;
  let focusColorPickerOpen = false;
  let roadmapScrollLeft = 0;
  let roadmapScrollTop = 0;
  let roadmapTipDismissed = roadmapTipWasDismissed();
  let roadmapInsightsOpen = false;
  let roadmapInsightsRange: InsightsRange = 'all';
  let roadmapWasDragged = false;
  let roadmapResizeObserver: ResizeObserver | undefined;
  let roadmapReplayTimer: number | undefined;
  let goalCalendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let goalCalendarSelectedDate = new Date();
  let activeGoalType: 'quick' | 'long-term' = 'quick';
  let preferences: AppPreferences = savedData.preferences;
  let toastMessage = '';
  let undoAction: { habitId: string; date: DateKey; previousValue?: number; previousCompletedAt?: string; perfect: boolean } | null = null;
  let suppressQuantityClickFor: string | undefined;
  let suppressQuantityClickTimer: number | undefined;
  let uncheckPressTimer: number | undefined;
  let settingsOpen = false;
  let weekStartOpen = false;
  let habitModalOpen = false;
  let habitModalOpeningAnimation = false;
  let creatingHabit = habits.length === 0;
  let selectedHabitId: string | null = habits[0]?.id ?? null;
  let habitDraft: HabitDraft = habits[0] ? { ...habits[0], scheduleDays: [...habits[0].scheduleDays] } : createHabitDraft(TODAY);
  let draggedHabitId: string | null = null;
  let yearFilterId: string | null = null;
  let yearSelection: YearSelection = { mode: 'year', year: new Date().getFullYear() };
  let yearSelectorOpen = false;
  let revealDay: number | undefined;
  let insightsPeriod: Period = 'weekly';
  let insightsFilterId: string | null = null;
  let replayTimer: number | undefined;
  let toastTimer: number | undefined;
  let habitSort: 'manual' | 'name' | 'rate' | 'streak' = 'manual';
  let habitFilter: 'active' | 'paused' | 'archived' = 'active';
  let habitSearch = '';
  let habitSearchOpen = false;
  let profileMenuOpen = false;
  let pendingConfirmation: { title: string; message: string; confirmLabel: string; notice: boolean; checks?: AppDataCheck[]; focusCancel?: boolean; resolve: (confirmed: boolean) => void } | null = null;

  const syncFocusFullscreenButton = (): void => {
    const widget = root.querySelector<HTMLElement>('.goal-focus-widget');
    const button = root.querySelector<HTMLButtonElement>('[data-focus-fullscreen]');
    if (!widget || !button) return;
    const isFullscreen = document.fullscreenElement === widget;
    const label = isFullscreen ? 'Exit fullscreen focus timer' : 'Enter fullscreen focus timer';
    button.setAttribute('aria-label', label);
    button.title = isFullscreen ? 'Exit fullscreen' : 'Fullscreen';
    button.innerHTML = isFullscreen
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v4M16 4h4v4M20 16v4h-4M4 16v4h4"/></svg>';
  };
  document.addEventListener('fullscreenchange', syncFocusFullscreenButton);

  const draw = (): void => {
    hideTooltip();
    roadmapResizeObserver?.disconnect();
    roadmapResizeObserver = undefined;
    const managerAlreadyOpen = Boolean(managingMilestoneId && root.querySelector('[data-road-manager]'));
    const managerScrollPositions = Array.from(
      root.querySelectorAll<HTMLElement>('[data-road-manager], .roadmap-manager-steps-card > .roadmap-manager-step-list, .roadmap-manager-activity > ul'),
      (element) => element.scrollTop,
    );
    const previousRoadScroll = root.querySelector<HTMLElement>('[data-road-scroll]')?.scrollLeft;
    const previousRoadScrollTop = root.querySelector<HTMLElement>('[data-road-scroll]')?.scrollTop;
    const previousRoadCentered = root.querySelector<HTMLElement>('[data-road-scroll]')?.dataset.roadCentered === 'true';
    if (previousRoadScroll !== undefined) roadmapScrollLeft = previousRoadScroll;
    if (previousRoadScrollTop !== undefined) roadmapScrollTop = previousRoadScrollTop;
    const scrollPositions = Array.from(
      root.querySelectorAll<HTMLElement>('.habit-grid, .habit-list, .milestones-list, .habit-editor-dialog, .habit-editor-panel--modal, .settings-popover'),
      (element) => element.scrollTop,
    );
    const previousDoneState = new Map(
      Array.from(root.querySelectorAll<HTMLElement>('.habit-card[data-habit-card], .goal-habit-card[data-goal-card]'), (card) => [
        card.dataset.habitCard ?? card.dataset.goalCard ?? '', card.classList.contains('is-done'),
      ]),
    );
    const previousProgressState = new Map(
      Array.from(root.querySelectorAll<HTMLElement>('.habit-card[data-habit-card]'), (card) => [
        card.dataset.habitCard ?? '', Number(card.dataset.progress ?? 0),
      ]),
    );
    saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
    root.innerHTML = `
      <div class="app-frame">
        ${renderHeader(activeView, preferences.name, preferences.avatarUrl, accountEmail, accountUserId, profileMenuOpen)}
        <main class="app-main">
          <section class="view-stage" aria-live="polite">
            ${activeView === 'today'
              ? renderTodayView(habits, logs, selectedDate, preferences.name, preferences.weekStartsMonday, completionTimes)
              : activeView === 'habits'
                ? renderHabitsView(habits, logs, selectedDate, selectedHabitId, habitDraft, creatingHabit, false, false, habitSort, habitFilter, habitSearch, habitSearchOpen)
                : activeView === 'year'
                  ? renderYearView(habits, logs, selectedDate, yearFilterId, revealDay, replayTimer !== undefined, yearSelection, yearSelectorOpen)
                  : activeView === 'insights'
                    ? renderInsightsView(habits, logs, selectedDate, insightsPeriod, insightsFilterId)
                    : renderGoalsView(goals, selectedGoalId, activeGoalType, goalEditorOpen, goalMenuId, goalDetailsId, focusDurationMinutes, focusRemainingSeconds, focusTimerRunning, goalCalendarMonth, goalCalendarSelectedDate, preferences.focusTimerColor ?? '#36d6aa', focusColorPickerOpen, pendingQuickGoalMoves, managingMilestoneId, quickGoalArrivalId, milestoneDraft, roadmapTipDismissed, roadmapInsightsOpen, roadmapInsightsRange)}
          </section>
        </main>
        ${habitModalOpen ? renderHabitsView(habits, logs, selectedDate, null, habitDraft, true, true, habitModalOpeningAnimation) : ''}
        ${toastMessage ? `<div class="toast ${undoAction?.perfect ? 'toast--perfect' : ''}" role="status"><span class="toast-check">✓</span><span>${toastMessage}</span>${undoAction ? '<button type="button" class="toast-undo" data-undo aria-label="Undo last habit completion">Undo</button>' : ''}<button type="button" class="toast-close" aria-label="Dismiss notification">×</button></div>` : ''}
        ${settingsOpen ? renderSettingsPanel(preferences, weekStartOpen, Boolean(accountUserId), Boolean(smoothCursor?.isEnabled()), Boolean(smoothCursor), Boolean(accountEmail?.startsWith('@'))) : ''}
        ${pendingConfirmation ? `<div class="veltrio-dialog-backdrop" data-confirm-backdrop><section class="veltrio-confirm-dialog" role="${pendingConfirmation.notice ? 'dialog' : 'alertdialog'}" aria-modal="true" aria-labelledby="veltrio-confirm-title" aria-describedby="veltrio-confirm-message"><span class="eyebrow">VELTRIO</span><h2 id="veltrio-confirm-title">${escapeHtml(pendingConfirmation.title)}</h2><p id="veltrio-confirm-message">${escapeHtml(pendingConfirmation.message)}</p>${pendingConfirmation.checks?.length ? `<ul class="veltrio-import-checks" aria-label="Backup compatibility checks">${pendingConfirmation.checks.map((check) => `<li class="is-${check.state}"><span class="import-check-mark" aria-hidden="true">${check.state === 'passed' ? '✓' : check.state === 'warning' ? '!' : '×'}</span><span><strong>${escapeHtml(check.label)}</strong><small>${escapeHtml(check.detail)}</small></span></li>`).join('')}</ul>` : ''}<div class="veltrio-confirm-actions">${pendingConfirmation.notice ? '' : '<button class="soft-button" type="button" data-confirm-cancel>Cancel</button>'}<button class="${pendingConfirmation.notice ? 'empty-state-cta' : 'confirm-danger-button'}" type="button" data-confirm-accept>${escapeHtml(pendingConfirmation.confirmLabel)}</button></div></section></div>` : ''}
      </div>
    `;
    if (managerAlreadyOpen) root.querySelector<HTMLElement>('[data-road-manager-backdrop]')?.classList.add('is-manager-update');
    mountNumberTickers(root);
    if (activeView === 'goals' && activeGoalType === 'long-term') {
      mountLongTermRoadmap(root, goals.filter((goal) => goal.type === 'long-term'), roadmapState, roadmapScrollLeft, previousRoadCentered);
      const scroller = root.querySelector<HTMLElement>('[data-road-scroll]');
      if (scroller) {
        if (roadmapScrollLeft > 0) scroller.scrollLeft = roadmapScrollLeft;
        scroller.scrollTop = roadmapScrollTop;
      }
    }
    if (managerAlreadyOpen) {
      root.querySelectorAll<HTMLElement>('[data-road-manager], .roadmap-manager-steps-card > .roadmap-manager-step-list, .roadmap-manager-activity > ul')
        .forEach((element, index) => {
          element.style.scrollBehavior = 'auto';
          element.scrollTop = managerScrollPositions[index] ?? 0;
          element.style.removeProperty('scroll-behavior');
        });
    }
    if (managingMilestoneId && roadmapManagerOrigin) {
      const intro = root.querySelector<HTMLElement>('.roadmap-manager-intro');
      if (intro && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const target = intro.getBoundingClientRect();
        intro.animate([
          { opacity: 0.25, transform: `translate(${roadmapManagerOrigin.left - target.left}px, ${roadmapManagerOrigin.top - target.top}px) scale(${Math.min(1, roadmapManagerOrigin.width / target.width)})`, transformOrigin: 'top left' },
          { opacity: 1, transform: 'translate(0, 0) scale(1)', transformOrigin: 'top left' },
        ], { duration: 520, easing: 'cubic-bezier(.18,.9,.25,1)' });
      }
      roadmapManagerOrigin = null;
    }
    habitModalOpeningAnimation = false;
    if (toastTimer !== undefined) window.clearTimeout(toastTimer);
    toastTimer = undefined;
    if (toastMessage) {
      toastTimer = window.setTimeout(() => {
        toastMessage = '';
        undoAction = null;
        toastTimer = undefined;
        draw();
      }, undoAction ? 5000 : 2000);
    }
    Array.from(root.querySelectorAll<HTMLElement>('.habit-grid, .habit-list, .milestones-list, .habit-editor-dialog, .habit-editor-panel--modal, .settings-popover'))
      .forEach((element, index) => {
        element.style.scrollBehavior = 'auto';
        element.scrollTop = scrollPositions[index] ?? 0;
        element.style.removeProperty('scroll-behavior');
      });

    root.querySelectorAll<HTMLElement>('.habit-card[data-habit-card], .goal-habit-card[data-goal-card]').forEach((card) => {
      const id = card.dataset.habitCard ?? '';
      const previousProgress = previousProgressState.get(id);
      const nextProgress = Number(card.dataset.progress ?? 0);
      const progressFill = card.querySelector<HTMLElement>('.habit-progress-fill');
      if (previousProgress !== undefined && previousProgress !== nextProgress && progressFill) {
        progressFill.getAnimations().forEach((animation) => animation.cancel());
        progressFill.animate(
          [{ width: `${Math.min(1, previousProgress) * 100}%` }, { width: `${Math.min(1, nextProgress) * 100}%` }],
          { duration: 250, easing: 'ease-out' },
        );
      }
      const previous = previousDoneState.get(card.dataset.habitCard ?? card.dataset.goalCard ?? '');
      if (previous === false && card.classList.contains('is-done')) {
        if (card.classList.contains('habit-card--count')) {
          card.classList.add('is-quantity-completing');
          const burst = card.querySelector<HTMLElement>('.habit-card__completion-burst');
          window.setTimeout(() => {
            card.classList.remove('is-quantity-completing');
            burst?.remove();
          }, 800);
        } else card.classList.add('is-completing');
      } else if (previous === true && !card.classList.contains('is-done')) {
        if (!card.classList.contains('habit-card--count')) card.classList.add('is-uncompleting');
      }
      else return;
      const fill = card.querySelector<HTMLElement>('.habit-card__completion-fill');
      fill?.addEventListener('animationend', (event) => {
        const animationName = (event as AnimationEvent).animationName;
        if (event.target === fill && animationName === 'completion-rise') {
          card.classList.remove('is-completing');
          const burst = card.querySelector<HTMLElement>('.habit-card__completion-burst');
          window.setTimeout(() => burst?.remove(), 800);
        }
        if (event.target === fill && animationName === 'completion-drain') {
          card.classList.remove('is-uncompleting');
        }
      });
    });

    const animateQuickGoalReorder = (beforeDraw?: () => void): void => {
      const first = new Map(Array.from(root.querySelectorAll<HTMLElement>('.goal-habit-card[data-goal-card]'), (card) => [card.dataset.goalCard ?? '', card.getBoundingClientRect()]));
      beforeDraw?.();
      draw();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      root.querySelectorAll<HTMLElement>('.goal-habit-card[data-goal-card]').forEach((card) => {
        const before = first.get(card.dataset.goalCard ?? '');
        if (!before) return;
        const after = card.getBoundingClientRect();
        const dx = before.left - after.left;
        const dy = before.top - after.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        card.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
          { duration: 660, easing: 'cubic-bezier(.22,.61,.36,1)' },
        );
      });
    };

    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
      button.addEventListener('click', () => {
        const nextView = button.dataset.view as AppView | undefined;
        if (nextView) switchView(nextView);
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-goal-type]').forEach((button) => button.addEventListener('click', () => {
      activeGoalType = button.dataset.goalType === 'long-term' ? 'long-term' : 'quick';
      roadmapInsightsOpen = false;
      selectedGoalId = goals.find((goal) => goal.type === activeGoalType)?.id ?? null;
      goalEditorOpen = false;
      roadmapState.expandedId = null;
      roadmapState.activeStepId = null;
      roadmapState.moreOpenId = null;
      draw();
    }));
    root.querySelector<HTMLButtonElement>('[data-roadmap-insights-open]')?.addEventListener('click', () => {
      roadmapInsightsOpen = true;
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-roadmap-insights-back]')?.addEventListener('click', () => {
      roadmapInsightsOpen = false;
      draw();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-roadmap-insights-range]').forEach((button) => button.addEventListener('click', () => {
      roadmapInsightsRange = button.dataset.roadmapInsightsRange === '90days' ? '90days' : 'all';
      draw();
    }));
    root.querySelector<HTMLButtonElement>('[data-road-tip-dismiss]')?.addEventListener('click', () => {
      roadmapTipDismissed = true;
      rememberRoadmapTipDismissal();
      root.querySelector<HTMLElement>('.roadmap-tip')?.remove();
      root.querySelector<HTMLElement>('[data-road-scroll]')?.focus();
    });
    const roadmapScroller = root.querySelector<HTMLElement>('[data-road-scroll]');
    roadmapScroller?.addEventListener('scroll', () => {
      roadmapScrollLeft = roadmapScroller.scrollLeft;
      roadmapScrollTop = roadmapScroller.scrollTop;
    }, { passive: true });
    roadmapScroller?.addEventListener('wheel', (event) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (event.shiftKey && event.deltaY) {
        event.preventDefault();
        roadmapScroller.scrollLeft += event.deltaY;
        roadmapScrollLeft = roadmapScroller.scrollLeft;
      }
    }, { passive: false });
    roadmapScroller?.addEventListener('pointerdown', (event) => {
      const target = event.target as HTMLElement;
      if (target.closest('button, input, form, label')) return;
      roadmapDrag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, scrollLeft: roadmapScroller.scrollLeft, scrollTop: roadmapScroller.scrollTop, moved: false };
      roadmapScroller.setPointerCapture(event.pointerId);
    });
    roadmapScroller?.addEventListener('pointermove', (event) => {
      if (!roadmapDrag || roadmapDrag.pointerId !== event.pointerId) return;
      const deltaX = event.clientX - roadmapDrag.startX;
      const deltaY = event.clientY - roadmapDrag.startY;
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) > 4) roadmapDrag.moved = true;
      roadmapScroller.scrollLeft = roadmapDrag.scrollLeft - deltaX;
      roadmapScroller.scrollTop = roadmapDrag.scrollTop - deltaY;
      roadmapScrollLeft = roadmapScroller.scrollLeft;
      roadmapScrollTop = roadmapScroller.scrollTop;
    });
    roadmapScroller?.addEventListener('pointerup', () => {
      roadmapWasDragged = Boolean(roadmapDrag?.moved);
      roadmapDrag = null;
      if (roadmapWasDragged) window.setTimeout(() => { roadmapWasDragged = false; }, 0);
    });
    roadmapScroller?.addEventListener('pointercancel', () => { roadmapDrag = null; });
    const roadmapMarkers = root.querySelector<HTMLElement>('[data-road-markers]');
    const roadmapPanel = root.querySelector<HTMLElement>('.roadmap-panel');
    roadmapPanel?.addEventListener('pointerover', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      target?.closest<HTMLButtonElement>('.roadmap-step-date-trigger')?.classList.add('is-pointer-hover');
    });
    roadmapPanel?.addEventListener('pointerout', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const trigger = target?.closest<HTMLButtonElement>('.roadmap-step-date-trigger');
      const related = event.relatedTarget instanceof Element ? event.relatedTarget : null;
      if (trigger && !trigger.contains(related)) trigger.classList.remove('is-pointer-hover');
    });
    roadmapPanel?.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest<HTMLButtonElement>('[data-road-date-open], [data-road-date-nav], [data-road-date-choice], [data-road-date-clear]');
      if (!button) {
        if (!target?.closest('.roadmap-step-date-calendar')) {
          roadmapPanel.querySelectorAll<HTMLElement>('[data-road-date-calendar]:not([hidden])').forEach((calendar) => {
            calendar.hidden = true;
            const picker = calendar.closest<HTMLElement>('[data-road-date-picker]');
            picker?.classList.remove('opens-above');
            picker?.querySelector<HTMLButtonElement>('[data-road-date-open]')?.setAttribute('aria-expanded', 'false');
          });
        }
        return;
      }
      event.stopPropagation();
      const picker = button.closest<HTMLElement>('[data-road-date-picker]');
      const calendar = picker?.querySelector<HTMLElement>('[data-road-date-calendar]');
      const valueInput = picker?.querySelector<HTMLInputElement>('[data-road-date-value]');
      if (!picker || !calendar || !valueInput) return;
      if (button.hasAttribute('data-road-date-open')) {
        roadmapPanel.querySelectorAll<HTMLElement>('[data-road-date-calendar]').forEach((other) => {
          if (other !== calendar) {
            other.hidden = true;
            const otherPicker = other.closest<HTMLElement>('[data-road-date-picker]');
            otherPicker?.classList.remove('opens-above');
            otherPicker?.querySelector<HTMLButtonElement>('[data-road-date-open]')?.setAttribute('aria-expanded', 'false');
          }
        });
        calendar.hidden = !calendar.hidden;
        const rect = button.getBoundingClientRect();
        picker.classList.toggle('opens-above', rect.bottom + 300 > window.innerHeight);
        picker.querySelector<HTMLButtonElement>('[data-road-date-open]')?.setAttribute('aria-expanded', String(!calendar.hidden));
        return;
      }
      if (button.hasAttribute('data-road-date-nav')) {
        const [year, month] = (calendar.dataset.calendarMonth ?? '').split('-').map(Number);
        const next = new Date(year, month - 1 + Number(button.dataset.roadDateNav), 1);
        const nextYear = next.getFullYear();
        const nextMonth = next.getMonth();
        calendar.dataset.calendarMonth = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;
        calendar.innerHTML = renderStepDateCalendar(nextYear, nextMonth, valueInput.value || undefined);
        return;
      }
      const selectedDate = button.hasAttribute('data-road-date-clear') ? '' : button.dataset.roadDateChoice ?? '';
      valueInput.value = selectedDate;
      picker.classList.toggle('has-date', Boolean(selectedDate));
      const trigger = picker.querySelector<HTMLButtonElement>('[data-road-date-open]');
      const dateLabel = selectedDate
        ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${selectedDate}T00:00:00Z`))
        : 'Set date';
      trigger?.setAttribute('title', dateLabel);
      trigger?.setAttribute('aria-label', `${selectedDate ? 'Change' : 'Set'} target date for ${picker.dataset.roadDateKind === 'milestone' ? 'milestone' : 'step'}`);
      const milestoneDateLabel = picker.dataset.roadDateKind === 'milestone'
        ? roadmapPanel.querySelector<HTMLElement>('[data-road-target-date-display]')
        : null;
      if (milestoneDateLabel) milestoneDateLabel.textContent = selectedDate ? dateLabel : 'No target date';
      calendar.hidden = true;
      picker.classList.remove('opens-above');
      trigger?.setAttribute('aria-expanded', 'false');
      trigger?.blur();
    });
    root.querySelector<HTMLButtonElement>('[data-road-replay]')?.addEventListener('click', () => {
      const panel = root.querySelector<HTMLElement>('.roadmap-panel');
      if (!panel) return;
      if (roadmapReplayTimer !== undefined) window.clearTimeout(roadmapReplayTimer);
      panel.classList.remove('is-replaying');
      void panel.offsetWidth;
      panel.classList.add('is-replaying');
      roadmapReplayTimer = window.setTimeout(() => {
        panel.classList.remove('is-replaying');
        roadmapReplayTimer = undefined;
      }, 2300);
    });
    roadmapMarkers?.addEventListener('pointerover', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const milestone = target?.closest<HTMLElement>('[data-road-milestone]');
      const id = milestone?.dataset.roadMilestone;
      if (!id) return;
      if (roadmapHoverLeaveTimer !== undefined) {
        window.clearTimeout(roadmapHoverLeaveTimer);
        roadmapHoverLeaveTimer = undefined;
      }
      if (roadmapHoverSuppressedFor === id || roadmapState.expandedId === id) return;
      roadmapState.expandedId = id;
      roadmapState.activeStepId = null;
      roadmapState.moreOpenId = null;
      refreshLongTermBranches(root, goals.filter((goal) => goal.type === 'long-term'), roadmapState);
    });
    roadmapMarkers?.addEventListener('pointerout', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const milestone = target?.closest<HTMLElement>('[data-road-milestone]');
      if (!milestone) return;
      if (milestone.dataset.roadMilestone === roadmapHoverSuppressedFor) roadmapHoverSuppressedFor = null;
      if (milestone.dataset.roadMilestone !== roadmapState.expandedId) return;
      const related = event.relatedTarget instanceof Element ? event.relatedTarget : null;
      if ((related && milestone.contains(related)) || related?.closest('.roadmap-step-popover, .roadmap-more-popover')) return;
      const leavingId = milestone.dataset.roadMilestone;
      if (roadmapHoverLeaveTimer !== undefined) window.clearTimeout(roadmapHoverLeaveTimer);
      roadmapHoverLeaveTimer = window.setTimeout(() => {
        roadmapHoverLeaveTimer = undefined;
        if (roadmapState.expandedId !== leavingId) return;
        roadmapState.expandedId = null;
        roadmapState.activeStepId = null;
        roadmapState.moreOpenId = null;
        const stepPopover = root.querySelector<HTMLElement>('[data-road-step-popover]');
        const morePopover = root.querySelector<HTMLElement>('[data-road-more-popover]');
        if (stepPopover) stepPopover.hidden = true;
        if (morePopover) morePopover.hidden = true;
        refreshLongTermBranches(root, goals.filter((goal) => goal.type === 'long-term'), roadmapState);
      }, 260);
    });
    root.querySelectorAll<HTMLButtonElement>('[data-road-expand]').forEach((button) => button.addEventListener('click', (event) => {
      event.stopPropagation();
      const id = button.dataset.roadExpand ?? null;
      if (!id) return;
      if (roadmapHoverLeaveTimer !== undefined) window.clearTimeout(roadmapHoverLeaveTimer);
      roadmapHoverLeaveTimer = undefined;
      const origin = button.closest<HTMLElement>('[data-road-milestone]')?.querySelector<HTMLElement>('.roadmap-milestone-label')?.getBoundingClientRect();
      roadmapManagerOrigin = origin ? { left: origin.left, top: origin.top, width: origin.width, height: origin.height } : null;
      managingMilestoneId = id;
      roadmapState.expandedId = null;
      roadmapState.activeStepId = null;
      roadmapState.moreOpenId = null;
      draw();
      root.querySelector<HTMLButtonElement>('[data-road-manager-close]')?.focus();
    }));
    const closeRoadManager = (): void => {
      const closedId = managingMilestoneId;
      const wasCreating = Boolean(milestoneDraft && milestoneDraft.id === closedId);
      if (wasCreating) milestoneDraft = null;
      managingMilestoneId = null;
      draw();
      if (wasCreating) root.querySelector<HTMLButtonElement>('[data-road-create]')?.focus();
      else if (closedId) root.querySelector<HTMLButtonElement>(`[data-road-expand="${CSS.escape(closedId)}"]`)?.focus();
    };
    root.querySelector<HTMLButtonElement>('[data-road-manager-close]')?.addEventListener('click', closeRoadManager);
    root.querySelector<HTMLElement>('[data-road-manager-backdrop]')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) closeRoadManager();
    });
    const manager = root.querySelector<HTMLElement>('[data-road-manager]');
    if (manager) {
      const targets = new WeakMap<HTMLElement, number>();
      const frames = new WeakMap<HTMLElement, number>();
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const smoothScrollBy = (element: HTMLElement, amount: number): void => {
        const max = element.scrollHeight - element.clientHeight;
        targets.set(element, Math.max(0, Math.min(max, (targets.get(element) ?? element.scrollTop) + amount)));
        if (frames.has(element)) return;
        const animate = (): void => {
          const target = targets.get(element) ?? element.scrollTop;
          const distance = target - element.scrollTop;
          if (Math.abs(distance) < 1.5) {
            element.scrollTop = target;
            frames.delete(element);
            return;
          }
          element.scrollTop += distance * 0.28;
          frames.set(element, window.requestAnimationFrame(animate));
        };
        frames.set(element, window.requestAnimationFrame(animate));
      };
      manager.addEventListener('wheel', (event) => {
        if (reducedMotion || event.ctrlKey || event.shiftKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        const amount = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? manager.clientHeight : 1);
        const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.roadmap-manager-steps-card > .roadmap-manager-step-list, .roadmap-manager-activity > ul') : null;
        const innerCanScroll = target && manager.contains(target) && (amount < 0 ? target.scrollTop > 0 : target.scrollTop < target.scrollHeight - target.clientHeight);
        const scroller = innerCanScroll ? target : manager;
        if (amount < 0 ? scroller.scrollTop <= 0 : scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight) return;
        event.preventDefault();
        smoothScrollBy(scroller, amount);
      }, { passive: false });
    }
    manager?.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRoadManager(); }
    });
    root.querySelectorAll<HTMLButtonElement>('[data-road-manager-edit]').forEach((button) => button.addEventListener('click', () => {
      const form = root.querySelector<HTMLFormElement>('[data-road-manager-form]');
      const view = root.querySelector<HTMLElement>('.roadmap-manager-readonly');
      if (!form) return;
      form.hidden = false;
      if (view) view.hidden = true;
      root.querySelector<HTMLElement>('.roadmap-manager-steps-heading')?.setAttribute('hidden', '');
      root.querySelector<HTMLElement>('.roadmap-manager-steps-card > .roadmap-manager-step-list')?.setAttribute('hidden', '');
      form.querySelector<HTMLInputElement>('[name="title"]')?.focus();
    }));
    root.querySelector<HTMLButtonElement>('[data-road-manager-add-visible-step]')?.addEventListener('click', () => {
      root.querySelector<HTMLButtonElement>('[data-road-manager-edit]')?.click();
      root.querySelector<HTMLButtonElement>('[data-road-manager-add-step]')?.click();
    });
    root.querySelector<HTMLButtonElement>('[data-road-manager-next]')?.addEventListener('click', (event) => {
      const nextId = (event.currentTarget as HTMLButtonElement).dataset.roadManagerNext;
      if (!nextId) return;
      managingMilestoneId = nextId;
      draw(); root.querySelector<HTMLButtonElement>('[data-road-manager-close]')?.focus();
    });
    root.querySelector<HTMLButtonElement>('[data-road-manager-complete]')?.addEventListener('click', () => {
      const goal = goals.find((item) => item.id === managingMilestoneId);
      if (!goal) return;
      goal.completed = !goal.completed;
      goal.completedAt = goal.completed ? new Date().toISOString() : undefined;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-road-manager-delete]')?.addEventListener('click', async (event) => {
      event.stopPropagation();
      const goal = goals.find((item) => item.id === managingMilestoneId);
      if (!goal) return;
      const confirmed = await requestConfirmation(
        'Delete this milestone?',
        `This permanently deletes “${goal.title}” and its ${goalSteps(goal).length} steps from your roadmap. This cannot be undone.`,
        'Delete milestone',
        false,
        undefined,
        true,
      );
      if (!confirmed) {
        root.querySelector<HTMLButtonElement>('[data-road-manager-delete]')?.focus();
        return;
      }
      goals = goals.filter((item) => item.id !== goal.id);
      if (selectedGoalId === goal.id) selectedGoalId = null;
      roadmapState.expandedId = null;
      roadmapState.activeStepId = null;
      roadmapState.moreOpenId = null;
      managingMilestoneId = null;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
      root.querySelector<HTMLButtonElement>('[data-road-create]')?.focus();
    });
    root.querySelector<HTMLButtonElement>('[data-road-manager-cancel]')?.addEventListener('click', () => {
      if (milestoneDraft?.id === managingMilestoneId) closeRoadManager();
      else draw();
    });
    root.querySelector<HTMLFormElement>('[data-road-manager-form]')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const form = event.currentTarget as HTMLFormElement;
      const goalId = form.closest<HTMLElement>('[data-road-manager]')?.dataset.goalId;
      const draft = milestoneDraft?.id === goalId ? milestoneDraft : null;
      const goal = goals.find((item) => item.id === goalId) ?? draft;
      if (!goal) return;
      const fields = new FormData(form);
      const title = String(fields.get('title') ?? '').trim();
      if (!title) return;
      const wasCompleted = goal.completed;
      goal.title = title;
      goal.description = String(fields.get('description') ?? '').trim();
      const targetDate = String(fields.get('targetDate') ?? '');
      if (targetDate) goal.targetDate = targetDate;
      else delete goal.targetDate;
      const existingSteps = goalSteps(goal);
      goal.subSteps = Array.from(form.querySelectorAll<HTMLInputElement>('input[name^="step:"]')).map((input) => {
        const stepId = input.name.slice('step:'.length);
        const existing = existingSteps.find((step) => step.id === stepId);
        const step: GoalSubStep = { ...(existing ?? { id: stepId, title: '', completed: false }), title: input.value.trim() || existing?.title || 'New step' };
        const stepTargetDate = String(fields.get(`stepDate:${stepId}`) ?? existing?.targetDate ?? '');
        if (stepTargetDate) step.targetDate = stepTargetDate;
        else delete step.targetDate;
        return step;
      });
      goal.progressTarget = goal.subSteps.length || 1;
      goal.progress = goal.subSteps.filter((step) => step.completed).length;
      goal.completed = goal.subSteps.length ? goal.progress >= goal.progressTarget : wasCompleted;
      if (!goal.completed) delete goal.completedAt;
      if (draft) {
        goals.push(goal);
        milestoneDraft = null;
      }
      selectedGoalId = goal.id;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-road-manager-add-step]')?.addEventListener('click', () => {
      const goal = goals.find((item) => item.id === managingMilestoneId) ?? (milestoneDraft?.id === managingMilestoneId ? milestoneDraft : undefined);
      if (!goal) return;
      const form = root.querySelector<HTMLFormElement>('[data-road-manager-form]');
      const list = form?.querySelector<HTMLElement>('.roadmap-manager-step-list');
      if (!form || !list) return;
      const count = form.querySelectorAll<HTMLInputElement>('input[name^="step:"]').length;
      const step: GoalSubStep = { id: crypto.randomUUID(), title: `Step ${count + 1}`, completed: false };
      const row = document.createElement('div');
      row.className = 'roadmap-manager-step-edit';
      row.innerHTML = `<div class="roadmap-step-title-container"><input name="step:${step.id}" maxlength="100" value="${step.title}" aria-label="Step name">${renderStepDatePicker(goal.id, step)}</div><button type="button" data-road-manager-remove-step="${step.id}" aria-label="Remove ${step.title}">×</button>`;
      list.append(row);
      row.querySelector<HTMLInputElement>('input[name^="step:"]')?.focus();
    });
    root.querySelector<HTMLFormElement>('[data-road-manager-form]')?.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-road-manager-remove-step]') : null;
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      target.closest('.roadmap-manager-step-edit')?.remove();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-road-manager-toggle-step]').forEach((button) => button.addEventListener('click', () => {
      const goal = goals.find((item) => item.id === managingMilestoneId);
      if (!goal) return;
      const completedAt = new Date().toISOString();
      goal.subSteps = goalSteps(goal).map((step) => {
        if (step.id !== button.dataset.roadManagerToggleStep) return { ...step };
        return step.completed ? { ...step, completed: false, doneAt: undefined } : { ...step, completed: true, doneAt: completedAt };
      });
      goal.progressTarget = goal.subSteps.length || 1;
      goal.progress = goal.subSteps.filter((step) => step.completed).length;
      goal.completed = goal.subSteps.length > 0 && goal.progress >= goal.progressTarget;
      if (goal.completed) goal.completedAt = new Date().toISOString();
      else delete goal.completedAt;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    }));
    roadmapMarkers?.addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-road-step]') : null;
      if (!button) return;
      event.stopPropagation();
      const goal = goals.find((item) => item.id === button.dataset.roadGoal);
      const step = goal && goalSteps(goal).find((item) => item.id === button.dataset.roadStep);
      if (!goal || !step) return;
      const completedAt = new Date().toISOString();
      goal.subSteps = goalSteps(goal).map((item) => {
        if (item.id !== step.id) return { ...item };
        return item.completed ? { ...item, completed: false, doneAt: undefined } : { ...item, completed: true, doneAt: completedAt };
      });
      goal.progressTarget = goal.subSteps.length || 1;
      goal.progress = goal.subSteps.filter((item) => item.completed).length;
      goal.completed = goal.subSteps.length > 0 && goal.progress >= goal.progressTarget;
      if (goal.completed) goal.completedAt = new Date().toISOString();
      else delete goal.completedAt;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    });
    roadmapMarkers?.addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-road-more]') : null;
      if (!button) return;
      event.stopPropagation();
      const goal = goals.find((item) => item.id === button.dataset.roadMore);
      const popover = root.querySelector<HTMLElement>('[data-road-more-popover]');
      if (!goal || !popover) return;
      if (roadmapState.moreOpenId === goal.id && !popover.hidden) {
        roadmapState.moreOpenId = null;
        popover.hidden = true;
        return;
      }
      const steps = goalSteps(goal).slice(6);
      popover.hidden = false;
      popover.innerHTML = `<strong>More steps</strong>${steps.map((step) => `<div><span>${escapeHtml(step.title)}</span><small>${step.completed ? 'Done' : 'To do'}</small></div>`).join('')}`;
      const overlayBounds = root.querySelector<HTMLElement>('[data-road-markers]')?.getBoundingClientRect();
      const buttonBounds = button.getBoundingClientRect();
      popover.style.left = `${Math.max(12, buttonBounds.left - (overlayBounds?.left ?? 0))}px`;
      popover.style.top = `${Math.max(12, buttonBounds.top - (overlayBounds?.top ?? 0) + 24)}px`;
      roadmapState.moreOpenId = goal.id;
    });
    roadmapMarkers?.addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-road-empty-goal]') : null;
      if (!button) return;
      event.stopPropagation();
      const goal = goals.find((item) => item.id === button.dataset.roadEmptyGoal);
      const popover = root.querySelector<HTMLElement>('[data-road-step-popover]');
      const overlayBounds = root.querySelector<HTMLElement>('[data-road-markers]')?.getBoundingClientRect();
      if (!goal || !popover) return;
      const bounds = button.getBoundingClientRect();
      popover.hidden = false;
      popover.style.left = `${Math.max(12, bounds.left - (overlayBounds?.left ?? 0) + 16)}px`;
      popover.style.top = `${Math.max(12, bounds.top - (overlayBounds?.top ?? 0) + 18)}px`;
      popover.innerHTML = `<strong>${escapeHtml(goal.title)}</strong><small>${goal.targetDate ? escapeHtml(new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${goal.targetDate}T00:00:00Z`))) : 'No target date'} · ${goal.completed ? 'Done' : 'Not done'}</small><button type="button" data-road-goal-toggle>${goal.completed ? 'Mark not done' : 'Mark done'}</button>`;
      popover.querySelector<HTMLButtonElement>('[data-road-goal-toggle]')?.addEventListener('click', () => {
        goal.completed = !goal.completed;
        goal.completedAt = goal.completed ? new Date().toISOString() : undefined;
        saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
        roadmapState.activeStepId = null;
        draw();
      });
    });
    root.querySelector<HTMLButtonElement>('[data-road-create]')?.addEventListener('click', (event) => {
      event.stopPropagation();
      roadmapScrollLeft = root.querySelector<HTMLElement>('[data-road-scroll]')?.scrollLeft ?? roadmapScrollLeft;
      milestoneDraft = { id: crypto.randomUUID(), title: '', description: '', type: 'long-term', completed: false, createdOn: TODAY, progress: 0, progressTarget: 1 };
      selectedGoalId = milestoneDraft.id;
      managingMilestoneId = milestoneDraft.id;
      draw();
      root.querySelector<HTMLInputElement>('[data-road-manager-form] [name="title"]')?.focus();
    });
    roadmapScroller?.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      if (target.closest('button, form, input')) return;
      if (roadmapWasDragged) return;
      roadmapState.expandedId = null;
      roadmapHoverSuppressedFor = null;
      roadmapState.activeStepId = null;
      roadmapState.moreOpenId = null;
      root.querySelectorAll<HTMLElement>('.roadmap-milestone.is-expanded').forEach((milestone) => milestone.classList.remove('is-expanded'));
      root.querySelectorAll<HTMLButtonElement>('[data-road-expand]').forEach((button) => button.setAttribute('aria-expanded', 'false'));
      root.querySelectorAll<HTMLElement>('[data-road-branches]').forEach((layer) => { layer.innerHTML = ''; });
      const stepPopover = root.querySelector<HTMLElement>('[data-road-step-popover]');
      const morePopover = root.querySelector<HTMLElement>('[data-road-more-popover]');
      if (stepPopover) stepPopover.hidden = true;
      if (morePopover) morePopover.hidden = true;
    });
    const roadmapGrid = root.querySelector<HTMLElement>('[data-road-markers]');
    roadmapGrid?.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (roadmapState.expandedId || roadmapState.activeStepId || roadmapState.moreOpenId) {
          roadmapHoverSuppressedFor = roadmapState.expandedId;
          roadmapState.expandedId = null;
          roadmapState.activeStepId = null;
          roadmapState.moreOpenId = null;
          draw();
        }
        return;
      }
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const current = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-road-expand]');
      if (!current) return;
      const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-road-expand]'));
      const index = buttons.indexOf(current) + (event.key === 'ArrowLeft' ? -1 : 1);
      if (buttons[index]) { event.preventDefault(); buttons[index].focus(); }
    });
    roadmapResizeObserver = new ResizeObserver(() => {
      const existing = root.querySelector<HTMLElement>('[data-road-scroll]');
      if (!existing || activeView !== 'goals' || activeGoalType !== 'long-term') return;
      roadmapScrollLeft = existing.scrollLeft;
      mountLongTermRoadmap(root, goals.filter((goal) => goal.type === 'long-term'), roadmapState, roadmapScrollLeft, true);
    });
    const resizeTarget = root.querySelector<HTMLElement>('[data-road-scroll]');
    if (resizeTarget) roadmapResizeObserver.observe(resizeTarget);
    root.querySelector<HTMLButtonElement>('[data-focus-fullscreen]')?.addEventListener('click', async (event) => {
      const button = event.currentTarget as HTMLButtonElement;
      const widget = button.closest<HTMLElement>('.goal-focus-widget');
      if (!widget) return;
      try {
        if (document.fullscreenElement === widget) await document.exitFullscreen();
        else await widget.requestFullscreen();
      } catch {
        button.title = 'Fullscreen is unavailable';
      }
    });
    root.querySelector<HTMLButtonElement>('[data-focus-fullscreen-close]')?.addEventListener('click', async () => {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    });
    root.querySelector<HTMLButtonElement>('[data-focus-color-edit]')?.addEventListener('click', () => {
      focusColorPickerOpen = !focusColorPickerOpen;
      draw();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-focus-color]').forEach((button) => button.addEventListener('click', () => {
      preferences.focusTimerColor = button.dataset.focusColor ?? '#36d6aa';
      focusColorPickerOpen = true;
      draw();
      root.querySelector<HTMLButtonElement>('[data-focus-color-edit]')?.focus();
    }));
    root.querySelector<HTMLInputElement>('[data-focus-color-custom]')?.addEventListener('input', (event) => {
      preferences.focusTimerColor = (event.currentTarget as HTMLInputElement).value;
      const widget = root.querySelector<HTMLElement>('.goal-focus-widget');
      widget?.style.setProperty('--focus-color', preferences.focusTimerColor);
      root.querySelector<SVGCircleElement>('[data-focus-ring]')?.style.setProperty('stroke', preferences.focusTimerColor);
      root.querySelector<HTMLButtonElement>('.goal-focus-toggle')?.style.setProperty('background', preferences.focusTimerColor);
      root.querySelector<HTMLInputElement>('[data-focus-color-custom]')?.setAttribute('value', preferences.focusTimerColor);
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
    });
    root.querySelector<HTMLButtonElement>('[data-focus-toggle]')?.addEventListener('click', () => {
      if (focusTimerRunning) {
        focusTimerRunning = false;
        if (focusTimerInterval !== undefined) window.clearInterval(focusTimerInterval);
        focusTimerInterval = undefined;
        const toggle = root.querySelector<HTMLButtonElement>('[data-focus-toggle]');
        toggle?.setAttribute('aria-label', 'Start focus timer');
        if (toggle) toggle.textContent = 'Start';
        return;
      }
      if (focusRemainingSeconds <= 0) focusRemainingSeconds = focusDurationMinutes * 60;
      focusTimerRunning = true;
      const startToggle = root.querySelector<HTMLButtonElement>('[data-focus-toggle]');
      startToggle?.setAttribute('aria-label', 'Pause focus timer');
      if (startToggle) startToggle.textContent = 'Pause';
      focusTimerInterval = window.setInterval(() => {
        focusRemainingSeconds = Math.max(0, focusRemainingSeconds - 1);
        const time = root.querySelector<HTMLElement>('[data-focus-time]');
        const ring = root.querySelector<SVGCircleElement>('[data-focus-ring]');
        const toggle = root.querySelector<HTMLButtonElement>('[data-focus-toggle]');
        const reset = root.querySelector<HTMLButtonElement>('[data-focus-reset]');
        const total = focusDurationMinutes * 60;
        const circumference = 2 * Math.PI * 48;
        const elapsedRatio = 1 - focusRemainingSeconds / total;
        if (time) time.textContent = `${String(Math.floor(focusRemainingSeconds / 60)).padStart(2, '0')}:${String(focusRemainingSeconds % 60).padStart(2, '0')}`;
        if (ring) {
          ring.style.strokeDashoffset = String(circumference * (1 - focusRemainingSeconds / total));
          ring.style.setProperty('--focus-glow-radius', `${4 + elapsedRatio * 12}px`);
          ring.style.setProperty('--focus-glow-strength', `${Math.round(30 + elapsedRatio * 48)}%`);
        }
        if (reset) reset.disabled = focusRemainingSeconds === total;
        if (focusRemainingSeconds === 0) {
          focusTimerRunning = false;
          if (focusTimerInterval !== undefined) window.clearInterval(focusTimerInterval);
          focusTimerInterval = undefined;
        }
        if (toggle && !focusTimerRunning) {
          toggle.textContent = 'Start';
          toggle.setAttribute('aria-label', 'Start focus timer');
        }
      }, 1000);
    });
    root.querySelectorAll<HTMLButtonElement>('[data-focus-adjust]').forEach((button) => button.addEventListener('click', () => {
      if (focusTimerRunning) return;
      focusDurationMinutes = Math.max(5, Math.min(90, focusDurationMinutes + Number(button.dataset.focusAdjust)));
      focusRemainingSeconds = focusDurationMinutes * 60;
      const time = root.querySelector<HTMLElement>('[data-focus-time]');
      const duration = root.querySelector<HTMLElement>('.goal-focus-adjust span');
      const ring = root.querySelector<SVGCircleElement>('[data-focus-ring]');
      const reset = root.querySelector<HTMLButtonElement>('[data-focus-reset]');
      if (time) time.textContent = `${String(focusDurationMinutes).padStart(2, '0')}:00`;
      if (duration) duration.textContent = `${focusDurationMinutes} min`;
      if (ring) {
        const circumference = 2 * Math.PI * 48;
        ring.style.strokeDasharray = String(circumference);
        ring.style.strokeDashoffset = '0';
        ring.style.setProperty('--focus-glow-radius', '4px');
        ring.style.setProperty('--focus-glow-strength', '30%');
      }
      if (reset) reset.disabled = true;
    }));
    root.querySelector<HTMLButtonElement>('[data-focus-reset]')?.addEventListener('click', () => {
      focusTimerRunning = false;
      if (focusTimerInterval !== undefined) window.clearInterval(focusTimerInterval);
      focusTimerInterval = undefined;
      focusRemainingSeconds = focusDurationMinutes * 60;
      const time = root.querySelector<HTMLElement>('[data-focus-time]');
      const toggle = root.querySelector<HTMLButtonElement>('[data-focus-toggle]');
      const reset = root.querySelector<HTMLButtonElement>('[data-focus-reset]');
      const ring = root.querySelector<SVGCircleElement>('[data-focus-ring]');
      if (time) time.textContent = `${String(focusDurationMinutes).padStart(2, '0')}:00`;
      if (toggle) {
        toggle.textContent = 'Start';
        toggle.setAttribute('aria-label', 'Start focus timer');
      }
      if (reset) reset.disabled = true;
      if (ring) {
        ring.style.strokeDashoffset = '0';
        ring.style.setProperty('--focus-glow-radius', '4px');
        ring.style.setProperty('--focus-glow-strength', '30%');
      }
    });
    root.querySelectorAll<HTMLButtonElement>('[data-goal-calendar-shift]').forEach((button) => button.addEventListener('click', () => {
      const shift = Number(button.dataset.goalCalendarShift);
      goalCalendarMonth = new Date(goalCalendarMonth.getFullYear(), goalCalendarMonth.getMonth() + shift, 1);
      draw();
      root.querySelector<HTMLButtonElement>(`[data-goal-calendar-shift="${shift}"]`)?.focus();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-goal-calendar-day]').forEach((button) => button.addEventListener('click', () => {
      const [year, month, day] = (button.dataset.goalCalendarDay ?? '').split('-').map(Number);
      goalCalendarSelectedDate = new Date(year, month - 1, day);
      draw();
      const key = button.dataset.goalCalendarDay;
      if (key) root.querySelector<HTMLButtonElement>(`[data-goal-calendar-day="${key}"]`)?.focus();
    }));
    root.querySelector<HTMLElement>('.goal-calendar-grid')?.addEventListener('keydown', (event) => {
      const keySteps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
      const step = keySteps[event.key];
      const activeDay = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-goal-calendar-day]');
      if (step === undefined || !activeDay) return;
      event.preventDefault();
      const [year, month, day] = (activeDay.dataset.goalCalendarDay ?? '').split('-').map(Number);
      const next = new Date(year, month - 1, day + step);
      goalCalendarSelectedDate = next;
      goalCalendarMonth = new Date(next.getFullYear(), next.getMonth(), 1);
      const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
      draw();
      root.querySelector<HTMLButtonElement>(`[data-goal-calendar-day="${key}"]`)?.focus();
    });
    root.querySelector<HTMLButtonElement>('[data-goal-calendar-today]')?.addEventListener('click', () => {
      goalCalendarSelectedDate = new Date();
      goalCalendarMonth = new Date(goalCalendarSelectedDate.getFullYear(), goalCalendarSelectedDate.getMonth(), 1);
      draw();
      const key = `${goalCalendarSelectedDate.getFullYear()}-${String(goalCalendarSelectedDate.getMonth() + 1).padStart(2, '0')}-${String(goalCalendarSelectedDate.getDate()).padStart(2, '0')}`;
      root.querySelector<HTMLButtonElement>(`[data-goal-calendar-day="${key}"]`)?.focus();
    });

    root.querySelector<HTMLButtonElement>('[data-settings-toggle]')?.addEventListener('click', () => { settingsOpen = !settingsOpen; profileMenuOpen = false; weekStartOpen = false; draw(); });
    root.querySelector<HTMLButtonElement>('[data-smooth-cursor-toggle]')?.addEventListener('click', () => {
      if (!smoothCursor) return;
      smoothCursor.setEnabled(!smoothCursor.isEnabled());
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-settings-close]')?.addEventListener('click', () => { settingsOpen = false; weekStartOpen = false; draw(); });
    root.querySelector<HTMLButtonElement>('[data-profile-toggle]')?.addEventListener('click', () => {
      profileMenuOpen = !profileMenuOpen;
      settingsOpen = false;
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-profile-close]')?.addEventListener('click', () => {
      profileMenuOpen = false;
      draw();
      root.querySelector<HTMLButtonElement>('[data-profile-toggle]')?.focus();
    });
    root.querySelector<HTMLInputElement>('[data-profile-name]')?.addEventListener('change', (event) => {
      const input = event.currentTarget as HTMLInputElement;
      preferences.name = input.value.trim().slice(0, 32) || preferences.name;
      input.value = preferences.name;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      const initial = preferences.name.trim().charAt(0).toUpperCase() || 'V';
      const profileButton = root.querySelector<HTMLButtonElement>('[data-profile-toggle]');
      const profileSummary = root.querySelector<HTMLElement>('.profile-menu-identity strong');
      const visibleInitial = root.querySelector<HTMLElement>('.profile-menu-avatar');
      if (profileButton && !preferences.avatarUrl) profileButton.textContent = initial;
      if (visibleInitial && !preferences.avatarUrl) visibleInitial.textContent = initial;
      if (profileSummary) profileSummary.textContent = preferences.name;
      const greeting = root.querySelector<HTMLElement>('.today-heading .eyebrow');
      if (greeting) greeting.textContent = `${greeting.textContent?.split('·')[0].trim()} · HELLO ${preferences.name.toLocaleUpperCase()}`;
    });
    root.querySelector<HTMLInputElement>('[data-profile-photo]')?.addEventListener('change', async (event) => {
      const input = event.currentTarget as HTMLInputElement;
      const file = input.files?.[0];
      if (!file || !accountUserId) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
        toastMessage = 'Choose a JPG, PNG, or WebP photo under 2 MB.';
        input.value = '';
        draw();
        return;
      }
      toastMessage = 'Uploading your profile photo…';
      draw();
      try {
        preferences.avatarUrl = await uploadAccountAvatar(accountUserId, file);
        toastMessage = 'Profile photo updated';
        saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      } catch (error) {
        toastMessage = error instanceof Error ? error.message : 'Could not upload that photo.';
      }
      profileMenuOpen = true;
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-remove-profile-photo]')?.addEventListener('click', async () => {
      if (!accountUserId || !preferences.avatarUrl) return;
      try {
        await removeAccountAvatar(accountUserId);
        delete preferences.avatarUrl;
        saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
        toastMessage = 'Profile photo removed';
      } catch (error) {
        toastMessage = error instanceof Error ? error.message : 'Could not remove that photo.';
      }
      profileMenuOpen = true;
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-sign-out]')?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('veltrio:signout-request', { detail: { switchAccount: false } }));
    });
    root.querySelector<HTMLButtonElement>('[data-switch-account]')?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('veltrio:signout-request', { detail: { switchAccount: true } }));
    });
    root.querySelector<HTMLButtonElement>('[data-delete-account]')?.addEventListener('click', async (event) => {
      // The global outside-click handler otherwise sees this opening click after
      // the confirmation is rendered and immediately dismisses the dialog.
      event.stopPropagation();
      const confirmed = await requestConfirmation(
        'Permanently delete your account?',
        'This deletes your Veltrio profile, habits, history, and profile photo, then signs you out. This cannot be undone.',
        'Delete account',
      );
      if (confirmed) {
        window.dispatchEvent(new CustomEvent('veltrio:delete-account-request', {
          detail: { accountUserId, hasAvatar: Boolean(preferences.avatarUrl) },
        }));
      }
    });
    root.querySelector<HTMLButtonElement>('[data-confirm-cancel]')?.addEventListener('click', () => settleConfirmation(false));
    root.querySelector<HTMLButtonElement>('[data-confirm-accept]')?.addEventListener('click', () => settleConfirmation(true));
    root.querySelector<HTMLElement>('[data-confirm-backdrop]')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget && pendingConfirmation) settleConfirmation(false);
    });
    root.querySelector<HTMLElement>('[data-confirm-backdrop]')?.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (pendingConfirmation && !pendingConfirmation.notice) settleConfirmation(false);
    });
    root.querySelector<HTMLButtonElement>('[data-week-start-toggle]')?.addEventListener('click', () => {
      const opening = !weekStartOpen;
      weekStartOpen = !weekStartOpen;
      draw();
      if (opening) root.querySelector<HTMLButtonElement>('[data-week-start].is-selected')?.focus();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-week-start]').forEach((button) => button.addEventListener('click', () => {
      preferences.weekStartsMonday = button.dataset.weekStart === 'monday';
      weekStartOpen = false;
      draw();
      root.querySelector<HTMLButtonElement>('[data-week-start-toggle]')?.focus();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-week-start]').forEach((button) => button.addEventListener('keydown', (event) => {
      const options = [...root.querySelectorAll<HTMLButtonElement>('[data-week-start]')];
      const index = options.indexOf(button);
      const nextIndex = event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? (index + 1) % options.length
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? (index - 1 + options.length) % options.length
          : event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : -1;
      if (nextIndex < 0) return;
      event.preventDefault();
      options[nextIndex]?.focus();
    }));
    root.querySelector<HTMLButtonElement>('[data-export-data]')?.addEventListener('click', () => downloadBackup({ version: 1, habits, logs, preferences, completionTimes, goals }));
    root.querySelector<HTMLInputElement>('[data-import-data]')?.addEventListener('change', async (event) => {
      const fileInput = event.currentTarget as HTMLInputElement;
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const inspection = inspectAppData(await file.text());
        fileInput.value = '';
        if (!inspection.valid || !inspection.data) {
          await requestConfirmation(
            'Backup check failed',
            'Veltrio found data that does not fit its backup format. Nothing was imported. Review the checks below and choose a compatible backup.',
            'Okay',
            true,
            inspection.checks,
          );
          return;
        }
        const storageLocation = accountUserId ? 'your Veltrio account' : 'this browser';
        const confirmed = await requestConfirmation(
          'Replace saved data?',
          `${file.name} passed the compatibility checks. Importing it replaces the habits, check-ins, goals, and preferences currently saved in ${storageLocation}. This cannot be undone.`,
          'Replace my data',
          false,
          inspection.checks,
        );
        if (!confirmed) return;
        const imported = inspection.data;
        habits = imported.habits;
        logs = imported.logs;
        completionTimes = imported.completionTimes ?? {};
        goals = imported.goals ?? [];
        preferences = imported.preferences;
        selectedHabitId = habits[0]?.id ?? null;
        habitDraft = habits[0] ? { ...habits[0], scheduleDays: [...habits[0].scheduleDays] } : createHabitDraft(selectedDate);
        settingsOpen = false;
        toastMessage = 'Backup imported';
        draw();
      } catch (error) {
        fileInput.value = '';
        await requestConfirmation(
          'Could not read this backup',
          error instanceof Error ? error.message : 'Veltrio could not read that file. Nothing was changed.',
          'Okay',
          true,
          [{ label: 'Backup file', state: 'failed', detail: 'The file could not be opened.' }],
        );
      }
    });
    root.querySelector<HTMLButtonElement>('[data-load-sample]')?.addEventListener('click', () => {
      habits = structuredClone(sampleHabits);
      logs = structuredClone(sampleLogs);
      completionTimes = {};
      preferences = { ...defaultPreferences };
      selectedDate = TODAY;
      selectedHabitId = habits[0]?.id ?? null;
      habitDraft = habits[0] ? { ...habits[0], scheduleDays: [...habits[0].scheduleDays] } : createHabitDraft(TODAY);
      settingsOpen = false;
      toastMessage = 'Sample year loaded';
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-reset-data]')?.addEventListener('click', async (event) => {
      event.stopPropagation();
      const storageLocation = accountEmail ? 'your Veltrio account' : 'this browser';
      if (!await requestConfirmation('Start fresh?', `This clears all habits and check-ins saved in ${storageLocation}.`, 'Start fresh')) return;
      habits = [];
      logs = {};
      completionTimes = {};
      preferences = { ...defaultPreferences };
      selectedHabitId = null;
      creatingHabit = true;
      habitDraft = createHabitDraft(selectedDate);
      settingsOpen = false;
      toastMessage = 'Started fresh';
      draw();
    });

    root.querySelectorAll<HTMLButtonElement>('[data-date]').forEach((button) => {
      button.addEventListener('click', () => {
        const date = button.dataset.date as DateKey | undefined;
        if (date) {
          selectedDate = date;
          toastMessage = '';
          draw();
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-date-shift]').forEach((button) => {
      button.addEventListener('click', () => {
        selectedDate = addDays(selectedDate, Number(button.dataset.dateShift ?? 0));
        toastMessage = '';
        draw();
      });
    });
    root.querySelector<HTMLButtonElement>('[data-jump-today]')?.addEventListener('click', () => {
      selectedDate = TODAY;
      toastMessage = '';
      draw();
    });
    root.querySelector<HTMLElement>('.date-strip')?.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const control = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-date-shift]');
      const amount = control ? Number(control.dataset.dateShift) : event.key === 'ArrowLeft' ? -1 : 1;
      const nextDate = addDays(selectedDate, amount);
      if (nextDate > TODAY) return;
      selectedDate = nextDate;
      toastMessage = '';
      draw();
      window.requestAnimationFrame(() => root.querySelector<HTMLButtonElement>(`[data-date="${selectedDate}"]`)?.focus());
    });

    root.querySelector<HTMLButtonElement>('[data-year-selector-toggle]')?.addEventListener('click', () => {
      yearSelectorOpen = !yearSelectorOpen;
      draw();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-year-shift]').forEach((button) => button.addEventListener('click', () => {
      if (yearSelection.mode !== 'year') return;
      const shift = Number(button.dataset.yearShift);
      const minYear = Number(button.dataset.yearMin);
      const maxYear = Number(button.dataset.yearMax);
      const year = Math.max(minYear, Math.min(maxYear, yearSelection.year + shift));
      yearSelection = { mode: 'year', year };
      yearSelectorOpen = false;
      revealDay = undefined;
      draw();
    }));
    root.querySelector<HTMLButtonElement>('[data-year-apply]')?.addEventListener('click', () => {
      const year = Number(root.querySelector<HTMLSelectElement>('[data-year-single]')?.value);
      if (Number.isFinite(year)) yearSelection = { mode: 'year', year };
      yearSelectorOpen = false;
      revealDay = undefined;
      draw();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-year-filter]').forEach((button) => button.addEventListener('click', () => {
      yearFilterId = button.dataset.yearFilter === 'all' ? null : button.dataset.yearFilter ?? null;
      draw();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-year-date]').forEach((button) => {
      button.addEventListener('click', () => {
        selectedDate = button.dataset.yearDate as DateKey;
        switchView('today');
      });
      button.addEventListener('keydown', (event) => {
        const amount = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' ? -7 : event.key === 'ArrowDown' ? 7 : 0;
        if (!amount) return;
        const date = button.dataset.yearDate as DateKey | undefined;
        if (!date) return;
        const nextDate = addDays(date, amount);
        const nextButton = root.querySelector<HTMLButtonElement>(`[data-year-date="${nextDate}"]:not(:disabled)`);
        if (!nextButton) return;
        event.preventDefault();
        nextButton.focus();
      });
    });
    root.querySelector<HTMLButtonElement>('[data-replay-year]')?.addEventListener('click', () => {
      if (replayTimer !== undefined) {
        window.clearInterval(replayTimer);
        replayTimer = undefined;
        draw();
        return;
      }
      startYearReplay();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-period]').forEach((button) => button.addEventListener('click', () => {
      insightsPeriod = button.dataset.period as Period;
      draw();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-insight-habit]').forEach((button) => button.addEventListener('click', () => {
      insightsFilterId = button.dataset.insightHabit === insightsFilterId ? null : button.dataset.insightHabit ?? null;
      draw();
    }));
    root.querySelector<HTMLButtonElement>('[data-clear-insight]')?.addEventListener('click', () => { insightsFilterId = null; draw(); });

    root.querySelectorAll<HTMLButtonElement>('[data-goal-select]').forEach((button) => button.addEventListener('click', () => {
      selectedGoalId = button.dataset.goalSelect ?? null;
      goalEditorOpen = false;
      draw();
    }));
    root.querySelectorAll<HTMLSelectElement>('[data-goal-color]').forEach((input) => input.addEventListener('change', () => {
      const goal = goals.find((item) => item.id === input.dataset.goalColor);
      if (!goal) return;
      const editor = root.querySelector<HTMLFormElement>(`[data-goal-card="${CSS.escape(goal.id)}"] [data-goal-editor]`);
      if (editor) {
        goal.title = editor.querySelector<HTMLInputElement>('[name="title"]')?.value ?? '';
        goal.description = editor.querySelector<HTMLTextAreaElement>('[name="description"]')?.value ?? '';
      }
      goal.color = input.value;
      draw();
      const restoredEditor = root.querySelector<HTMLFormElement>('[data-goal-editor]');
      if (restoredEditor) {
        const title = restoredEditor.querySelector<HTMLInputElement>('[name="title"]');
        title?.focus();
        title?.setSelectionRange(title.value.length, title.value.length);
      }
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-goal-new]').forEach((button) => button.addEventListener('click', () => {
      const type = activeGoalType;
      const goal: Goal = { id: crypto.randomUUID(), title: '', description: '', type, completed: false, createdOn: TODAY, progress: 0, progressTarget: 1, color: '#b7f33a' };
      if (type === 'quick') goals.unshift(goal);
      else goals.push(goal);
      selectedGoalId = goal.id;
      goalEditorOpen = true;
      draw();
      root.querySelector<HTMLInputElement>('[data-goal-editor] [name="title"]')?.focus();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-goal-edit]').forEach((button) => button.addEventListener('click', (event) => {
      event.stopPropagation();
      selectedGoalId = button.dataset.goalEdit ?? selectedGoalId;
      goalEditorOpen = true;
      goalMenuId = null;
      goalDetailsId = null;
      draw();
      root.querySelector<HTMLInputElement>('[data-goal-editor] [name="title"]')?.focus();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-goal-menu]').forEach((button) => button.addEventListener('click', (event) => {
      event.stopPropagation();
      goalMenuId = goalMenuId === button.dataset.goalMenu ? null : button.dataset.goalMenu ?? null;
      goalDetailsId = null;
      draw();
      root.querySelector<HTMLButtonElement>(`[data-goal-menu="${CSS.escape(goalMenuId ?? '')}"]`)?.focus();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-goal-details]').forEach((button) => button.addEventListener('click', (event) => {
      event.stopPropagation();
      goalDetailsId = button.dataset.goalDetails ?? null;
      goalMenuId = null;
      draw();
    }));
    root.querySelector<HTMLButtonElement>('[data-goal-details-close]')?.addEventListener('click', () => {
      const cardId = goalDetailsId;
      goalDetailsId = null;
      goalMenuId = null;
      draw();
      if (cardId) root.querySelector<HTMLButtonElement>(`[data-goal-menu="${CSS.escape(cardId)}"]`)?.focus();
    });
    root.querySelector<HTMLButtonElement>('[data-goal-cancel]')?.addEventListener('click', () => {
      const selected = goals.find((goal) => goal.id === selectedGoalId);
      if (selected && !selected.title) goals = goals.filter((goal) => goal.id !== selected.id);
      goalEditorOpen = false;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    });
    root.querySelector<HTMLFormElement>('[data-goal-editor]')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const goal = goals.find((item) => item.id === selectedGoalId);
      const form = event.currentTarget as HTMLFormElement;
      const fields = new FormData(form);
      const title = String(fields.get('title') ?? '').trim();
      if (!goal || !title) return;
      const isNewQuickGoal = goal.type === 'quick' && !goal.title;
      goal.title = title;
      goal.description = String(fields.get('description') ?? '').trim();
      const progressTarget = Number(fields.get('progressTarget'));
      goal.progressTarget = Number.isFinite(progressTarget) && progressTarget > 0 ? Math.floor(progressTarget) : 1;
      goal.progress = Math.min(goal.progress ?? 0, goal.progressTarget);
      const targetDate = String(fields.get('targetDate') ?? '');
      if (targetDate) goal.targetDate = targetDate;
      else delete goal.targetDate;
      goalEditorOpen = false;
      if (isNewQuickGoal) quickGoalArrivalId = goal.id;
      toastMessage = isNewQuickGoal ? 'Goal created' : 'Goal saved';
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
      if (isNewQuickGoal) {
        if (quickGoalArrivalTimer !== undefined) window.clearTimeout(quickGoalArrivalTimer);
        quickGoalArrivalTimer = window.setTimeout(() => {
          quickGoalArrivalTimer = undefined;
          animateQuickGoalReorder(() => { quickGoalArrivalId = null; });
        }, 900);
      }
    });
    root.querySelector<HTMLFormElement>('[data-goal-editor]')?.addEventListener('input', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
      const form = target.form;
      if (!form) return;
      const title = String(new FormData(form).get('title') ?? '').trim();
      const description = String(new FormData(form).get('description') ?? '').trim();
      const progressTarget = Math.max(1, Number(new FormData(form).get('progressTarget')) || 1);
      const previewTitle = root.querySelector<HTMLElement>('[data-goal-preview-title]');
      const previewDescription = root.querySelector<HTMLElement>('[data-goal-preview-description]');
      const previewProgress = root.querySelector<HTMLElement>('[data-goal-preview-progress]');
      const previewTarget = root.querySelector<HTMLElement>('[data-goal-preview-target]');
      const goal = goals.find((item) => item.id === selectedGoalId);
      const value = Math.min(goal?.progress ?? 0, progressTarget);
      if (previewTitle) previewTitle.textContent = title || 'Your goal';
      if (previewDescription) previewDescription.textContent = description || 'Your description will appear here.';
      if (previewProgress) previewProgress.style.width = `${Math.round(value / progressTarget * 100)}%`;
      if (previewTarget) previewTarget.textContent = activeGoalType === 'quick' ? (goal?.completed ? 'Completed' : 'Not done yet') : `${value} / ${progressTarget}`;
    });
    root.querySelector<HTMLButtonElement>('[data-goal-delete]')?.addEventListener('click', () => {
      goals = goals.filter((goal) => goal.id !== selectedGoalId);
      selectedGoalId = goals.find((goal) => goal.type === activeGoalType)?.id ?? null;
      goalEditorOpen = false;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-goal-progress]').forEach((button) => button.addEventListener('click', () => {
      const goal = goals.find((item) => item.id === selectedGoalId);
      if (!goal) return;
      goal.progress = Math.max(0, Math.min(goal.progressTarget ?? 1, (goal.progress ?? 0) + Number(button.dataset.goalProgress)));
      goal.completed = goal.progress >= (goal.progressTarget ?? 1);
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-goal-card-progress]').forEach((button) => button.addEventListener('click', (event) => {
      event.stopPropagation();
      const goal = goals.find((item) => item.id === (button.dataset.goalCardProgress || selectedGoalId));
      if (!goal) return;
      if (goal.type === 'quick') {
        if (goal.completed) {
          goal.completed = false;
          goal.completedAt = undefined;
          pendingQuickGoalMoves.delete(goal.id);
          const pendingTimer = quickGoalMoveTimers.get(goal.id);
          if (pendingTimer !== undefined) window.clearTimeout(pendingTimer);
          quickGoalMoveTimers.delete(goal.id);
        } else {
          goal.completed = true;
          goal.completedAt = new Date().toISOString();
          pendingQuickGoalMoves.add(goal.id);
          const previousTimer = quickGoalMoveTimers.get(goal.id);
          if (previousTimer !== undefined) window.clearTimeout(previousTimer);
          const timer = window.setTimeout(() => {
            quickGoalMoveTimers.delete(goal.id);
            if (!goal.completed) return;
            pendingQuickGoalMoves.delete(goal.id);
            animateQuickGoalReorder();
          }, 760 + 1000);
          quickGoalMoveTimers.set(goal.id, timer);
        }
      }
      else {
        goal.progress = Math.min(goal.progressTarget ?? 1, (goal.progress ?? 0) + 1);
        goal.completed = goal.progress >= (goal.progressTarget ?? 1);
        goal.completedAt = goal.completed ? new Date().toISOString() : undefined;
      }
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    }));

    const handleHabitAction = (button: HTMLButtonElement, longPressConfirmed = false, quiet = false): void => {
        const habitId = button.dataset.habitId;
        const action = button.dataset.action;
        const habit = habits.find((item) => item.id === habitId);
        if (!habit || !action) return;
        const previousValue = logs[selectedDate]?.[habit.id];
        const previousCompletedAt = completionTimes[selectedDate]?.[habit.id];
        logs[selectedDate] ??= {};
        const wasComplete = progressOn(habit, logs, selectedDate).complete;
        if (action === 'toggle' && wasComplete && !longPressConfirmed) {
          toastMessage = `Long press to mark ${habit.name} not done`;
          undoAction = null;
          draw();
          return;
        }
        const current = progressOn(habit, logs, selectedDate).value;
        if (action === 'toggle') logs[selectedDate][habit.id] = current >= habit.target ? 0 : habit.target;
        if (action === 'increment' || action === 'minute') logs[selectedDate][habit.id] = current + 1;
        if (action === 'decrement') logs[selectedDate][habit.id] = Math.max(0, current - 1);
        const nextSummary = dailySummary(habits, logs, selectedDate);
        const isComplete = progressOn(habit, logs, selectedDate).complete;
        setCompletionTime(completionTimes, selectedDate, habit.id, isComplete ? formatCompletionTime() : undefined);
        if (!wasComplete && isComplete) navigator.vibrate?.(14);
        if (!quiet) {
          toastMessage = isComplete && !wasComplete
            ? nextSummary.perfect ? 'Perfect day!' : `Marked ${habit.name} done`
            : wasComplete && !isComplete ? `Marked ${habit.name} not done` : 'Progress updated';
        }
        undoAction = previousValue === logs[selectedDate][habit.id]
          ? null
          : { habitId: habit.id, date: selectedDate, ...(previousValue === undefined ? {} : { previousValue }), ...(previousCompletedAt === undefined ? {} : { previousCompletedAt }), perfect: nextSummary.perfect && !wasComplete && isComplete };
        draw();
    };

    root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
      if (!button.classList.contains('quantity-increment')) {
        button.addEventListener('click', () => handleHabitAction(button));
        return;
      }

      const habitId = button.dataset.habitId;
      let holdTimer: number | undefined;
      let repeatTimer: number | undefined;
      let activePointerId: number | undefined;
      let repeated = false;
      let repeatCount = 0;
      const stopHold = (preserveClickGuard: boolean): void => {
        if (holdTimer !== undefined) window.clearTimeout(holdTimer);
        if (repeatTimer !== undefined) window.clearTimeout(repeatTimer);
        holdTimer = undefined;
        repeatTimer = undefined;
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        window.removeEventListener('blur', onWindowBlur);
        activePointerId = undefined;
        if (repeated && preserveClickGuard && habitId) {
          suppressQuantityClickFor = habitId;
          if (suppressQuantityClickTimer !== undefined) window.clearTimeout(suppressQuantityClickTimer);
          suppressQuantityClickTimer = window.setTimeout(() => {
            if (suppressQuantityClickFor === habitId) suppressQuantityClickFor = undefined;
            suppressQuantityClickTimer = undefined;
          }, 500);
        } else if (!preserveClickGuard && suppressQuantityClickFor === habitId) {
          suppressQuantityClickFor = undefined;
        }
      };
      const onPointerUp = (event: PointerEvent): void => {
        if (event.pointerId === activePointerId) stopHold(true);
      };
      const onPointerCancel = (event: PointerEvent): void => {
        if (event.pointerId === activePointerId) stopHold(false);
      };
      const onWindowBlur = (): void => stopHold(false);

      button.addEventListener('click', (event) => {
        if (suppressQuantityClickFor === habitId) {
          event.preventDefault();
          event.stopImmediatePropagation();
          suppressQuantityClickFor = undefined;
          if (suppressQuantityClickTimer !== undefined) window.clearTimeout(suppressQuantityClickTimer);
          suppressQuantityClickTimer = undefined;
          return;
        }
        handleHabitAction(button);
      });
      button.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
        stopHold(false);
        if (suppressQuantityClickTimer !== undefined) window.clearTimeout(suppressQuantityClickTimer);
        suppressQuantityClickTimer = undefined;
        suppressQuantityClickFor = undefined;
        activePointerId = event.pointerId;
        repeated = false;
        repeatCount = 0;
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerCancel);
        window.addEventListener('blur', onWindowBlur);
        const repeat = (): void => {
          if (activePointerId === undefined) return;
          repeated = true;
          if (habitId) suppressQuantityClickFor = habitId;
          handleHabitAction(button, false, true);
          repeatCount += 1;
          repeatTimer = window.setTimeout(repeat, Math.max(65, 230 - repeatCount * 28));
        };
        holdTimer = window.setTimeout(() => {
          holdTimer = undefined;
          repeat();
        }, 400);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.complete-button.is-checked').forEach((button) => {
      const clearPress = (): void => {
        if (uncheckPressTimer !== undefined) window.clearTimeout(uncheckPressTimer);
        uncheckPressTimer = undefined;
      };
      button.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        clearPress();
        button.setPointerCapture(event.pointerId);
        uncheckPressTimer = window.setTimeout(() => {
          uncheckPressTimer = undefined;
          if (button.isConnected) handleHabitAction(button, true);
        }, 600);
      });
      button.addEventListener('pointerup', clearPress);
      button.addEventListener('pointercancel', clearPress);
    });

    root.querySelectorAll<HTMLElement>('.habit-card--check[data-habit-card], .habit-card--minutes[data-habit-card]').forEach((card) => {
      const complete = (): void => card.querySelector<HTMLButtonElement>('[data-action="toggle"]')?.click();
      card.addEventListener('click', (event) => {
        if ((event.target as HTMLElement).closest('button')) return;
        complete();
      });
      card.addEventListener('keydown', (event) => {
        if (event.target !== card || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        complete();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-habit-select]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.habitSelect;
        const habit = habits.find((item) => item.id === id);
        if (!habit) return;
        creatingHabit = false;
        selectedHabitId = habit.id;
        habitDraft = { ...habit, scheduleDays: [...habit.scheduleDays] };
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-habit-pause]').forEach((button) => {
      button.addEventListener('click', () => {
        const habit = habits.find((item) => item.id === button.dataset.habitPause);
        if (!habit) return;
        const periods = [...(habit.pausePeriods ?? [])];
        const openIndex = periods.findIndex((period) => !period.end);
        if (openIndex >= 0) {
          if (periods[openIndex].start >= selectedDate) periods.splice(openIndex, 1);
          else periods[openIndex] = { ...periods[openIndex], end: addDays(selectedDate, -1) };
          toastMessage = `${habit.name} resumed`;
        } else {
          periods.push({ start: selectedDate });
          toastMessage = `${habit.name} paused`;
        }
        habit.pausePeriods = periods;
        habitDraft = { ...habit, scheduleDays: [...habit.scheduleDays], pausePeriods: [...periods] };
        saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
        draw();
      });
    });


    root.querySelectorAll<HTMLButtonElement>('[data-new-habit]').forEach((button) => {
      button.addEventListener('click', () => {
        const openedFromHabitsView = activeView === 'habits';
        creatingHabit = true;
        selectedHabitId = null;
        habitDraft = createHabitDraft(selectedDate);
        const preferredColor = ['coral', 'yellow', 'lime', 'mint', 'blue', 'violet', 'pink', 'warm white']
          .find((color) => !habits.some((habit) => !habit.archived && habit.colorName === color));
        if (preferredColor) {
          habitDraft.colorName = preferredColor;
          habitDraft.color = `var(--color-${preferredColor.replace(' ', '-')})`;
        }
        toastMessage = '';
        // The Habits page has its own editor. Keep its creation state there;
        // Today continues to use the shared modal flow.
        habitModalOpen = !openedFromHabitsView;
        habitModalOpeningAnimation = !openedFromHabitsView;
        draw();
        root.querySelector<HTMLInputElement>(openedFromHabitsView ? '.view-stage [data-habit-name]' : '.habit-editor-overlay [data-habit-name]')?.focus();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-empty-idea]').forEach((button) => {
      button.addEventListener('click', () => {
        const name = button.dataset.emptyIdea ?? '';
        const starter = name === 'Drink a glass of water'
          ? { icon: 'droplets', colorName: 'blue', type: 'check' as const, target: 1, unit: undefined }
          : name === 'Stretch for five minutes'
            ? { icon: 'sparkles', colorName: 'lime', type: 'minutes' as const, target: 5, unit: 'min' }
            : { icon: 'book-open', colorName: 'warm white', type: 'count' as const, target: 5, unit: 'pages' };
        creatingHabit = true;
        selectedHabitId = null;
        habitDraft = {
          ...createHabitDraft(selectedDate),
          name,
          icon: starter.icon,
          colorName: starter.colorName,
          color: `var(--color-${starter.colorName.replace(' ', '-')})`,
          type: starter.type,
          target: starter.target,
          unit: starter.unit,
        };
        habitModalOpen = activeView !== 'habits';
        habitModalOpeningAnimation = habitModalOpen;
        profileMenuOpen = false;
        settingsOpen = false;
        toastMessage = '';
        draw();
        root.querySelector<HTMLInputElement>(activeView === 'habits' ? '.view-stage [data-habit-name]' : '.habit-editor-overlay [data-habit-name]')?.focus();
      });
    });

    root.querySelector<HTMLButtonElement>('[data-habit-modal-close]')?.addEventListener('click', () => {
      habitModalOpen = false;
      draw();
    });
    root.querySelector<HTMLElement>('[data-habit-modal-backdrop]')?.addEventListener('click', (event) => {
      if (event.target !== event.currentTarget) return;
      habitModalOpen = false;
      draw();
    });

    root.querySelector<HTMLInputElement>('[data-habit-name]')?.addEventListener('input', (event) => {
      const input = event.currentTarget as HTMLInputElement;
      habitDraft.name = input.value;
      const preview = root.querySelector<HTMLElement>('.editor-preview-title');
      if (preview) preview.textContent = input.value || 'New habit';
      const selected = habits.find((habit) => habit.id === selectedHabitId);
      const saveButton = root.querySelector<HTMLButtonElement>('[data-habit-form] .add-habit-button');
      const duplicate = habits.some((habit) => habit.id !== habitDraft.id && normalizeName(habit.name) === normalizeName(input.value));
      const duplicateHint = root.querySelector<HTMLElement>('[data-name-error]');
      if (duplicateHint) duplicateHint.hidden = !duplicate;
      if (saveButton) saveButton.disabled = duplicate || (!creatingHabit && !!selected && !hasHabitDraftChanges(habitDraft, selected));
    });

    root.querySelector<HTMLInputElement>('[data-count-unit]')?.addEventListener('input', (event) => {
      const input = event.currentTarget as HTMLInputElement;
      habitDraft.unit = input.value;
      const previewUnit = root.querySelector<HTMLElement>('[data-preview-unit]');
      if (previewUnit) previewUnit.textContent = input.value || 'times';
      const selected = habits.find((habit) => habit.id === selectedHabitId);
      const saveButton = root.querySelector<HTMLButtonElement>('[data-habit-form] .add-habit-button');
      if (saveButton) saveButton.disabled = !creatingHabit && !!selected && !hasHabitDraftChanges(habitDraft, selected);
    });

    root.querySelector<HTMLButtonElement>('[data-time-unit-toggle]')?.addEventListener('click', (event) => {
      const trigger = event.currentTarget as HTMLButtonElement;
      const menu = trigger.parentElement?.querySelector<HTMLElement>('.time-unit-menu');
      const isOpen = menu?.hidden === false;
      if (menu) menu.hidden = isOpen;
      trigger.setAttribute('aria-expanded', String(!isOpen));
    });

    root.querySelectorAll<HTMLButtonElement>('[data-time-unit-option]').forEach((button) => {
      button.addEventListener('click', () => {
        habitDraft.unit = button.dataset.timeUnitOption ?? 'min';
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-editor-type]').forEach((button) => {
      button.addEventListener('click', () => {
        habitDraft.type = button.dataset.editorType as HabitType;
        habitDraft.target = habitDraft.type === 'minutes' ? 10 : habitDraft.type === 'count' ? 8 : 1;
        habitDraft.unit = habitDraft.type === 'minutes' ? 'min' : habitDraft.type === 'count' ? 'times' : undefined;
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-target-step]').forEach((button) => {
      button.addEventListener('click', () => {
        const step = Number(button.dataset.targetStep ?? 0);
        const interval = habitDraft.type === 'minutes' && habitDraft.unit !== 'hr' ? 5 : 1;
        const minimum = habitDraft.type === 'minutes' && habitDraft.unit !== 'hr' ? 5 : 1;
        habitDraft.target = Math.max(minimum, habitDraft.target + step * interval);
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-editor-time]').forEach((button) => {
      button.addEventListener('click', () => {
        habitDraft.timeOfDay = button.dataset.editorTime as TimeOfDay;
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-editor-color]').forEach((button) => {
      button.addEventListener('click', () => {
        const name = button.dataset.editorColor ?? 'lime';
        habitDraft.colorName = name;
        habitDraft.color = `var(--color-${name.replace(' ', '-')})`;
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-editor-icon]').forEach((button) => {
      button.addEventListener('click', () => {
        const selectedIcon = button.dataset.editorIcon ?? 'sparkles';
        habitDraft.icon = selectedIcon;
        draw();
        [...root.querySelectorAll<HTMLButtonElement>('[data-editor-icon]')]
          .find((candidate) => candidate.dataset.editorIcon === selectedIcon)
          ?.focus();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-editor-day]').forEach((button) => {
      button.addEventListener('click', () => {
        const day = Number(button.dataset.editorDay) as Weekday;
        habitDraft.scheduleDays = habitDraft.scheduleDays.includes(day)
          ? habitDraft.scheduleDays.filter((item) => item !== day)
          : [...habitDraft.scheduleDays, day];
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-days-preset]').forEach((button) => {
      button.addEventListener('click', () => {
        const preset = button.dataset.daysPreset;
        habitDraft.scheduleDays = preset === 'weekdays'
          ? [1, 2, 3, 4, 5]
          : preset === 'weekends' ? [0, 6] : [0, 1, 2, 3, 4, 5, 6];
        draw();
      });
    });

    root.querySelector<HTMLFormElement>('[data-habit-form]')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const form = event.currentTarget as HTMLFormElement;
      const formData = new FormData(form);
      const name = String(formData.get('name') ?? '').trim();
      if (!name || habitDraft.scheduleDays.length === 0) {
        toastMessage = !name ? 'Add a name for your habit' : 'Choose at least one day';
        draw();
        return;
      }
      if (habits.some((item) => item.id !== habitDraft.id && normalizeName(item.name) === normalizeName(name))) {
        toastMessage = 'A habit with that name already exists';
        draw();
        return;
      }

      const previousHabit = habits.find((item) => item.id === habitDraft.id);
      const habit: Habit = {
        id: habitDraft.id ?? crypto.randomUUID(),
        name,
        icon: habitDraft.icon,
        color: habitDraft.color,
        colorName: habitDraft.colorName,
        scheduleDays: [...habitDraft.scheduleDays],
        timeOfDay: habitDraft.timeOfDay,
        type: habitDraft.type,
        target: habitDraft.target,
        unit: habitDraft.unit,
        createdOn: habitDraft.createdOn ?? selectedDate,
        settingsHistory: existingHabitSettings(previousHabit, habitDraft, TODAY),
      };

      const existingIndex = habits.findIndex((item) => item.id === habit.id);
      if (existingIndex >= 0) habits[existingIndex] = habit;
      else habits.push(habit);
      selectedHabitId = habit.id;
      creatingHabit = !habits.length;
      habitModalOpen = false;
      habitDraft = { ...habit, scheduleDays: [...habit.scheduleDays] };
      toastMessage = existingIndex >= 0 ? 'Habit saved' : 'Habit added';
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    });

    root.querySelectorAll<HTMLButtonElement>('[data-habit-sort]').forEach((button) => button.addEventListener('click', () => {
      const sort = button.dataset.habitSort as 'name' | 'rate' | 'streak';
      habitSort = sort;
      draw();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-habit-filter]').forEach((button) => button.addEventListener('click', () => {
      habitFilter = button.dataset.habitFilter as typeof habitFilter;
      draw();
    }));
    root.querySelector<HTMLInputElement>('[data-habit-search]')?.addEventListener('input', (event) => {
      habitSearch = (event.currentTarget as HTMLInputElement).value;
      const query = normalizeName(habitSearch);
      let matches = 0;
      root.querySelectorAll<HTMLElement>('.habit-row').forEach((row) => {
        const name = normalizeName(row.querySelector('.list-habit-name strong')?.textContent ?? '');
        row.hidden = !name.includes(query);
        if (!row.hidden) matches += 1;
      });
      const noMatches = root.querySelector<HTMLElement>('[data-search-empty]');
      if (noMatches) noMatches.hidden = !query || matches > 0;
    });
    root.querySelector<HTMLButtonElement>('[data-habit-delete]')?.addEventListener('click', async (event) => {
      event.stopPropagation();
      const habit = habits.find((item) => item.id === selectedHabitId);
      if (!habit || !await requestConfirmation('Delete this habit?', `“${habit.name}” and its check-ins will be deleted. This cannot be undone.`, 'Delete habit')) return;
      habits = habits.filter((item) => item.id !== habit.id);
      Object.values(logs).forEach((day) => { delete day[habit.id]; });
      Object.values(completionTimes).forEach((day) => { delete day[habit.id]; });
      selectedHabitId = habits[0]?.id ?? null;
      creatingHabit = !habits.length;
      habitDraft = habits[0] ? { ...habits[0], scheduleDays: [...habits[0].scheduleDays] } : createHabitDraft(TODAY);
      toastMessage = 'Habit deleted';
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-habit-archive]')?.addEventListener('click', () => {
      const habit = habits.find((item) => item.id === selectedHabitId);
      if (!habit) return;
      const periods = [...(habit.archivePeriods ?? [])];
      const openIndex = periods.findIndex((period) => !period.end);
      if (openIndex >= 0) {
        if (periods[openIndex].start >= TODAY) periods.splice(openIndex, 1);
        else periods[openIndex] = { ...periods[openIndex], end: addDays(TODAY, -1) };
        habit.archived = false;
      } else {
        periods.push({ start: TODAY });
        habit.archived = true;
      }
      habit.archivePeriods = periods;
      habitFilter = habit.archived ? 'archived' : 'active';
      habitDraft = { ...habit, scheduleDays: [...habit.scheduleDays] };
      toastMessage = habit.archived ? 'Habit archived' : 'Habit restored';
      saveAppData({ version: 1, habits, logs, preferences, completionTimes, goals });
      draw();
    });

    root.querySelectorAll<HTMLElement>('[data-habit-row]').forEach((row) => {
      row.addEventListener('dragstart', (event) => {
        draggedHabitId = row.dataset.habitRow ?? null;
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', draggedHabitId ?? '');
        }
      });
      row.addEventListener('dragover', (event) => {
        if (!draggedHabitId) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      });
      row.addEventListener('drop', (event) => {
        event.preventDefault();
        const targetId = row.dataset.habitRow;
        if (!draggedHabitId || !targetId || draggedHabitId === targetId) return;
        const from = habits.findIndex((habit) => habit.id === draggedHabitId);
        const to = habits.findIndex((habit) => habit.id === targetId);
        if (from < 0 || to < 0) return;
        const [moved] = habits.splice(from, 1);
        habits.splice(to, 0, moved);
        draggedHabitId = null;
        habitSort = 'manual';
        draw();
      });
      row.addEventListener('keydown', (event) => {
        if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
        const id = row.dataset.habitRow;
        const from = habits.findIndex((habit) => habit.id === id);
        const to = from + (event.key === 'ArrowUp' ? -1 : 1);
        if (from < 0 || to < 0 || to >= habits.length) return;
        event.preventDefault();
        const [moved] = habits.splice(from, 1);
        habits.splice(to, 0, moved);
        habitSort = 'manual';
        draw();
        root.querySelector<HTMLElement>(`[data-habit-row="${CSS.escape(id ?? '')}"]`)?.focus();
      });
    });

    root.querySelector<HTMLButtonElement>('.toast-close')?.addEventListener('click', () => {
      toastMessage = '';
      undoAction = null;
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-undo]')?.addEventListener('click', () => {
      if (!undoAction) return;
      logs[undoAction.date] ??= {};
      if (undoAction.previousValue === undefined) delete logs[undoAction.date][undoAction.habitId];
      else logs[undoAction.date][undoAction.habitId] = undoAction.previousValue;
      setCompletionTime(completionTimes, undoAction.date, undoAction.habitId, undoAction.previousCompletedAt);
      if (Object.keys(logs[undoAction.date]).length === 0) delete logs[undoAction.date];
      undoAction = null;
      toastMessage = 'Change undone';
      draw();
    });
  };

  const startYearReplay = (): void => {
    if (replayTimer !== undefined) window.clearInterval(replayTimer);
    const year = yearSelection.mode === 'year' ? yearSelection.year : new Date().getFullYear();
    const yearStart = `${year}-01-01` as DateKey;
    const lastVisibleDate = year === new Date().getFullYear() ? TODAY : `${year}-12-31` as DateKey;
    const lastDay = Math.floor((new Date(lastVisibleDate).getTime() - new Date(yearStart).getTime()) / 86400000) + 1;
    revealDay = 0;
    replayTimer = window.setInterval(() => {
      revealDay = Math.min(lastDay, (revealDay ?? 0) + 8);
      if (revealDay >= lastDay) {
        window.clearInterval(replayTimer);
        replayTimer = undefined;
      }
      draw();
    }, 70);
    draw();
  };

  const switchView = (nextView: AppView): void => {
    if (nextView === activeView) return;
    if (activeView === 'year' && replayTimer !== undefined) {
      window.clearInterval(replayTimer);
      replayTimer = undefined;
      revealDay = undefined;
    }
    activeView = nextView;
    draw();
  };

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && habitModalOpen) {
      habitModalOpen = false;
      draw();
      return;
    }
    if (event.key === 'Escape' && weekStartOpen) {
      weekStartOpen = false;
      draw();
      root.querySelector<HTMLButtonElement>('[data-week-start-toggle]')?.focus();
      return;
    }
    if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey) && !event.altKey) {
      event.preventDefault();
      habitSearchOpen = true;
      if (activeView !== 'habits') switchView('habits');
      else draw();
      root.querySelector<HTMLInputElement>('[data-habit-search]')?.focus();
      return;
    }
    const target = event.target;
    const isEditing = target instanceof HTMLElement
      && (target.matches('input, textarea, select, [contenteditable="true"]') || target.closest('[contenteditable="true"]'));
    if (isEditing || event.altKey || event.ctrlKey || event.metaKey) return;

    const shortcuts: Record<string, AppView> = { '1': 'today', '2': 'habits', '3': 'year', '4': 'insights' };
    const nextView = shortcuts[event.key];
    if (nextView) {
      event.preventDefault();
      switchView(nextView);
      root.querySelector<HTMLButtonElement>(`[data-view="${nextView}"]`)?.focus();
      return;
    }

    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const controls = [...root.querySelectorAll<HTMLElement>(
      '.view-stage button:not(:disabled), .view-stage a[href], .view-stage [tabindex]:not([tabindex="-1"])',
    )].filter((control) => control.getClientRects().length > 0);
    if (controls.length === 0) return;

    const active = document.activeElement as HTMLElement | null;
    let current = controls.includes(active as HTMLElement) ? active as HTMLElement : null;
    if (!current && activeView === 'today') {
      current = root.querySelector<HTMLElement>('.date-item.selected');
    }
    if (!current) current = controls[0];

    const origin = current.getBoundingClientRect();
    const originX = origin.left + origin.width / 2;
    const originY = origin.top + origin.height / 2;
    const direction = event.key;
    const candidates = controls.filter((control) => control !== current).map((control) => {
      const rect = control.getBoundingClientRect();
      const dx = rect.left + rect.width / 2 - originX;
      const dy = rect.top + rect.height / 2 - originY;
      const primary = direction === 'ArrowLeft' ? -dx : direction === 'ArrowRight' ? dx : direction === 'ArrowUp' ? -dy : dy;
      const secondary = direction === 'ArrowLeft' || direction === 'ArrowRight' ? Math.abs(dy) : Math.abs(dx);
      return { control, primary, secondary };
    }).filter((candidate) => candidate.primary > 0);

    if (candidates.length === 0) return;
    candidates.sort((a, b) => (a.primary + a.secondary * 1.35) - (b.primary + b.secondary * 1.35));
    event.preventDefault();
    candidates[0].control.focus();
  });

  function requestConfirmation(title: string, message: string, confirmLabel = 'Continue', notice = false, checks?: AppDataCheck[], focusCancel = false): Promise<boolean> {
    return new Promise((resolve) => {
      pendingConfirmation = { title, message, confirmLabel, notice, checks, focusCancel, resolve };
      draw();
      queueMicrotask(() => root.querySelector<HTMLButtonElement>(pendingConfirmation?.focusCancel ? '[data-confirm-cancel]' : '[data-confirm-accept]')?.focus());
    });
  }
  function settleConfirmation(confirmed: boolean): void {
    const current = pendingConfirmation;
    if (!current) return;
    pendingConfirmation = null;
    current.resolve(confirmed);
    draw();
  }

  const closePopupsOnOutsideClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    let shouldRedraw = false;

    const roadmapTip = root.querySelector<HTMLDetailsElement>('.roadmap-tip[open]');
    if (roadmapTip && !roadmapTip.contains(target)) roadmapTip.open = false;

    if (profileMenuOpen && !target.closest('.profile-menu') && !target.closest('[data-profile-toggle]')) {
      profileMenuOpen = false;
      shouldRedraw = true;
    }
    if (settingsOpen && !target.closest('.settings-popover') && !target.closest('[data-settings-toggle]')) {
      settingsOpen = false;
      weekStartOpen = false;
      shouldRedraw = true;
    } else if (weekStartOpen && !target.closest('.week-select')) {
      weekStartOpen = false;
      shouldRedraw = true;
    }
    if (yearSelectorOpen && !target.closest('.year-selector')) {
      yearSelectorOpen = false;
      shouldRedraw = true;
    }
    root.querySelectorAll<HTMLElement>('.time-unit-picker').forEach((picker) => {
      if (target.closest('.time-unit-picker') || picker.querySelector<HTMLElement>('.time-unit-menu')?.hidden !== false) return;
      const menu = picker.querySelector<HTMLElement>('.time-unit-menu');
      const trigger = picker.querySelector<HTMLButtonElement>('[data-time-unit-toggle]');
      if (menu) menu.hidden = true;
      trigger?.setAttribute('aria-expanded', 'false');
    });
    if (pendingConfirmation && !target.closest('.veltrio-confirm-dialog')) {
      const current = pendingConfirmation;
      pendingConfirmation = null;
      current.resolve(false);
      shouldRedraw = true;
    }
    if (shouldRedraw) draw();
  };
  document.addEventListener('click', closePopupsOnOutsideClick);

  window.addEventListener('veltrio:notice', (event) => {
    const detail = (event as CustomEvent<{ title?: string; message?: string }>).detail;
    void requestConfirmation(detail?.title ?? 'A note from Veltrio', detail?.message ?? 'Something needs your attention.', 'Okay', true);
  });
  window.addEventListener('veltrio:cloud-save-error', () => {
    toastMessage = 'Your changes could not sync. Check your connection and try again.';
    draw();
  });
  window.addEventListener('veltrio:app-teardown', () => {
    if (pendingConfirmation) settleConfirmation(false);
    document.removeEventListener('click', closePopupsOnOutsideClick);
  }, { once: true });
  draw();
}

function formatCompletionTime(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}

function setCompletionTime(times: Record<string, Record<string, string>>, date: DateKey, habitId: string, value: string | undefined): void {
  if (!value) {
    delete times[date]?.[habitId];
    if (times[date] && Object.keys(times[date]).length === 0) delete times[date];
    return;
  }
  times[date] ??= {};
  times[date][habitId] = value;
}

function migrateHabitSettingsHistory(habit: Habit): Habit {
  const archivePeriods = habit.archivePeriods ?? (habit.archived ? [{ start: TODAY }] : []);
  if (habit.settingsHistory?.length) return { ...habit, archivePeriods };
  const original = sampleHabits.find((sample) => sample.id === habit.id);
  const first = original && original.createdOn <= habit.createdOn ? original : habit;
  const history: NonNullable<Habit['settingsHistory']> = [{
    effectiveFrom: habit.createdOn,
    target: first.target,
    scheduleDays: [...first.scheduleDays],
  }];
  if (habit.target !== first.target || [...habit.scheduleDays].sort().join(',') !== [...first.scheduleDays].sort().join(',')) {
    history.push({ effectiveFrom: TODAY, target: habit.target, scheduleDays: [...habit.scheduleDays] });
  }
  return { ...habit, settingsHistory: history, archivePeriods };
}

function existingHabitSettings(
  existing: Habit | undefined,
  draft: HabitDraft,
  effectiveFrom: DateKey,
): NonNullable<Habit['settingsHistory']> {
  if (!existing) return [{ effectiveFrom: draft.createdOn ?? effectiveFrom, target: draft.target, scheduleDays: [...draft.scheduleDays] }];
  const history = existing.settingsHistory?.map((item) => ({ ...item, scheduleDays: [...item.scheduleDays] }))
    ?? migrateHabitSettingsHistory(existing).settingsHistory!;
  const effectiveIndex = history.findIndex((item) => item.effectiveFrom === effectiveFrom);
  const previous = effectiveIndex >= 0 ? history[effectiveIndex] : history.filter((item) => item.effectiveFrom < effectiveFrom).at(-1);
  if (previous?.target === draft.target && [...previous.scheduleDays].sort().join(',') === [...draft.scheduleDays].sort().join(',')) {
    return effectiveIndex >= 0 ? history.filter((_, index) => index !== effectiveIndex) : history;
  }
  const entry = { effectiveFrom, target: draft.target, scheduleDays: [...draft.scheduleDays] };
  if (effectiveIndex >= 0) history[effectiveIndex] = entry;
  else history.push(entry);
  return history.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

