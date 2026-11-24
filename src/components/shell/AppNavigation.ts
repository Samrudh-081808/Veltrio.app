import type { AppView } from '../../app/app';

const tabs: Array<{ id: AppView; label: string; icon: string }> = [
  { id: 'today', label: 'Today', icon: '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h3"/>' },
  { id: 'habits', label: 'Habits', icon: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>' },
  { id: 'year', label: 'Year', icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><rect x="8" y="8" width="2" height="2"/><rect x="14" y="8" width="2" height="2"/><rect x="8" y="14" width="2" height="2"/><rect x="14" y="14" width="2" height="2"/>' },
  { id: 'insights', label: 'Insights', icon: '<path d="M4 20V11M10 20V5M16 20v-8M22 20V8"/>' },
  { id: 'goals', label: 'Goals', icon: '<path d="M12 3v4m0 0a5 5 0 1 0 5 5m-5-5a5 5 0 1 1-5 5m5-5v5l3 2m-8 6h10"/>' },
];

export function renderNavigation(activeView: AppView): string {
  return `
    <nav class="primary-nav" aria-label="Main navigation">
      ${tabs.map(({ id, label, icon }) => {
        const tooltipText = ({ today: 'Today’s habits', habits: 'Manage habits', year: 'Yearly progress', insights: 'Habit insights', goals: 'Small wins and long-term plans' } as const)[id];
        return `
          <button class="nav-tab ${activeView === id ? 'is-active' : ''}" type="button" aria-describedby="nav-tooltip-${id}" data-view="${id}" ${activeView === id ? 'aria-current="page"' : ''}>
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>
            <span>${label}</span>
            <span class="nav-tab-tooltip" id="nav-tooltip-${id}" role="tooltip">${tooltipText}</span>
          </button>
        `;
      }).join('')}
    </nav>
  `;
}
