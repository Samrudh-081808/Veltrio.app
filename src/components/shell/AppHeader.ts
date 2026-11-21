import type { AppView } from '../../app/app';

export function renderHeader(activeView: AppView): string {
  const tabs: Array<{ id: AppView; label: string; icon: string }> = [
    { id: 'today', label: 'Today', icon: '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h3"/>' },
    { id: 'habits', label: 'Habits', icon: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>' },
    { id: 'year', label: 'Year', icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><rect x="8" y="8" width="2" height="2"/><rect x="14" y="8" width="2" height="2"/><rect x="8" y="14" width="2" height="2"/><rect x="14" y="14" width="2" height="2"/>' },
    { id: 'insights', label: 'Insights', icon: '<path d="M4 20V11M10 20V5M16 20v-8M22 20V8"/>' },
    { id: 'milestones', label: 'Milestones', icon: '<path d="M8 4h8v4a4 4 0 0 1-8 0V4ZM8 6H5v2a4 4 0 0 0 4 4m7-6h3v2a4 4 0 0 1-4 4m-3 0v4m-4 4h8m-7-4h6v4H9z"/>' },
  ];
  return `
    <header class="topbar">
      <div class="topbar-left">
        <a class="brand" href="#today" aria-label="Veltrio home">
          <img class="brand-mark" src="/icons/veltrio-refined-mark.svg" alt="" />
          <span>Veltrio</span>
        </a>
        <nav class="primary-nav" aria-label="Main navigation">
          ${tabs.map(({ id, label, icon }) => {
            const comingSoon = id === 'milestones';
            const tooltipText = ({ today: 'Today’s habits', habits: 'Manage habits', year: 'Yearly progress', insights: 'Habit insights', milestones: 'Coming soon' } as const)[id];
            return `
              <button class="nav-tab ${activeView === id && !comingSoon ? 'is-active' : ''} ${comingSoon ? 'nav-tab--coming-soon' : ''}" type="button" aria-describedby="nav-tooltip-${id}" ${comingSoon ? 'aria-disabled="true" aria-label="Milestones, coming soon"' : `data-view="${id}" ${activeView === id ? 'aria-current="page"' : ''}`}>
                <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><span>${label}</span>
                <span class="nav-tab-tooltip" id="nav-tooltip-${id}" role="tooltip">${tooltipText}</span>
              </button>
            `;
          }).join('')}
        </nav>
      </div>

      <div class="header-right">
        <div class="header-actions">
          <button class="icon-button" type="button" aria-label="Settings" title="Settings" data-settings-toggle><img class="icon-image" src="/icons/settings.svg" alt="" /></button>
          <button class="avatar-button" type="button" aria-label="Profile">L</button>
        </div>
      </div>
    </header>
  `;
}
