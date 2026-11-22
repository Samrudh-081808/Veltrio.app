import './app/tokens.css';
import './app/globals.css';
import { renderApp } from './app/app';

const root = document.querySelector<HTMLDivElement>('#app');

if (!root) {
  throw new Error('App root element #app was not found.');
}

try {
  renderApp(root);
  initializeStartupSplash(root);
} catch (error) {
  document.querySelector('#startup-splash')?.remove();
  root.inert = false;
  throw error;
}

function initializeStartupSplash(root: HTMLElement): void {
  const splash = document.querySelector<HTMLElement>('#startup-splash');

  if (new URLSearchParams(window.location.search).has('skipIntro')) {
    splash?.remove();
    root.inert = false;
    return;
  }

  const mark = splash?.querySelector<HTMLImageElement>('.startup-splash-mark');
  const title = splash?.querySelector<HTMLElement>('.startup-splash-title');
  const lockup = splash?.querySelector<HTMLElement>('.startup-brand-lockup');
  const targetMark = root.querySelector<HTMLImageElement>('.brand-mark');
  const brand = root.querySelector<HTMLElement>('.brand');
  const brandTitle = brand?.querySelector<HTMLElement>('span');
  const appFrame = root.querySelector<HTMLElement>('.app-frame');
  const continueButton = splash?.querySelector<HTMLButtonElement>('#startup-continue');

  if (!splash || !mark || !title || !lockup || !targetMark || !brand || !brandTitle || !appFrame || !continueButton) {
    splash?.remove();
    root.inert = false;
    return;
  }

  root.inert = true;
  void document.fonts.ready.then(() => {
    if (continueButton.isConnected) continueButton.disabled = false;
  });

  continueButton.addEventListener('click', () => {
    continueButton.disabled = true;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animations: Animation[] = [];
    let unlockTimer: number | undefined;
    const unlockApp = (): void => {
      root.inert = false;
      unlockTimer = undefined;
    };

    if (prefersReducedMotion) {
      animations.push(splash.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 180,
        easing: 'ease-out',
        fill: 'forwards',
      }));
      animations.push(appFrame.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 180,
        easing: 'ease-out',
        fill: 'both',
      }));
      unlockTimer = window.setTimeout(unlockApp, 180);
    } else {
      const lockupRect = lockup.getBoundingClientRect();
      const markFrom = mark.getBoundingClientRect();
      const titleFrom = title.getBoundingClientRect();
      const markTo = targetMark.getBoundingClientRect();
      const titleTo = brandTitle.getBoundingClientRect();
      const buttonRect = continueButton.getBoundingClientRect();
      const rippleX = buttonRect.left + buttonRect.width / 2;
      const rippleY = buttonRect.top + buttonRect.height / 2;
      const maxX = Math.max(rippleX, window.innerWidth - rippleX);
      const maxY = Math.max(rippleY, window.innerHeight - rippleY);
      const rippleRadius = Math.ceil(Math.hypot(maxX, maxY) + 8);
      const titleToStyle = getComputedStyle(brandTitle);
      const moveToHeader = (element: HTMLElement, from: DOMRect, to: DOMRect): Animation => {
        const deltaX = to.left + to.width / 2 - (from.left + from.width / 2);
        const deltaY = to.top + to.height / 2 - (from.top + from.height / 2);
        const scaleX = to.width / from.width;
        const scaleY = to.height / from.height;
        element.style.position = 'fixed';
        element.style.left = `${from.left}px`;
        element.style.top = `${from.top}px`;
        element.style.width = `${from.width}px`;
        element.style.height = `${from.height}px`;
        element.style.margin = '0';
        element.style.zIndex = '100001';
        element.style.transformOrigin = 'center';
        return element.animate([
          { transform: 'translate(0, 0) scale(1, 1)' },
          { transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleX}, ${scaleY})` },
        ], {
          duration: 1500,
          easing: 'cubic-bezier(.25, .46, .45, .94)',
          fill: 'forwards',
        });
      };
      const moveTitleToHeader = (): Animation => {
        const deltaX = titleTo.left + titleTo.width / 2 - (titleFrom.left + titleFrom.width / 2);
        const deltaY = titleTo.top + titleTo.height / 2 - (titleFrom.top + titleFrom.height / 2);
        const scaleX = titleFrom.width / titleTo.width;
        const scaleY = titleFrom.height / titleTo.height;
        title.style.position = 'fixed';
        title.style.left = `${titleFrom.left + (titleFrom.width - titleTo.width) / 2}px`;
        title.style.top = `${titleFrom.top + (titleFrom.height - titleTo.height) / 2}px`;
        title.style.width = `${titleTo.width}px`;
        title.style.height = `${titleTo.height}px`;
        title.style.margin = '0';
        title.style.display = 'grid';
        title.style.placeItems = 'center';
        title.style.whiteSpace = 'nowrap';
        title.style.fontFamily = titleToStyle.fontFamily;
        title.style.fontSize = titleToStyle.fontSize;
        title.style.fontWeight = titleToStyle.fontWeight;
        title.style.letterSpacing = titleToStyle.letterSpacing;
        title.style.lineHeight = titleToStyle.lineHeight;
        title.style.zIndex = '100001';
        title.style.transformOrigin = 'center';
        return title.animate([
          { transform: `translate(0, 0) scale(${scaleX}, ${scaleY})` },
          { transform: `translate(${deltaX}px, ${deltaY}px) scale(1, 1)` },
        ], {
          duration: 1500,
          easing: 'cubic-bezier(.25, .46, .45, .94)',
          fill: 'forwards',
        });
      };

      lockup.style.position = 'fixed';
      lockup.style.left = `${lockupRect.left}px`;
      lockup.style.top = `${lockupRect.top}px`;
      lockup.style.width = `${lockupRect.width}px`;
      lockup.style.height = `${lockupRect.height}px`;
      lockup.style.margin = '0';
      lockup.style.zIndex = '100001';
      lockup.style.pointerEvents = 'none';
      document.body.appendChild(lockup);
      document.body.append(mark, title);
      lockup.remove();
      brand.style.visibility = 'hidden';

      const markFlight = moveToHeader(mark, markFrom, markTo);
      const titleFlight = moveTitleToHeader();
      animations.push(markFlight, titleFlight);
      void Promise.all([markFlight.finished, titleFlight.finished].map((finished) => finished.catch(() => undefined)))
        .then(() => {
          mark.remove();
          title.remove();
          lockup.remove();
          brand.style.visibility = '';
        });

      animations.push(splash.animate([
        { clipPath: `circle(${rippleRadius}px at ${rippleX}px ${rippleY}px)` },
        { clipPath: `circle(0px at ${rippleX}px ${rippleY}px)` },
      ], {
        duration: 1500,
        easing: 'cubic-bezier(.42, 0, .2, 1)',
        fill: 'forwards',
      }));
      animations.push(appFrame.animate([
        { opacity: 0, transform: 'scale(.995)' },
        { opacity: 1, transform: 'scale(1)' },
      ], {
        duration: 460,
        delay: 220,
        easing: 'cubic-bezier(.2, .7, .2, 1)',
        fill: 'both',
      }));
      animations.push(continueButton.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 160,
        easing: 'ease-out',
        fill: 'forwards',
      }));
      unlockTimer = window.setTimeout(unlockApp, 720);
    }

    void Promise.all(animations.map((animation) => animation.finished.catch(() => undefined))).finally(() => {
      if (unlockTimer !== undefined) window.clearTimeout(unlockTimer);
      animations.forEach((animation) => animation.cancel());
      mark.remove();
      title.remove();
      lockup.remove();
      brand.style.visibility = '';
      splash.remove();
      root.inert = false;
      brand.focus({ preventScroll: true });
    });
  }, { once: true });
}
