(() => {
  const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: minimal-ui)').matches
    || navigator.standalone === true;
  let installPrompt = null;

  const refreshButtons = () => {
    const show = Boolean(installPrompt) && !isInstalled();
    document.querySelectorAll('[data-install-app]').forEach((button) => { button.hidden = !show; });
  };
  const hideButtons = () => document.querySelectorAll('[data-install-app]').forEach((button) => { button.hidden = true; });
  if (isInstalled()) return;

  window.addEventListener('beforeinstallprompt', (event) => {
    if (isInstalled()) { hideButtons(); return; }
    event.preventDefault();
    installPrompt = event;
    refreshButtons();
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    hideButtons();
  });

  document.addEventListener('click', async (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-install-app]') : null;
    if (!(button instanceof HTMLButtonElement)) return;
    if (!installPrompt || isInstalled()) { hideButtons(); return; }
    const prompt = installPrompt;
    installPrompt = null;
    button.disabled = true;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } finally {
      button.disabled = false;
      hideButtons();
    }
  });

  new MutationObserver(refreshButtons).observe(document.documentElement, { childList: true, subtree: true });
  refreshButtons();
})();
