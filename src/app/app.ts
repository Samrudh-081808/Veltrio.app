import { sampleHabits } from '../data/sample-habits';
import { SAMPLE_TODAY, sampleLogs } from '../data/sample-logs';
import { addDays, dailySummary, progressOn } from '../features/habits/habit-calculations';
import type { DateKey, HabitLog } from '../features/habits/habit-types';
import { renderHeader } from '../components/shell/AppHeader';
import { renderTodayView } from '../components/views/TodayView';
import { createHabitDraft, renderHabitsView } from '../components/views/HabitsView';
import type { HabitDraft } from '../components/views/HabitsView';
import { renderYearView } from '../components/views/YearView';
import { renderInsightsView } from '../components/views/InsightsView';
import { renderSettingsPanel } from '../components/shell/SettingsPanel';
import { defaultPreferences, downloadBackup, loadAppData, parseAppData, saveAppData } from '../features/habits/habit-storage';
import { perfectStreakCount } from '../features/habits/habit-calculations';
import type { AppPreferences, ThemeName } from '../features/habits/habit-storage';
import type { Habit, HabitType, TimeOfDay, Weekday } from '../features/habits/habit-types';

export type AppView = 'today' | 'habits' | 'year' | 'insights';

export function renderApp(root: HTMLElement): void {
  let activeView: AppView = 'today';
  let selectedDate: DateKey = SAMPLE_TODAY;
  const savedData = loadAppData(sampleHabits, sampleLogs);
  let habits: Habit[] = savedData.habits;
  let logs: HabitLog = savedData.logs;
  let preferences: AppPreferences = savedData.preferences;
  let toastMessage = '';
  let settingsOpen = false;
  let habitModalOpen = false;
  let habitModalOpeningAnimation = false;
  let creatingHabit = false;
  let selectedHabitId: string | null = habits[0]?.id ?? null;
  let habitDraft: HabitDraft = habits[0] ? { ...habits[0], scheduleDays: [...habits[0].scheduleDays] } : createHabitDraft(SAMPLE_TODAY);
  let draggedHabitId: string | null = null;
  let yearFilterId: string | null = null;
  let revealDay: number | undefined;
  let insightsPeriod: 28 | 84 | 365 = 365;
  let insightsFilterId: string | null = null;
  let replayTimer: number | undefined;
  let toastTimer: number | undefined;

  document.documentElement.dataset.theme = preferences.theme;

  const draw = (): void => {
    const scrollPositions = Array.from(
      root.querySelectorAll<HTMLElement>('.habit-grid, .habit-list, .milestones-list, .habit-editor-dialog, .habit-editor-panel--modal, .settings-popover'),
      (element) => element.scrollTop,
    );
    const previousDoneState = new Map(
      Array.from(root.querySelectorAll<HTMLElement>('.habit-card[data-habit-card]'), (card) => [
        card.dataset.habitCard ?? '', card.classList.contains('is-done'),
      ]),
    );
    saveAppData({ version: 1, habits, logs, preferences });
    document.documentElement.dataset.theme = preferences.theme;
    const summary = dailySummary(habits, logs, selectedDate);
    root.innerHTML = `
      <div class="app-frame">
        ${renderHeader(summary.complete, summary.due, activeView, perfectStreakCount(habits, logs, selectedDate), selectedDate, SAMPLE_TODAY)}
        <main class="app-main">
          <section class="view-stage" aria-live="polite">
            ${activeView === 'today'
              ? renderTodayView(habits, logs, selectedDate, preferences.name, preferences.weekStartsMonday)
              : activeView === 'habits'
                ? renderHabitsView(habits, logs, selectedDate, selectedHabitId, habitDraft, creatingHabit)
                : activeView === 'year'
                  ? renderYearView(habits, logs, selectedDate, yearFilterId, revealDay, replayTimer !== undefined)
                  : renderInsightsView(habits, logs, selectedDate, insightsPeriod, insightsFilterId)}
          </section>
        </main>
        ${habitModalOpen ? renderHabitsView(habits, logs, selectedDate, null, habitDraft, true, true, habitModalOpeningAnimation) : ''}
        ${toastMessage ? `<div class="toast" role="status"><span class="toast-check">✓</span><span>${toastMessage}</span><button type="button" class="toast-close" aria-label="Dismiss notification">×</button></div>` : ''}
        ${settingsOpen ? renderSettingsPanel(preferences) : ''}
      </div>
    `;
    habitModalOpeningAnimation = false;
    if (toastTimer !== undefined) window.clearTimeout(toastTimer);
    toastTimer = undefined;
    if (toastMessage) {
      toastTimer = window.setTimeout(() => {
        toastMessage = '';
        toastTimer = undefined;
        draw();
      }, 2000);
    }
    Array.from(root.querySelectorAll<HTMLElement>('.habit-grid, .habit-list, .milestones-list, .habit-editor-dialog, .habit-editor-panel--modal, .settings-popover'))
      .forEach((element, index) => {
        element.style.scrollBehavior = 'auto';
        element.scrollTop = scrollPositions[index] ?? 0;
        element.style.removeProperty('scroll-behavior');
      });

    root.querySelectorAll<HTMLElement>('.habit-card[data-habit-card]').forEach((card) => {
      const previous = previousDoneState.get(card.dataset.habitCard ?? '');
      if (previous !== false || !card.classList.contains('is-done')) return;
      card.classList.add('is-completing');
      const fill = card.querySelector<HTMLElement>('.habit-card__completion-fill');
      fill?.addEventListener('animationend', (event) => {
        if (event.target === fill && (event as AnimationEvent).animationName === 'completion-rise') {
          card.classList.remove('is-completing');
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
      button.addEventListener('click', () => {
        const nextView = button.dataset.view as AppView | undefined;
        if (nextView) switchView(nextView);
      });
    });

    root.querySelector<HTMLButtonElement>('[data-settings-toggle]')?.addEventListener('click', () => { settingsOpen = !settingsOpen; draw(); });
    root.querySelector<HTMLButtonElement>('[data-settings-close]')?.addEventListener('click', () => { settingsOpen = false; draw(); });
    root.querySelector<HTMLButtonElement>('[data-theme-cycle]')?.addEventListener('click', () => {
      const themes: ThemeName[] = ['dark', 'light', 'warm'];
      preferences.theme = themes[(themes.indexOf(preferences.theme) + 1) % themes.length];
      draw();
    });

    root.querySelector<HTMLInputElement>('[data-preference-name]')?.addEventListener('input', (event) => {
      preferences.name = (event.currentTarget as HTMLInputElement).value;
      saveAppData({ version: 1, habits, logs, preferences });
      const greeting = root.querySelector<HTMLElement>('.today-heading .eyebrow');
      if (greeting) greeting.textContent = `${greeting.textContent?.split('·')[0].trim()} · HELLO ${preferences.name.toUpperCase()}`;
    });
    root.querySelector<HTMLSelectElement>('[data-week-start]')?.addEventListener('change', (event) => {
      preferences.weekStartsMonday = (event.currentTarget as HTMLSelectElement).value === 'monday';
      draw();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-theme-choice]').forEach((button) => button.addEventListener('click', () => {
      preferences.theme = button.dataset.themeChoice as ThemeName;
      draw();
    }));
    root.querySelector<HTMLButtonElement>('[data-export-data]')?.addEventListener('click', () => downloadBackup({ version: 1, habits, logs, preferences }));
    root.querySelector<HTMLInputElement>('[data-import-data]')?.addEventListener('change', async (event) => {
      const file = (event.currentTarget as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const imported = parseAppData(await file.text());
        habits = imported.habits;
        logs = imported.logs;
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
      preferences = { ...defaultPreferences };
      selectedDate = SAMPLE_TODAY;
      selectedHabitId = habits[0]?.id ?? null;
      habitDraft = habits[0] ? { ...habits[0], scheduleDays: [...habits[0].scheduleDays] } : createHabitDraft(SAMPLE_TODAY);
      settingsOpen = false;
      toastMessage = 'Sample year loaded';
      draw();
    });
    root.querySelector<HTMLButtonElement>('[data-reset-data]')?.addEventListener('click', () => {
      if (!window.confirm('Start fresh? This clears all habits and check-ins saved in this browser.')) return;
      habits = [];
      logs = {};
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

    root.querySelectorAll<HTMLButtonElement>('[data-year-filter]').forEach((button) => button.addEventListener('click', () => {
      yearFilterId = button.dataset.yearFilter === 'all' ? null : button.dataset.yearFilter ?? null;
      draw();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-year-date]').forEach((button) => button.addEventListener('click', () => {
      selectedDate = button.dataset.yearDate as DateKey;
      switchView('today');
    }));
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
      insightsPeriod = Number(button.dataset.period) as 28 | 84 | 365;
      draw();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-insight-habit]').forEach((button) => button.addEventListener('click', () => {
      insightsFilterId = button.dataset.insightHabit === insightsFilterId ? null : button.dataset.insightHabit ?? null;
      draw();
    }));
    root.querySelector<HTMLButtonElement>('[data-clear-insight]')?.addEventListener('click', () => { insightsFilterId = null; draw(); });

    root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const habitId = button.dataset.habitId;
        const action = button.dataset.action;
        const habit = habits.find((item) => item.id === habitId);
        if (!habit || !action) return;
        if (habit.type === 'count' && action === 'count-complete') return;
        logs[selectedDate] ??= {};
        const wasComplete = progressOn(habit, logs, selectedDate).complete;
        const current = progressOn(habit, logs, selectedDate).value;
        if (action === 'toggle') logs[selectedDate][habit.id] = current >= habit.target ? 0 : habit.target;
        if (action === 'reset') logs[selectedDate][habit.id] = 0;
        if (action === 'increment' || action === 'minute') logs[selectedDate][habit.id] = Math.min(habit.target, current + 1);
        if (action === 'decrement') logs[selectedDate][habit.id] = Math.max(0, current - 1);
        const nextSummary = dailySummary(habits, logs, selectedDate);
        const isComplete = progressOn(habit, logs, selectedDate).complete;
        toastMessage = '';
        if (!wasComplete && isComplete) {
          toastMessage = nextSummary.perfect ? 'Perfect day · Every habit done · +20 points' : `${habit.name} completed`;
        } else if (wasComplete && !isComplete) {
          toastMessage = `${habit.name} unchecked`;
        }
        draw();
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

    root.querySelectorAll<HTMLButtonElement>('[data-new-habit]').forEach((button) => {
      button.addEventListener('click', () => {
        const openedFromHabitsView = activeView === 'habits';
        creatingHabit = true;
        selectedHabitId = null;
        habitDraft = createHabitDraft(selectedDate);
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
        const interval = habitDraft.type === 'minutes' ? 5 : 1;
        const minimum = habitDraft.type === 'minutes' ? 5 : 1;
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
      };

      const existingIndex = habits.findIndex((item) => item.id === habit.id);
      if (existingIndex >= 0) habits[existingIndex] = habit;
      else habits.push(habit);
      selectedHabitId = habit.id;
      creatingHabit = false;
      habitModalOpen = false;
      habitDraft = { ...habit, scheduleDays: [...habit.scheduleDays] };
      toastMessage = existingIndex >= 0 ? 'Habit saved' : 'Habit added';
      saveAppData({ version: 1, habits, logs, preferences });
      draw();
    });

    root.querySelectorAll<HTMLElement>('[data-habit-row]').forEach((row) => {
      row.addEventListener('dragstart', () => { draggedHabitId = row.dataset.habitRow ?? null; });
      row.addEventListener('dragover', (event) => event.preventDefault());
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
        draw();
      });
    });

    root.querySelector<HTMLButtonElement>('.toast-close')?.addEventListener('click', () => {
      toastMessage = '';
      draw();
    });
  };

  const startYearReplay = (): void => {
    if (replayTimer !== undefined) window.clearInterval(replayTimer);
    const yearStart = `${selectedDate.slice(0, 4)}-01-01` as DateKey;
    const lastDay = Math.floor((new Date(selectedDate).getTime() - new Date(yearStart).getTime()) / 86400000) + 1;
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

