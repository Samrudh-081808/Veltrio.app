import type { AppPreferences, ThemeName } from '../../features/habits/habit-storage';

const themes: Array<{ id: ThemeName; label: string; swatch: string }> = [
  { id: 'dark', label: 'Dark', swatch: '#19191c' },
  { id: 'light', label: 'Light', swatch: '#f1f0ec' },
  { id: 'warm', label: 'Warm', swatch: '#28231f' },
];

export function renderSettingsPanel(preferences: AppPreferences): string {
  return `
    <aside class="settings-popover" aria-label="Settings">
      <div class="settings-popover-head"><div><span class="eyebrow">YOUR SPACE</span><h2>Settings</h2></div><button type="button" class="settings-close" data-settings-close aria-label="Close settings">×</button></div>
      <label class="settings-field">Name<input type="text" value="${escapeHtml(preferences.name)}" maxlength="32" data-preference-name /></label>
      <label class="settings-field">Week starts<select data-week-start><option value="monday" ${preferences.weekStartsMonday ? 'selected' : ''}>Monday</option><option value="sunday" ${!preferences.weekStartsMonday ? 'selected' : ''}>Sunday</option></select></label>
      <section class="settings-field"><span>Theme</span><div class="theme-options">${themes.map((theme) => `<button type="button" class="theme-option ${preferences.theme === theme.id ? 'is-active' : ''}" data-theme-choice="${theme.id}"><i style="--theme-swatch:${theme.swatch}"></i>${theme.label}</button>`).join('')}</div></section>
      <div class="settings-divider"></div>
      <button class="settings-action" type="button" data-export-data>⇩ <span>Export data as JSON</span></button>
      <label class="settings-action import-action">⇧ <span>Import JSON backup</span><input type="file" accept="application/json,.json" data-import-data /></label>
      <button class="settings-action" type="button" data-load-sample>↺ <span>Load sample year</span></button>
      <button class="settings-action is-danger" type="button" data-reset-data>⌫ <span>Start fresh</span></button>
      <p class="settings-footnote">Your habits are saved in this browser.</p>
    </aside>
  `;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
