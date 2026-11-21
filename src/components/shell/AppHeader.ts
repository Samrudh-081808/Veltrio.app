import type { AppView } from '../../app/app';
import { fromDateKey } from '../../features/habits/habit-calculations';
import type { DateKey } from '../../features/habits/habit-types';

export function renderHeader(completed: number, total: number, activeView: AppView, perfectStreak: number, selectedDate: DateKey, sampleToday: DateKey): string {
  const tabs: Array<{ id: AppView; label: string; icon: string }> = [
    { id: 'today', label: 'Today', icon: '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h3"/>' },
    { id: 'habits', label: 'Habits', icon: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>' },
    { id: 'year', label: 'Year', icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><rect x="8" y="8" width="2" height="2"/><rect x="14" y="8" width="2" height="2"/><rect x="8" y="14" width="2" height="2"/><rect x="14" y="14" width="2" height="2"/>' },
    { id: 'insights', label: 'Insights', icon: '<path d="M4 20V11M10 20V5M16 20v-8M22 20V8"/>' },
  ];
  const progressLabel = selectedDate === sampleToday
    ? 'today'
    : fromDateKey(selectedDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  return `
    <header class="topbar">
      <div class="topbar-left">
        <a class="brand" href="#today" aria-label="Veltrio home">
          <img class="brand-mark" src="/icons/veltrio-logo.png" alt="" />
          <span>Veltrio</span>
        </a>
        <nav class="primary-nav" aria-label="Main navigation">
          ${tabs.map(({ id, label, icon }) => `
            <button class="nav-tab ${activeView === id ? 'is-active' : ''}" type="button" data-view="${id}" ${activeView === id ? 'aria-current="page"' : ''}>
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><span>${label}</span>
            </button>
          `).join('')}
        </nav>
      </div>

      <div class="header-right">
        <div class="header-status" aria-label="Progress for ${progressLabel}">
          <span class="status-ring" style="--progress: ${total ? Math.round((completed / total) * 100) : 0}%"></span>
          <strong>${completed}/${total}</strong><span>${progressLabel}</span>
        </div>
          <div class="header-streak"><span class="header-fire" aria-hidden="true">🔥</span><strong>${perfectStreak}</strong><span>perfect days</span></div>
        <div class="header-actions">
          <button class="icon-button" type="button" aria-label="Change color theme" title="Change color theme" data-theme-cycle><img class="icon-image" src="/icons/theme.svg" alt="" /></button>
          <button class="icon-button" type="button" aria-label="Settings" title="Settings" data-settings-toggle><img class="icon-image" src="/icons/settings.svg" alt="" /></button>
          <button class="avatar-button" type="button" aria-label="Profile">L</button>
        </div>
      </div>
    </header>
  `;
}
