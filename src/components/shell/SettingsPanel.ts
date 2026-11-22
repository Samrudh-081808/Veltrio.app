import type { AppPreferences } from '../../features/habits/habit-storage';
import { smoothCursorSvg } from '../ui/SmoothCursor';

const settingsIcons = {
  export: '<path d="M12 3v11m0 0 4-4m-4 4-4-4"/><path d="M5 17v3h14v-3"/>',
  import: '<path d="M12 16V5m0 0L8 9m4-4 4 4"/><path d="M5 16v4h14v-4"/>',
  sample: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M7.5 16v-3m4.5 3V9m4.5 7v-5"/>',
  reset: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
};

function icon(name: keyof typeof settingsIcons): string {
  return `<svg class="settings-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${settingsIcons[name]}</svg>`;
}

export function renderSettingsPanel(preferences: AppPreferences, weekStartOpen = false, isAccount = false, smoothCursorEnabled = false, smoothCursorAvailable = true, usernameOnly = false): string {
  return `
    <aside class="settings-popover" aria-label="Settings">
      <div class="settings-popover-head"><div><span class="eyebrow">YOUR SPACE</span><h2>Settings</h2></div><button type="button" class="settings-close" data-settings-close aria-label="Close settings">×</button></div>
      <div class="settings-field"><span>Week starts</span><div class="week-select">
        <button class="week-select-trigger" type="button" data-week-start-toggle aria-haspopup="listbox" aria-expanded="${weekStartOpen}" aria-controls="week-start-options"><span>${preferences.weekStartsMonday ? 'Monday' : 'Sunday'}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
        <div class="week-select-menu" id="week-start-options" role="listbox" aria-label="Week starts" ${weekStartOpen ? '' : 'hidden'}>
          <button type="button" role="option" tabindex="${preferences.weekStartsMonday ? '0' : '-1'}" aria-selected="${preferences.weekStartsMonday}" class="${preferences.weekStartsMonday ? 'is-selected' : ''}" data-week-start="monday">Monday${preferences.weekStartsMonday ? '<span aria-hidden="true">✓</span>' : ''}</button>
          <button type="button" role="option" tabindex="${!preferences.weekStartsMonday ? '0' : '-1'}" aria-selected="${!preferences.weekStartsMonday}" class="${!preferences.weekStartsMonday ? 'is-selected' : ''}" data-week-start="sunday">Sunday${!preferences.weekStartsMonday ? '<span aria-hidden="true">✓</span>' : ''}</button>
        </div>
      </div></div>
      <div class="settings-divider"></div>
      <button class="settings-action smooth-cursor-setting" type="button" data-smooth-cursor-toggle aria-pressed="${smoothCursorEnabled}" ${smoothCursorAvailable ? '' : 'disabled'}><span class="smooth-cursor-setting-icon">${smoothCursorSvg}</span><span class="smooth-cursor-setting-label">Smooth cursor</span><span class="settings-beta-tag">BETA</span><span class="settings-toggle-track${smoothCursorEnabled ? ' is-on' : ''}" aria-hidden="true"><i></i></span></button>
      <button class="settings-action" type="button" data-export-data>${icon('export')}<span>Export data as JSON</span></button>
      <label class="settings-action import-action">${icon('import')}<span>Import JSON backup</span><input type="file" accept="application/json,.json" data-import-data /></label>
      ${isAccount ? '' : `<button class="settings-action" type="button" data-load-sample>${icon('sample')}<span>Load sample year</span></button>`}
      ${isAccount ? '' : `<button class="settings-action is-danger" type="button" data-reset-data>${icon('reset')}<span>Start fresh</span></button>`}
      <p class="settings-footnote">${usernameOnly ? 'Synced to your username-only space. This browser session is the only recovery method.' : isAccount ? 'Your habits sync securely to your account.' : 'Your habits are saved in this browser.'}</p>
    </aside>
  `;
}

