import type { AppView } from '../../app/app';

export function renderHeader(completed: number, total: number, activeView: AppView, perfectStreak: number): string {
  const tabs: Array<{ id: AppView; label: string; icon: string }> = [
    { id: 'today', label: 'Today', icon: '/icons/today.svg' },
    { id: 'habits', label: 'Habits', icon: '/icons/habits.svg' },
    { id: 'year', label: 'Year', icon: '/icons/year.svg' },
    { id: 'insights', label: 'Insights', icon: '/icons/insights.svg' },
  ];

  return `
    <header class="topbar">
      <div class="topbar-left">
        <a class="brand" href="#today" aria-label="Habitlark home">
          <img class="brand-mark" src="/icons/logo.svg" alt="" />
          <span>Habitlark</span>
        </a>
        <nav class="primary-nav" aria-label="Main navigation">
          ${tabs.map(({ id, label, icon }) => `
            <button class="nav-tab ${activeView === id ? 'is-active' : ''}" type="button" data-view="${id}" ${activeView === id ? 'aria-current="page"' : ''}>
              <img src="${icon}" alt="" /><span>${label}</span>
            </button>
          `).join('')}
        </nav>
      </div>

      <div class="header-right">
        <div class="header-status" aria-label="Today's progress">
          <span class="status-ring" style="--progress: ${Math.round((completed / total) * 100)}%"></span>
          <strong>${completed}/${total}</strong><span>today</span>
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
