export interface SmoothCursorController {
  isEnabled(): boolean;
  setEnabled(enabled: boolean): void;
  toggle(): boolean;
}

export const smoothCursorSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 54" fill="none" focusable="false" aria-hidden="true"><g><path d="M42.6817 41.1495 27.5103 6.79925c-.7834-1.77368-3.3021-1.77367-4.1176 0L7.59814 41.1495c-.83981 1.8264.929 3.7407 2.81436 3.0459l13.9632-5.1458a2.32 2.32 0 0 1 1.5665 0l13.8699 5.1458c1.8728.6948 3.6763-1.2195 2.8696-3.0459Z" fill="var(--color-warm-white)"/><path d="m43.7146 40.6933-15.1715-34.35024c-1.1875-2.68878-4.9659-2.6479-6.1763-.01551L6.57226 40.6778c-1.25886 2.7374 1.40012 5.6202 4.23074 4.5771l13.9632-5.1459a1.29 1.29 0 0 1 .7832-.0008l13.8699 5.1458c2.8068 1.0413 5.5068-1.8193 4.2953-4.5607Z" stroke="#000000" stroke-width="2.25825"/></g></svg>';

let mountedController: SmoothCursorController | null = null;
const preferenceKey = 'veltrio-smooth-cursor-enabled';

function readPreference(): boolean {
  // A new visitor gets the native cursor. Smooth cursor starts only after an explicit opt-in.
  try { return window.localStorage.getItem(preferenceKey) === 'true'; }
  catch { return false; }
}

export function mountSmoothCursor(toggleButton?: HTMLButtonElement | null): SmoothCursorController | null {
  const finePointer = window.matchMedia('(any-pointer: fine)');
  if (!finePointer.matches) {
    if (toggleButton) {
      toggleButton.disabled = true;
      toggleButton.setAttribute('aria-pressed', 'false');
      toggleButton.setAttribute('aria-label', 'Smooth cursor unavailable on this device');
      toggleButton.title = 'Smooth cursor unavailable on this device';
    }
    return null;
  }
  if (mountedController) return mountedController;
  if (document.querySelector('.veltrio-smooth-cursor')) return null;

  const cursor = document.createElement('div');
  cursor.className = 'veltrio-smooth-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = smoothCursorSvg;
  document.documentElement.append(cursor);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const damping = 45;
  const stiffness = 400;
  let x = 0;
  let y = 0;
  let targetX = 0;
  let targetY = 0;
  let velocityX = 0;
  let velocityY = 0;
  let lastTime = 0;
  let lastPointerTime = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let targetRotation = 0;
  let rotation = 0;
  let rotationVelocity = 0;
  let scale = 1;
  let targetScale = 1;
  let scaleVelocity = 0;
  let scaleTimeout = 0;
  let frame = 0;
  let visible = false;

  const paint = (): void => {
    cursor.style.setProperty('--smooth-x', `${x}px`);
    cursor.style.setProperty('--smooth-y', `${y}px`);
    cursor.style.setProperty('--smooth-rotation', `${rotation}deg`);
    cursor.style.setProperty('--smooth-scale', `${scale}`);
  };

  const stopFrame = (): void => {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    lastPointerTime = 0;
  };

  const hide = (): void => {
    visible = false;
    cursor.classList.remove('is-visible', 'is-interactive');
    stopFrame();
  };

  let enabled = readPreference();
  const updateToggle = (): void => {
    if (!toggleButton) return;
    const action = enabled ? 'off' : 'on';
    toggleButton.setAttribute('aria-pressed', String(enabled));
    toggleButton.setAttribute('aria-label', `Turn smooth cursor ${action}`);
    toggleButton.title = `Smooth cursor ${enabled ? 'on' : 'off'}; click to turn ${action}`;
  };
  const setEnabled = (next: boolean): void => {
    enabled = next;
    try { window.localStorage.setItem(preferenceKey, String(enabled)); } catch { /* Keep the choice for this session when storage is unavailable. */ }
    document.body.classList.toggle('has-smooth-cursor', enabled);
    if (!enabled) hide();
    updateToggle();
  };
  toggleButton?.addEventListener('click', () => setEnabled(!enabled));
  setEnabled(enabled);

  const animate = (time: number): void => {
    if (!visible) return;
    const delta = lastTime ? Math.min((time - lastTime) / 1000, .032) : 0;
    lastTime = time;
    const accelerationX = (targetX - x) * stiffness - velocityX * damping;
    const accelerationY = (targetY - y) * stiffness - velocityY * damping;
    velocityX += accelerationX * delta;
    velocityY += accelerationY * delta;
    x += velocityX * delta;
    y += velocityY * delta;
    const rotationAcceleration = (targetRotation - rotation) * 300 - rotationVelocity * 60;
    rotationVelocity += rotationAcceleration * delta;
    rotation += rotationVelocity * delta;
    const scaleAcceleration = (targetScale - scale) * 500 - scaleVelocity * 35;
    scaleVelocity += scaleAcceleration * delta;
    scale += scaleVelocity * delta;
    if (reduceMotion) {
      x = targetX;
      y = targetY;
      velocityX = 0;
      velocityY = 0;
      rotation = targetRotation;
      rotationVelocity = 0;
      scale = targetScale;
      scaleVelocity = 0;
    }
    paint();
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > .08 || Math.abs(velocityX) + Math.abs(velocityY) > .08 || Math.abs(targetRotation - rotation) > .01 || Math.abs(rotationVelocity) > .01 || Math.abs(targetScale - scale) > .001 || Math.abs(scaleVelocity) > .001) {
      frame = window.requestAnimationFrame(animate);
    } else {
      x = targetX;
      y = targetY;
      velocityX = 0;
      velocityY = 0;
      rotation = targetRotation;
      rotationVelocity = 0;
      scale = targetScale;
      scaleVelocity = 0;
      paint();
      frame = 0;
      lastTime = 0;
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (!enabled || event.pointerType === 'touch') return;
    targetX = event.clientX;
    targetY = event.clientY;
    const now = performance.now();
    if (lastPointerTime) {
      const elapsed = now - lastPointerTime;
      if (elapsed > 0) {
        const pointerVelocityX = (event.clientX - lastPointerX) / elapsed;
        const pointerVelocityY = (event.clientY - lastPointerY) / elapsed;
        if (Math.hypot(pointerVelocityX, pointerVelocityY) > .1) {
          const angle = Math.atan2(pointerVelocityY, pointerVelocityX) * 180 / Math.PI + 90;
          let angleDiff = angle - targetRotation;
          if (angleDiff > 180) angleDiff -= 360;
          if (angleDiff < -180) angleDiff += 360;
          targetRotation += angleDiff;
          targetScale = .95;
          if (scaleTimeout) window.clearTimeout(scaleTimeout);
          scaleTimeout = window.setTimeout(() => { targetScale = 1; if (!frame && visible) frame = window.requestAnimationFrame(animate); }, 150);
        }
      }
    }
    lastPointerTime = now;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    if (!visible) {
      x = targetX;
      y = targetY;
      velocityX = 0;
      velocityY = 0;
      visible = true;
      cursor.classList.add('is-visible');
    }
    if (!frame) frame = window.requestAnimationFrame(animate);
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerout', (event) => {
    if (event.relatedTarget === null) hide();
  });
  window.addEventListener('blur', hide);
  mountedController = {
    isEnabled: () => enabled,
    setEnabled,
    toggle: () => {
      setEnabled(!enabled);
      return enabled;
    },
  };
  return mountedController;
}
