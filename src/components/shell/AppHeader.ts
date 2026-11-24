import type { AppView } from '../../app/app';

const profileIcons = {
  upload: '<path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5"/><path d="M5 13.5v4A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-4"/>',
  remove: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  switch: '<path d="M4 7h13l-3.5-3.5M20 17H7l3.5 3.5"/><path d="M17 7l-3.5 3.5M7 17l3.5-3.5"/>',
  signout: '<path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10"/><path d="M13 8l4 4-4 4m4-4H8"/>',
} as const;

function profileIcon(name: keyof typeof profileIcons): string {
  return `<svg class="profile-menu-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${profileIcons[name]}</svg>`;
}

export function renderHeader(
  activeView: AppView,
  profileName = 'Veltrio user',
  avatarUrl?: string,
  accountEmail?: string,
  accountUserId?: string,
  profileOpen = false,
): string {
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
        <button class="install-app-button app-install-button" type="button" data-install-app aria-label="Install Veltrio" title="Install Veltrio" hidden>
          <img src="/icons/veltrio-refined-mark.svg" alt="" />
          <span>Install Veltrio</span>
        </button>
        <div class="header-actions">
          <button class="icon-button" type="button" aria-label="Settings" data-veltrio-tooltip="Settings" data-settings-toggle><img class="icon-image" src="/icons/settings.svg" alt="" /></button>
          <div class="profile-menu-wrap">
            <button class="avatar-button${avatarUrl ? ' has-photo' : ''}" type="button" aria-label="Open account menu" aria-haspopup="true" aria-expanded="${profileOpen}" data-veltrio-tooltip="Open your account menu" data-profile-toggle>${avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="" />` : escapeHtml(profileName.trim().charAt(0).toUpperCase() || 'V')}</button>
            <section class="profile-menu" aria-label="Account menu" ${profileOpen ? '' : 'hidden'}>
              <button class="profile-menu-close" type="button" aria-label="Close account menu" data-veltrio-tooltip="Close account menu" data-profile-close>×</button>
              <div class="profile-menu-identity">
                <span class="profile-menu-avatar${avatarUrl ? ' has-photo' : ''}">${avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="" />` : escapeHtml(profileName.trim().charAt(0).toUpperCase() || 'V')}</span>
                <span><strong>${escapeHtml(profileName || 'Veltrio user')}</strong><small>${escapeHtml(accountEmail || (accountUserId ? '' : 'Saved on this device'))}</small></span>
              </div>
              <label class="profile-name-field" data-veltrio-tooltip="This name appears in your greeting and profile.">Display name<input type="text" value="${escapeHtml(profileName)}" maxlength="32" autocomplete="name" data-profile-name /></label>
              ${accountUserId ? `<label class="profile-menu-action profile-photo-action" data-veltrio-tooltip="Upload a JPG, PNG, or WebP photo up to 2 MB."><span class="profile-menu-action-icon">${profileIcon('upload')}</span><span>Upload profile photo</span><input type="file" accept="image/png,image/jpeg,image/webp" data-profile-photo /></label>${avatarUrl ? `<button class="profile-menu-action profile-menu-remove-photo" type="button" data-veltrio-tooltip="Remove your uploaded profile photo." data-remove-profile-photo><span class="profile-menu-action-icon">${profileIcon('remove')}</span><span>Remove profile photo</span></button>` : `<span class="profile-menu-tooltip-wrap" tabindex="0" aria-label="Add a profile photo before removing one" data-veltrio-tooltip="Add a profile photo before removing one."><button class="profile-menu-action profile-menu-remove-photo" type="button" disabled><span class="profile-menu-action-icon">${profileIcon('remove')}</span><span>Remove profile photo</span></button></span>`}` : ''}
              <div class="profile-menu-divider"></div>
              ${accountUserId && accountEmail?.startsWith('@') ? '<p class="profile-menu-note">Anyone with your username and secret word can open this space. Keep both private.</p>' : accountUserId ? '<p class="profile-menu-note">Your routines are synced to your Veltrio account.</p>' : '<p class="profile-menu-note">Your routines stay on this device.</p>'}
              ${accountUserId ? `<button class="profile-menu-action" type="button" data-veltrio-tooltip="Sign in with a different account." data-switch-account><span class="profile-menu-action-icon">${profileIcon('switch')}</span><span>Switch account</span></button><button class="profile-menu-action profile-menu-signout" type="button" data-veltrio-tooltip="Sign out of this account." data-sign-out><span class="profile-menu-action-icon">${profileIcon('signout')}</span><span>Sign out</span></button><button class="profile-menu-action profile-menu-delete-account" type="button" data-delete-account><span class="profile-menu-action-icon">${profileIcon('remove')}</span><span>Delete account and data</span></button>` : ''}
            </section>
          </div>
        </div>
      </div>
    </header>
  `;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}
