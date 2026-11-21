const displayedValues = new Map<string, number>();
const animations = new Map<string, number>();

export function mountNumberTickers(root: HTMLElement): void {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  root.querySelectorAll<HTMLElement>('.number-ticker[data-number-key][data-number-value]').forEach((element) => {
    const key = element.dataset.numberKey!;
    const target = Number(element.dataset.numberValue);
    if (!Number.isFinite(target)) return;
    const start = displayedValues.get(key) ?? 0;
    const previousFrame = animations.get(key);
    if (previousFrame !== undefined) cancelAnimationFrame(previousFrame);
    if (reduceMotion || start === target) {
      element.textContent = Math.round(target).toLocaleString();
      displayedValues.set(key, target);
      return;
    }

    const duration = 650;
    let frame = 0;
    const startedAt = performance.now();
    const tick = (now: number): void => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (target - start) * eased);
      element.textContent = current.toLocaleString();
      displayedValues.set(key, current);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else displayedValues.set(key, target);
      animations.set(key, frame);
    };
    frame = requestAnimationFrame(tick);
    animations.set(key, frame);
  });
}
