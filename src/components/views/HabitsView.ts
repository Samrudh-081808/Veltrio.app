import { addDays, completionRate, currentStreak, isScheduledOn, progressOn, scheduleLabel } from '../../features/habits/habit-calculations';
import type { DateKey, Habit, HabitLog, HabitType, TimeOfDay, Weekday } from '../../features/habits/habit-types';
import { habitIcons, habitIconLabel, normalizeHabitIcon, renderHabitIcon } from '../ui/HabitIcon';

const week: Array<{ day: Weekday; label: string }> = [
  { day: 1, label: 'M' }, { day: 2, label: 'T' }, { day: 3, label: 'W' },
  { day: 4, label: 'T' }, { day: 5, label: 'F' }, { day: 6, label: 'S' }, { day: 0, label: 'S' },
];

const palette = [
  { name: 'coral', value: 'var(--color-coral)' },
  { name: 'yellow', value: 'var(--color-yellow)' },
  { name: 'lime', value: 'var(--color-lime)' },
  { name: 'mint', value: 'var(--color-mint)' },
  { name: 'blue', value: 'var(--color-blue)' },
  { name: 'violet', value: 'var(--color-violet)' },
  { name: 'pink', value: 'var(--color-pink)' },
  { name: 'warm white', value: 'var(--color-warm-white)' },
];

const ideas = [
  { name: 'Stretch', icon: 'sparkles' }, { name: 'Walk 8,000 steps', icon: 'bike' },
  { name: 'No phone in bed', icon: 'smartphone' }, { name: 'Strength training', icon: 'dumbbell' },
  { name: 'Eat a vegetable', icon: 'salad' }, { name: 'Practise guitar', icon: 'music' },
];

export type HabitDraft = Omit<Habit, 'id' | 'createdOn'> & { id?: string; createdOn?: DateKey };

export function createHabitDraft(date: DateKey): HabitDraft {
  return {
    name: '', icon: 'sparkles', color: 'var(--color-lime)', colorName: 'lime', scheduleDays: [0, 1, 2, 3, 4, 5, 6],
    timeOfDay: 'Any time', type: 'check', target: 1, createdOn: date,
  };
}

