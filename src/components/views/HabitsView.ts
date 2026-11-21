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
  { name: 'Stretch', icon: 'sparkles', color: 'lime' }, { name: 'Walk 8,000 steps', icon: 'bike', color: 'blue' },
  { name: 'No phone in bed', icon: 'smartphone', color: 'violet' }, { name: 'Strength training', icon: 'dumbbell', color: 'coral' },
  { name: 'Eat a vegetable', icon: 'salad', color: 'mint' }, { name: 'Practise guitar', icon: 'music', color: 'yellow' },
  { name: 'Read 20 pages', icon: 'book-open', color: 'warm-white' }, { name: 'Meditate', icon: 'brain', color: 'violet' },
  { name: 'Drink water', icon: 'droplets', color: 'blue' }, { name: 'Journal', icon: 'pen-line', color: 'pink' },
  { name: 'Sleep before 11', icon: 'bed', color: 'mint' }, { name: 'Take medication', icon: 'pill', color: 'coral' },
  { name: 'Go outside', icon: 'mountain', color: 'yellow' }, { name: 'Learn a language', icon: 'languages', color: 'mint' },
  { name: 'Morning sunlight', icon: 'sunrise', color: 'yellow' }, { name: 'Take a short walk', icon: 'bike', color: 'blue' },
  { name: 'Mobility routine', icon: 'activity', color: 'lime' }, { name: 'Practice an instrument', icon: 'music', color: 'violet' },
  { name: 'Plan tomorrow', icon: 'book-open', color: 'pink' }, { name: 'Write a gratitude note', icon: 'heart', color: 'coral' },
  { name: 'Take daily vitamins', icon: 'pill', color: 'yellow' }, { name: 'Make your bed', icon: 'bed', color: 'mint' },
];

