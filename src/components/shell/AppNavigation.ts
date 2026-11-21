import type { AppView } from '../../app/app';

const tabs: Array<{ id: AppView; label: string; icon: string }> = [
  { id: 'today', label: 'Today', icon: '/icons/today.svg' },
  { id: 'habits', label: 'Habits', icon: '/icons/habits.svg' },
  { id: 'year', label: 'Year', icon: '/icons/year.svg' },
  { id: 'insights', label: 'Insights', icon: '/icons/insights.svg' },
];

export function renderNavigation(activeView: AppView): string {
  return `
    <nav class="primary-nav" aria-label="Main navigation">
      ${tabs.map(({ id, label, icon }) => `
        <button class="nav-tab ${activeView === id ? 'is-active' : ''}" type="button" data-view="${id}" ${activeView === id ? 'aria-current="page"' : ''}>
          <img src="${icon}" alt="" />
          <span>${label}</span>
        </button>
      `).join('')}
    </nav>
  `;
}
