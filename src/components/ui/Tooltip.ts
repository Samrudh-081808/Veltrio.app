export function mountTooltipLayer(root: HTMLElement): () => void {
  const tooltip = document.createElement('div');
  tooltip.className = 'veltrio-tooltip';
  tooltip.id = 'veltrio-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  document.body.append(tooltip);

  let activeTarget: HTMLElement | null = null;
  let originalDescription: string | null = null;
  let timer: number | undefined;

  const findTarget = (target: EventTarget | null): HTMLElement | null => target instanceof Element
    ? target.closest<HTMLElement>('[title], [data-veltrio-tooltip]')
    : null;

  const hide = (): void => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
    if (activeTarget) {
      if (originalDescription === null) activeTarget.removeAttribute('aria-describedby');
      else activeTarget.setAttribute('aria-describedby', originalDescription);
    }
    tooltip.classList.remove('is-visible');
    tooltip.hidden = true;
    activeTarget = null;
    originalDescription = null;
  };

  const show = (target: HTMLElement, immediate: boolean): void => {
    if (activeTarget === target) return;
    hide();
    const text = target.dataset.veltrioTooltip ?? target.getAttribute('title');
    if (!text) return;
    target.dataset.veltrioTooltip = text;
    target.removeAttribute('title');
    activeTarget = target;
    originalDescription = target.getAttribute('aria-describedby');
    target.setAttribute('aria-describedby', originalDescription ? `${originalDescription} ${tooltip.id}` : tooltip.id);
    timer = window.setTimeout(() => {
      timer = undefined;
      if (activeTarget !== target || !target.isConnected) return hide();
      tooltip.textContent = text;
      tooltip.hidden = false;
      const bounds = target.getBoundingClientRect();
      const tipBounds = tooltip.getBoundingClientRect();
      const leftOfTarget = bounds.left - tipBounds.width - 9;
      const showLeft = Boolean(target.closest('.profile-menu')) && !target.matches('[data-profile-toggle]') && leftOfTarget >= 8;
      const left = showLeft
        ? leftOfTarget
        : Math.max(12, Math.min(bounds.left + bounds.width / 2 - tipBounds.width / 2, window.innerWidth - tipBounds.width - 12));
      const above = bounds.top - tipBounds.height - 9;
      const showBelow = !showLeft && above < 8;
      const top = showLeft
        ? Math.max(8, Math.min(bounds.top + (bounds.height - tipBounds.height) / 2, window.innerHeight - tipBounds.height - 8))
        : showBelow ? Math.min(window.innerHeight - tipBounds.height - 8, bounds.bottom + 9) : above;
      const arrowLeft = Math.max(8, Math.min(bounds.left + bounds.width / 2 - left - 4, tipBounds.width - 16));
      const arrowTop = Math.max(8, Math.min(bounds.top + bounds.height / 2 - top - 4, tipBounds.height - 16));
      tooltip.classList.toggle('is-below', showBelow);
      tooltip.classList.toggle('is-left', showLeft);
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${Math.max(8, top)}px`;
      tooltip.style.setProperty('--tooltip-arrow-left', `${arrowLeft}px`);
      tooltip.style.setProperty('--tooltip-arrow-top', `${arrowTop}px`);
      requestAnimationFrame(() => {
        if (activeTarget === target && !tooltip.hidden) tooltip.classList.add('is-visible');
      });
    }, immediate ? 0 : 320);
  };

  root.addEventListener('pointerover', (event) => {
    const target = findTarget(event.target);
    if (!target || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) return;
    show(target, false);
  });
  root.addEventListener('pointerout', (event) => {
    const target = findTarget(event.target);
    if (!target || target !== activeTarget || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) return;
    hide();
  });
  root.addEventListener('focusin', (event) => {
    const target = findTarget(event.target);
    if (target) show(target, true);
  });
  root.addEventListener('focusout', (event) => {
    const target = findTarget(event.target);
    if (!target || target !== activeTarget || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) return;
    hide();
  });
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  return hide;
}