export function renderHabitsView(
  habits: Habit[], logs: HabitLog, date: DateKey, selectedId: string | null, draft: HabitDraft,
  creating: boolean, editorOnly = false, animateEditorOpen = false,
): string {
  const selected = creating ? null : habits.find((habit) => habit.id === selectedId) ?? habits[0] ?? null;
  const editor = creating ? draft : (selected ?? draft);
  const todayDue = habits.filter((habit) => isScheduledOn(habit, date)).length;

  const rows = habits.map((habit) => {
    const rate = Math.round(completionRate(habit, logs, addDays(date, -29), date) * 100);
    const recent = Array.from({ length: 30 }, (_, index) => {
      const day = addDays(date, index - 29);
      if (!isScheduledOn(habit, day)) return '<i class="history-mark is-not-due"></i>';
      return `<i class="history-mark ${progressOn(habit, logs, day).complete ? 'is-complete' : 'is-missed'}" style="--habit:${habit.color}"></i>`;
    }).join('');

    return `
      <button class="habit-row ${selected?.id === habit.id && !creating ? 'is-selected' : ''}" type="button" data-habit-select="${habit.id}" draggable="true" data-habit-row="${habit.id}">
        <span class="drag-handle" aria-label="Drag to reorder">⠿</span>
        <span class="list-habit-icon" style="--habit:${habit.color}">${renderHabitIcon(habit.icon)}</span>
        <span class="list-habit-name"><strong>${escapeHtml(habit.name)}</strong><small>${habit.type === 'check' ? 'once' : `${habit.target} ${habit.unit ?? ''}`} · ${habit.timeOfDay.toLowerCase()} · since ${formatMonth(habit.createdOn)}</small></span>
        <span class="scheduled-days">${week.map(({ day, label }) => `<i class="${habit.scheduleDays.includes(day) ? 'is-scheduled' : ''}" style="--habit:${habit.color}">${label}</i>`).join('')}</span>
        <span class="history-bars" aria-label="Last 30 days">${recent}</span>
        <strong class="habit-rate">${rate}%</strong>
        <strong class="habit-streak-value"><img src="/icons/flame-silhouette.svg" alt="" />${currentStreak(habit, logs, date)}</strong>
      </button>
    `;
  }).join('');

  const selectedColor = palette.find((item) => item.name === editor.colorName)?.name ?? 'lime';
  const selectedIcon = normalizeHabitIcon(editor.icon);
  const previewSchedule = scheduleLabel(editor.scheduleDays);
  const editorPanel = `
      <aside class="panel habit-editor-panel${editorOnly ? ' habit-editor-panel--modal' : ''}">
        <div class="editor-heading"><h2>${creating ? 'New habit' : 'Edit habit'}</h2>${editorOnly ? '<button class="editor-close" type="button" data-habit-modal-close aria-label="Close new habit editor"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button>' : !creating && selected ? '<button class="text-button" type="button" data-new-habit>＋ New</button>' : ''}</div>
        <form class="habit-editor" data-habit-form>
          <input type="hidden" name="id" value="${editor.id ?? ''}" />
          <div class="editor-main-row">
            <div class="editor-preview" style="--habit:${editor.color}">
              <span class="preview-icon">${renderHabitIcon(editor.icon)}</span>
              <span class="preview-meta">${editor.timeOfDay.toUpperCase()} · ${previewSchedule}</span>
              <strong class="editor-preview-title">${escapeHtml(editor.name || 'New habit')}</strong>
              <div class="preview-done"><span>${editor.type === 'check' ? 'Done' : `${editor.target} / ${editor.target} ${editor.unit ?? ''}`}</span><b>✓</b></div>
            </div>
            <div class="editor-fields">
              <input class="name-input" name="name" type="text" placeholder="Name it" value="${escapeAttribute(editor.name)}" maxlength="36" required data-habit-name />
              <div class="segmented-control type-control">
                ${(['check', 'count', 'minutes'] as HabitType[]).map((type) => `<button type="button" class="${editor.type === type ? 'is-active' : ''}" data-editor-type="${type}">${type === 'check' ? 'Yes or no' : type === 'count' ? 'Count' : 'Minutes'}</button>`).join('')}
              </div>
              <div class="target-control ${editor.type === 'check' ? 'is-disabled' : ''}">
                <button type="button" data-target-step="-1" aria-label="Decrease target" ${editor.type === 'check' ? 'disabled' : ''}>−</button>
                <strong>${editor.target}</strong>
                <button type="button" data-target-step="1" aria-label="Increase target" ${editor.type === 'check' ? 'disabled' : ''}>＋</button>
                <span>${editor.unit ?? 'a day'}</span>
              </div>
              <div class="time-grid">
                ${(['Morning', 'Afternoon', 'Evening', 'Any time'] as TimeOfDay[]).map((time) => `<button type="button" class="${editor.timeOfDay === time ? 'is-active' : ''}" data-editor-time="${time}">${time}</button>`).join('')}
              </div>
            </div>
          </div>

          <section class="editor-section"><span class="editor-label">IDEAS</span><div class="idea-chips">${ideas.map((idea) => `<button type="button" class="idea-chip" data-idea="${escapeAttribute(idea.name)}">${renderHabitIcon(idea.icon)}<span>${idea.name}</span></button>`).join('')}</div></section>
          <section class="editor-section"><span class="editor-label">ICON · ${habitIconLabel(selectedIcon).toUpperCase()}</span><div class="icon-picker">${habitIcons.map(([icon, label]) => `<button type="button" class="${selectedIcon === icon ? 'is-active' : ''}" data-editor-icon="${icon}" aria-label="Choose ${label}" title="${label}">${renderHabitIcon(icon)}</button>`).join('')}</div></section>
          <section class="editor-section"><span class="editor-label">COLOUR · ${selectedColor.toUpperCase()}</span><div class="color-picker">${palette.map((color) => `<button type="button" class="color-swatch ${editor.colorName === color.name ? 'is-active' : ''}" style="--swatch:${color.value}" data-editor-color="${color.name}" aria-label="${color.name} color"></button>`).join('')}</div></section>
          <section class="editor-section schedule-section">
            <div class="schedule-presets"><span class="editor-label">DAYS · ${previewSchedule}</span><div><button type="button" data-days-preset="every">EVERY DAY</button><button type="button" data-days-preset="weekdays">WEEKDAYS</button><button type="button" data-days-preset="weekends">WEEKENDS</button></div></div>
            <div class="editor-days">${week.map(({ day }) => `<button type="button" class="${editor.scheduleDays.includes(day) ? 'is-active' : ''}" data-editor-day="${day}">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][week.findIndex((item) => item.day === day)]}</button>`).join('')}</div>
          </section>
          <button class="add-habit-button" type="submit">${creating ? 'Add habit' : 'Save changes'}</button>
        </form>
      </aside>`;

  if (editorOnly) return `<div class="habit-editor-overlay${animateEditorOpen ? ' is-opening' : ''}" data-habit-modal-backdrop role="presentation"><section class="habit-editor-dialog" role="dialog" aria-modal="true" aria-label="Create a new habit">${editorPanel}</section></div>`;

  return `
    <div class="habits-layout">
      <section class="panel habits-list-panel">
        <div class="habits-list-header">
          <div><span class="eyebrow">${habits.length} HABITS · ${todayDue} DUE TODAY</span><h1>Habits</h1></div>
          <button class="soft-button" type="button" data-new-habit>＋ <span>New habit</span></button>
        </div>
        <div class="habit-table-head"><span>HABIT</span><span>DAYS</span><span>LAST 30 DAYS</span><span>RATE</span><span>STREAK</span></div>
        <div class="habit-list" data-habit-list>${rows || '<p class="empty-habits">No habits yet. Add one to get started.</p>'}</div>
      </section>

      ${editorPanel}
    </div>
  `;
}

function formatMonth(date: DateKey): string {
  const [year, month] = date.split('-').map(Number);
  return new Date(year, month - 1, 1, 12).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}

function escapeAttribute(value: string): string {
  return escapeHtml(value);
}
