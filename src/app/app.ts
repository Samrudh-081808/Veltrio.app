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
import { renderMilestonesView } from '../components/views/MilestonesView';
import { renderSettingsPanel } from '../components/shell/SettingsPanel';
import { mountTooltipLayer } from '../components/ui/Tooltip';
import { mountSmoothCursor } from '../components/ui/SmoothCursor';
import { mountNumberTickers } from '../components/ui/NumberTicker';
import { defaultPreferences, downloadBackup, loadAppData, parseAppData, saveAppData } from '../features/habits/habit-storage';
import type { AppPreferences } from '../features/habits/habit-storage';
import type { Habit, HabitType, TimeOfDay, Weekday } from '../features/habits/habit-types';

export type AppView = 'today' | 'habits' | 'year' | 'insights' | 'milestones';

export function renderApp(root: HTMLElement): void {
  const hideTooltip = mountTooltipLayer(root);
  mountSmoothCursor();
  let activeView: AppView = 'today';
  let selectedDate: DateKey = TODAY;
  const savedData = loadAppData(sampleHabits, sampleLogs);
  let habits: Habit[] = savedData.habits.map(migrateHabitSettingsHistory);
  let logs: HabitLog = savedData.logs;
  let completionTimes = savedData.completionTimes ?? {};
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
  let creatingHabit = false;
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

  const draw = (): void => {
    hideTooltip();
    const scrollPositions = Array.from(
      root.querySelectorAll<HTMLElement>('.habit-grid, .habit-list, .milestones-list, .habit-editor-dialog, .habit-editor-panel--modal, .settings-popover'),
      (element) => element.scrollTop,
    );
    const previousDoneState = new Map(
      Array.from(root.querySelectorAll<HTMLElement>('.habit-card[data-habit-card]'), (card) => [
        card.dataset.habitCard ?? '', card.classList.contains('is-done'),
      ]),
    );
    const previousProgressState = new Map(
      Array.from(root.querySelectorAll<HTMLElement>('.habit-card[data-habit-card]'), (card) => [
        card.dataset.habitCard ?? '', Number(card.dataset.progress ?? 0),
      ]),
    );
    saveAppData({ version: 1, habits, logs, preferences, completionTimes });
    root.innerHTML = `
      <div class="app-frame">
        ${renderHeader(activeView)}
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
                    : renderMilestonesView(habits, logs, selectedDate)}
          </section>
        </main>
        ${habitModalOpen ? renderHabitsView(habits, logs, selectedDate, null, habitDraft, true, true, habitModalOpeningAnimation) : ''}
        ${toastMessage ? `<div class="toast ${undoAction?.perfect ? 'toast--perfect' : ''}" role="status"><span class="toast-check">✓</span><span>${toastMessage}</span>${undoAction ? '<button type="button" class="toast-undo" data-undo aria-label="Undo last habit completion">Undo</button>' : ''}<button type="button" class="toast-close" aria-label="Dismiss notification">×</button></div>` : ''}
        ${settingsOpen ? renderSettingsPanel(preferences, weekStartOpen) : ''}
      </div>
    `;
    mountNumberTickers(root);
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

    root.querySelectorAll<HTMLElement>('.habit-card[data-habit-card]').forEach((card) => {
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
      const previous = previousDoneState.get(card.dataset.habitCard ?? '');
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

    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
      button.addEventListener('click', () => {
        const nextView = button.dataset.view as AppView | undefined;
        if (nextView) switchView(nextView);
      });
    });

    root.querySelector<HTMLButtonElement>('[data-settings-toggle]')?.addEventListener('click', () => { settingsOpen = !settingsOpen; weekStartOpen = false; draw(); });
    root.querySelector<HTMLButtonElement>('[data-settings-close]')?.addEventListener('click', () => { settingsOpen = false; weekStartOpen = false; draw(); });
    root.querySelector<HTMLInputElement>('[data-preference-name]')?.addEventListener('input', (event) => {
      preferences.name = (event.currentTarget as HTMLInputElement).value;
      saveAppData({ version: 1, habits, logs, preferences, completionTimes });
      const greeting = root.querySelector<HTMLElement>('.today-heading .eyebrow');
      if (greeting) greeting.textContent = `${greeting.textContent?.split('·')[0].trim()} · HELLO ${preferences.name.toUpperCase()}`;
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
    root.querySelector<HTMLButtonElement>('[data-export-data]')?.addEventListener('click', () => downloadBackup({ version: 1, habits, logs, preferences }));
    root.querySelector<HTMLInputElement>('[data-import-data]')?.addEventListener('change', async (event) => {
      const file = (event.currentTarget as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const imported = parseAppData(await file.text());
        habits = imported.habits;
        logs = imported.logs;
        completionTimes = imported.completionTimes ?? {};
        preferences = imported.preferences;
        selectedHabitId = habits[0]?.id ?? null;
        habitDraft = habits[0] ? { ...habits[0], scheduleDays: [...habits[0].scheduleDays] } : createHabitDraft(selectedDate);
        settingsOpen = false;
        toastMessage = 'Backup imported';
      } catch (error) {
        toastMessage = error instanceof Error ? error.message : 'Could not import that file';
      }
      draw();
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
    root.querySelector<HTMLButtonElement>('[data-reset-data]')?.addEventListener('click', () => {
      if (!window.confirm('Start fresh? This clears all habits and check-ins saved in this browser.')) return;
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
        saveAppData({ version: 1, habits, logs, preferences, completionTimes });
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

    root.querySelectorAll<HTMLButtonElement>('[data-idea]').forEach((button) => {
      button.addEventListener('click', () => {
        habitDraft.name = button.dataset.idea ?? '';
        draw();
        const input = root.querySelector<HTMLInputElement>('[data-habit-name]');
        input?.focus();
        input?.setSelectionRange(input.value.length, input.value.length);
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
      creatingHabit = false;
      habitModalOpen = false;
      habitDraft = { ...habit, scheduleDays: [...habit.scheduleDays] };
      toastMessage = existingIndex >= 0 ? 'Habit saved' : 'Habit added';
      saveAppData({ version: 1, habits, logs, preferences, completionTimes });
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
    root.querySelector<HTMLButtonElement>('[data-habit-delete]')?.addEventListener('click', () => {
      const habit = habits.find((item) => item.id === selectedHabitId);
      if (!habit || !window.confirm(`Delete “${habit.name}” and its check-ins? This cannot be undone.`)) return;
      habits = habits.filter((item) => item.id !== habit.id);
      Object.values(logs).forEach((day) => { delete day[habit.id]; });
      Object.values(completionTimes).forEach((day) => { delete day[habit.id]; });
      selectedHabitId = habits[0]?.id ?? null;
      creatingHabit = !habits.length;
      habitDraft = habits[0] ? { ...habits[0], scheduleDays: [...habits[0].scheduleDays] } : createHabitDraft(TODAY);
      toastMessage = 'Habit deleted';
      saveAppData({ version: 1, habits, logs, preferences, completionTimes });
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
      saveAppData({ version: 1, habits, logs, preferences, completionTimes });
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

  draw();
}

function formatCompletionTime(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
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
  const current = history.at(-1);
  if (current?.target === draft.target && [...current.scheduleDays].sort().join(',') === [...draft.scheduleDays].sort().join(',')) return history;
  const entry = { effectiveFrom, target: draft.target, scheduleDays: [...draft.scheduleDays] };
  const existingToday = history.findIndex((item) => item.effectiveFrom === effectiveFrom);
  if (existingToday >= 0) history[existingToday] = entry;
  else history.push(entry);
  return history.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

