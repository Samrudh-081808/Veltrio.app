(() => {
  const gate = document.getElementById('viewport-gate');
  const card = gate?.querySelector('.viewport-gate-card');
  if (!gate || !card) return;

  const minWidth = 760;
  const minHeight = 540;
  const pageElements = [...document.body.children].filter((element) => element !== gate);
  const originalInert = new Map(pageElements.map((element) => [element, element.inert]));
  let isLimited = false;
  let previousFocus = null;

  const checkViewport = () => {
    const isTooSmall = window.innerWidth < minWidth || window.innerHeight < minHeight;
    gate.hidden = !isTooSmall;
    document.body.classList.toggle('viewport-limited', isTooSmall);

    if (isTooSmall && !isLimited) {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      pageElements.forEach((element) => { element.inert = true; });
      card.focus({ preventScroll: true });
    } else if (!isTooSmall && isLimited) {
      pageElements.forEach((element) => { element.inert = originalInert.get(element) ?? false; });
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
      previousFocus = null;
    }
    isLimited = isTooSmall;
  };

  gate.querySelector('[data-viewport-recheck]')?.addEventListener('click', checkViewport);
  window.addEventListener('resize', checkViewport, { passive: true });
  window.addEventListener('orientationchange', checkViewport, { passive: true });
  window.visualViewport?.addEventListener('resize', checkViewport, { passive: true });
  checkViewport();
})();