const overlayIdeas = [
  { name: 'Stretch', icon: 'sparkles', color: 'lime' }, { name: 'Walk 8,000 steps', icon: 'bike', color: 'blue' },
  { name: 'No phone in bed', icon: 'smartphone', color: 'violet' }, { name: 'Strength training', icon: 'dumbbell', color: 'coral' },
  { name: 'Practise guitar', icon: 'music', color: 'yellow' }, { name: 'Sleep before 11', icon: 'bed', color: 'mint' },
  { name: 'Take medication', icon: 'pill', color: 'coral' }, { name: 'Go outside', icon: 'mountain', color: 'yellow' },
  { name: 'Morning sunlight', icon: 'sunrise', color: 'yellow' }, { name: 'Mobility routine', icon: 'activity', color: 'lime' },
  { name: 'Plan tomorrow', icon: 'book-open', color: 'pink' }, { name: 'Make your bed', icon: 'bed', color: 'mint' },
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
  sortBy: 'manual' | 'name' | 'rate' | 'streak' = 'manual', filterBy: 'active' | 'paused' | 'archived' = 'active', searchTerm = '', forceSearch = false,
): string {
  const selected = creating ? null : habits.find((habit) => habit.id === selectedId) ?? habits[0] ?? null;
  const editor = draft;
  const hasChanges = creating || !selected || hasHabitDraftChanges(editor, selected);
  const isPaused = (habit: Habit) => habit.pausePeriods?.some((period) => date >= period.start && (!period.end || date <= period.end)) ?? false;
  const activeCount = habits.filter((habit) => !habit.archived && !isPaused(habit)).length;
  const pausedCount = habits.filter((habit) => !habit.archived && isPaused(habit)).length;
  const archivedCount = habits.filter((habit) => habit.archived).length;
  const activeDue = habits.filter((habit) => !habit.archived && !isPaused(habit) && isScheduledOn(habit, date)).length;
  const activeDone = habits.filter((habit) => !habit.archived && !isPaused(habit) && isScheduledOn(habit, date) && progressOn(habit, logs, date).complete).length;

  const visibleHabits = habits.filter((habit) => {
    if (filterBy === 'active') return !habit.archived && !isPaused(habit);
    if (filterBy === 'paused') return !habit.archived && isPaused(habit);
    if (filterBy === 'archived') return !!habit.archived;
    return true;
  });
  const searchedHabits = visibleHabits.filter((habit) => normalizeName(habit.name).includes(normalizeName(searchTerm)));
  const orderedHabits = [...searchedHabits].sort((a, b) => {
    if (sortBy === 'manual') return 0;
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'streak') return currentStreak(b, logs, date) - currentStreak(a, logs, date);
    const rate = (habit: Habit) => Math.round(completionRate(habit, logs, addDays(date, -29), date) * 100);
    return rate(b) - rate(a);
  });
  const rows = orderedHabits.map((habit) => {
    const rateStart = addDays(date, -29) < habit.createdOn ? habit.createdOn : addDays(date, -29);
    const rate = Math.round(completionRate(habit, logs, rateStart, date) * 100);
    const hasRateData = Object.entries(logs).some(([day, values]) => day >= rateStart && day <= date && (values[habit.id] ?? 0) > 0);
    const recent = Array.from({ length: 30 }, (_, index) => {
      const day = addDays(date, index - 29);
      if (!isScheduledOn(habit, day)) return '<i class="history-mark is-not-due"></i>';
      const status = progressOn(habit, logs, day).complete ? 'complete' : 'missed';
      return `<i class="history-mark is-${status}" title="${day}: ${status}" aria-label="${day}: ${status}" style="--habit:${habit.color}"></i>`;
    }).join('');

    return `
      <button class="habit-row ${selected?.id === habit.id && !creating ? 'is-selected' : ''}" type="button" data-habit-select="${habit.id}" style="--habit-accent:${habit.color}" draggable="true" data-habit-row="${habit.id}">
        <span class="drag-handle" aria-label="Drag to reorder; press Alt and an arrow key to move">⠿</span>
        <span class="list-habit-icon" style="--habit:${habit.color}">${renderHabitIcon(habit.icon)}</span>
        <span class="list-habit-name"><strong>${escapeHtml(habit.name)}</strong><small>${habit.pausePeriods?.some((period) => date >= period.start && (!period.end || date <= period.end)) ? 'Paused' : `${habit.type === 'check' ? 'once' : `${habit.target} ${habit.unit ?? ''}`} · ${habit.timeOfDay.toLowerCase()} · since ${formatMonth(habit.createdOn)}`}</small></span>
        <span class="scheduled-days">${week.map(({ day, label }) => `<i class="${habit.scheduleDays.includes(day) ? 'is-scheduled' : ''}" style="--habit:${habit.color}">${label}</i>`).join('')}</span>
        <span class="history-bars" aria-label="Last 30 days">${recent}</span>
        <strong class="habit-rate">${hasRateData ? `${rate}%` : '–'}</strong>
        <strong class="habit-streak-value"><span aria-hidden="true">🔥</span>${currentStreak(habit, logs, date)}</strong>
      </button>
    `;
  }).join('');

  const selectedColor = palette.find((item) => item.name === editor.colorName)?.name ?? 'lime';
  const selectedPaused = selected?.pausePeriods?.some((period) => date >= period.start && (!period.end || date <= period.end)) ?? false;
  const selectedIcon = normalizeHabitIcon(editor.icon);
  const previewSchedule = scheduleLabel(editor.scheduleDays);
  const availableIdeas = (editorOnly ? overlayIdeas : ideas).filter((idea) => !habits.some((habit) => habit.id !== editor.id && normalizeName(habit.name) === normalizeName(idea.name)));
  const ideaMarkup = availableIdeas.map((idea) => `<button type="button" class="idea-chip" style="--idea-color:var(--color-${idea.color})" data-idea="${escapeAttribute(idea.name)}">${renderHabitIcon(idea.icon)}<span>${idea.name}</span></button>`).join('') || '<span class="eyebrow">You have tried every idea.</span>';
  const editorPanel = `
      <aside class="panel habit-editor-panel${editorOnly ? ' habit-editor-panel--modal' : ''}">
        <div class="editor-heading"><h2>${creating ? 'New habit' : 'Edit habit'}</h2>${editorOnly ? '<button class="editor-close" type="button" data-habit-modal-close aria-label="Close new habit editor"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button>' : ''}</div>
        <form class="habit-editor" data-habit-form>
          <input type="hidden" name="id" value="${editor.id ?? ''}" />
          <div class="editor-main-row">
            <div class="editor-preview-column">
              <div class="editor-preview ${creating ? 'editor-preview--create' : 'editor-preview--edit'}" style="--habit:${editor.color}">
                <span class="preview-icon">${renderHabitIcon(editor.icon)}</span>
                <span class="preview-meta">${editor.timeOfDay.toUpperCase()} · ${previewSchedule}</span>
                <strong class="editor-preview-title">${escapeHtml(editor.name || 'New habit')}</strong>
                <div class="preview-done"><span>${editor.type === 'check' ? 'Done' : `${editor.target} / ${editor.target} `}<span data-preview-unit>${editor.type === 'count' ? escapeHtml(editor.unit ?? 'times') : escapeHtml(editor.unit ?? '')}</span></span><b>✓</b></div>
              </div>
            </div>
            <div class="editor-fields">
              <input class="name-input" name="name" type="text" placeholder="Name it" value="${escapeAttribute(editor.name)}" maxlength="36" required data-habit-name />
              <small class="name-error" data-name-error hidden>A habit with that name already exists.</small>
              <div class="segmented-control type-control">
                ${(['check', 'count', 'minutes'] as HabitType[]).map((type) => `<button type="button" class="${editor.type === type ? 'is-active' : ''}" data-editor-type="${type}">${type === 'check' ? 'Yes or no' : type === 'count' ? 'Count' : 'Time'}</button>`).join('')}
              </div>
              <div class="target-control ${editor.type === 'check' ? 'is-disabled' : ''}">
                <button type="button" data-target-step="-1" aria-label="Decrease target" ${editor.type === 'check' ? 'disabled' : ''}>−</button>
                <strong>${editor.target}</strong>
                <button type="button" data-target-step="1" aria-label="Increase target" ${editor.type === 'check' ? 'disabled' : ''}>＋</button>
                ${editor.type === 'count' ? `<input class="target-unit-input" type="text" value="${escapeAttribute(editor.unit ?? 'times')}" placeholder="times" maxlength="18" aria-label="Count unit" data-count-unit />` : editor.type === 'minutes' ? `<div class="time-unit-picker"><button class="time-unit-trigger" type="button" aria-label="Time unit: ${editor.unit ?? 'min'}" aria-haspopup="listbox" aria-expanded="false" data-time-unit-toggle>${editor.unit ?? 'min'}</button><div class="time-unit-menu" role="listbox" aria-label="Time unit" hidden>${(['min', 'sec', 'hr'] as const).map((unit) => `<button class="time-unit-option ${editor.unit === unit ? 'is-selected' : ''}" type="button" role="option" aria-selected="${editor.unit === unit}" data-time-unit-option="${unit}">${unit === 'min' ? 'Minutes' : unit === 'sec' ? 'Seconds' : 'Hours'} <small>${unit}</small></button>`).join('')}</div></div>` : `<span>a day</span>`}
              </div>
              <div class="time-grid">
                ${(['Morning', 'Afternoon', 'Evening', 'Any time'] as TimeOfDay[]).map((time) => `<button type="button" class="${editor.timeOfDay === time ? 'is-active' : ''}" data-editor-time="${time}">${time}</button>`).join('')}
              </div>
              ${creating && editorOnly ? `<section class="editor-section editor-ideas-section"><span class="editor-label">IDEAS</span><div class="idea-chips">${ideaMarkup}</div></section>` : ''}
              ${!editorOnly ? `<section class="edit-summary"><div class="edit-summary-overview"><span class="edit-summary-icon" style="--habit:${editor.color}">${renderHabitIcon(editor.icon)}</span><span class="edit-summary-copy"><strong>${editor.scheduleDays.length} ${editor.scheduleDays.length === 1 ? 'day' : 'days'} per week</strong><small>${editor.timeOfDay}${editor.type === 'check' ? ' · once per day' : ` · ${editor.target} ${escapeHtml(editor.unit ?? (editor.type === 'count' ? 'times' : 'min'))} per day`}</small></span></div><div class="edit-summary-days" aria-label="Scheduled ${editor.scheduleDays.length} days per week">${week.map(({ day, label }) => `<i class="${editor.scheduleDays.includes(day) ? 'is-active' : ''}" style="--habit:${editor.color}" title="${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day]}">${label}</i>`).join('')}</div></section>` : ''}
            </div>
          </div>

          ${creating && !editorOnly ? `<section class="editor-section editor-ideas-section"><span class="editor-label">IDEAS</span><div class="idea-chips">${ideaMarkup}</div></section>` : ''}

          <section class="editor-section"><span class="editor-label">ICON · ${habitIconLabel(selectedIcon).toUpperCase()}</span><div class="icon-picker">${habitIcons.map(([icon, label]) => `<button type="button" class="${selectedIcon === icon ? 'is-active' : ''}" data-editor-icon="${icon}" aria-label="Choose ${label}" title="${label}">${renderHabitIcon(icon)}</button>`).join('')}</div></section>
          <section class="editor-section"><span class="editor-label">COLOUR · ${selectedColor.toUpperCase()}</span><div class="color-picker">${palette.map((color) => `<button type="button" class="color-swatch ${editor.colorName === color.name ? 'is-active' : ''}" style="--swatch:${color.value}" data-editor-color="${color.name}" aria-label="${color.name} color" title="${color.name}"></button>`).join('')}</div></section>
          <section class="editor-section schedule-section">
            <div class="schedule-presets"><span class="editor-label">DAYS</span><div><button type="button" data-days-preset="every">EVERY DAY</button><button type="button" data-days-preset="weekdays">WEEKDAYS</button><button type="button" data-days-preset="weekends">WEEKENDS</button></div></div>
            <div class="editor-days" style="--editor-habit:${editor.color}">${week.map(({ day }) => `<button type="button" class="${editor.scheduleDays.includes(day) ? 'is-active' : ''}" data-editor-day="${day}">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][week.findIndex((item) => item.day === day)]}</button>`).join('')}</div>
          </section>
          <div class="editor-footer-sticky">
            <div class="editor-save-sticky"><button class="add-habit-button" type="submit" ${hasChanges ? '' : 'disabled'}>${creating ? 'Add habit' : 'Save changes'}</button></div>
            ${!creating && selected ? `<div class="editor-secondary-actions"><button class="text-button" type="button" data-habit-archive>${selected.archived ? 'Restore habit' : 'Archive habit'}</button><button class="text-button habit-pause-button" type="button" data-habit-pause="${selected.id}" aria-label="${selectedPaused ? 'Resume' : 'Pause'} ${escapeAttribute(selected.name)}">${selectedPaused ? 'Resume habit' : 'Pause habit'}</button></div>` : ''}
            ${!creating && selected ? `<section class="editor-danger-zone"><span class="editor-label">DANGER ZONE</span><button class="text-button habit-delete-button" type="button" data-habit-delete>Delete habit</button></section>` : ''}
          </div>
        </form>
      </aside>`;

  if (editorOnly) return `<div class="habit-editor-overlay${animateEditorOpen ? ' is-opening' : ''}" data-habit-modal-backdrop role="presentation"><section class="habit-editor-dialog" role="dialog" aria-modal="true" aria-label="Create a new habit">${editorPanel}</section></div>`;

  return `
    <div class="habits-layout">
      <section class="panel habits-list-panel">
        <div class="habits-list-header">
          <div class="habits-title"><h1>Habits</h1><span class="habits-subtitle">${filterBy === 'active' ? `<strong>${activeDue} due today</strong> · ${activeDone} done` : filterBy === 'paused' ? 'Paused habits' : 'Archived habits'}</span></div>
          <div class="habits-header-controls"><div class="habit-filter-segment" role="group" aria-label="Filter habits">${([['active', 'Active', activeCount], ['paused', 'Paused', pausedCount], ['archived', 'Archived', archivedCount]] as const).map(([value, label, count]) => `<button type="button" class="${filterBy === value ? 'is-active' : ''}" data-habit-filter="${value}" aria-pressed="${filterBy === value}">${label}<span>${count}</span></button>`).join('')}</div>${habits.length > 8 || forceSearch ? `<label class="habit-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.7"/><path d="m13 13 4 4"/></svg><input type="search" data-habit-search aria-label="Search habits" placeholder="Search" value="${escapeAttribute(searchTerm)}" /><kbd>Ctrl K</kbd></label>` : ''}<button class="soft-button habit-new-button" type="button" data-new-habit>＋ <span>New habit</span></button></div>
        </div>
        <div class="habit-table-head"><button type="button" class="${sortBy === 'name' ? 'is-sorted' : ''}" data-habit-sort="name" aria-label="Sort by name">HABIT${sortBy === 'name' ? '<i aria-hidden="true">↑</i>' : ''}</button><span>DAYS</span><span>LAST 30 DAYS</span><button type="button" class="${sortBy === 'rate' ? 'is-sorted' : ''}" data-habit-sort="rate" aria-label="Sort by rate">RATE${sortBy === 'rate' ? '<i aria-hidden="true">↓</i>' : ''}</button><button type="button" class="${sortBy === 'streak' ? 'is-sorted' : ''}" data-habit-sort="streak" aria-label="Sort by streak">STREAK${sortBy === 'streak' ? '<i aria-hidden="true">↓</i>' : ''}</button></div>
        <div class="habit-list" data-habit-list>${rows || '<p class="empty-habits">No habits in this view.</p>'}<p class="empty-habits" data-search-empty hidden>No habits match your search.</p></div>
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

export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function hasHabitDraftChanges(draft: HabitDraft, habit: Habit): boolean {
  const days = (value: Weekday[]) => [...value].sort((a, b) => a - b).join(',');
  return draft.name.trim() !== habit.name
    || draft.icon !== habit.icon || draft.color !== habit.color || draft.colorName !== habit.colorName
    || days(draft.scheduleDays) !== days(habit.scheduleDays) || draft.timeOfDay !== habit.timeOfDay
    || draft.type !== habit.type || draft.target !== habit.target || draft.unit !== habit.unit;
}
