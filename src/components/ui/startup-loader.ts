import { gsap } from 'gsap';

const loader = document.querySelector<HTMLElement>('#veltrio-loader');
const progress = document.querySelector<HTMLElement>('#veltrio-loader-progress');
const percent = document.querySelector<HTMLElement>('#veltrio-loader-value');

function playHomeEntrance(): void {
  const hero = document.querySelector<HTMLElement>('#home .hero-copy');
  if (!hero) return;
  const brand = hero.querySelector('.brand-lockup');
  const eyebrow = hero.querySelector('.hero-eyebrow');
  const heading = hero.querySelector('h1');
  const description = hero.querySelector('.hero-description');
  const actions = hero.querySelectorAll('.hero-actions > *');
  const hint = hero.querySelector('.wave-hint');
  const showcase = document.querySelector('#home .hero-showcase');
  const nav = document.querySelector('.site-header');
  gsap.set([nav, brand, eyebrow, heading, description, actions, hint, showcase], { autoAlpha: 0, y: 20 });
  document.documentElement.classList.remove('home-entrance-pending');
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro
    .to(nav, { autoAlpha: 1, y: 0, duration: 0.38 })
    .to(brand, { autoAlpha: 1, y: 0, duration: 0.34 }, '-=0.18')
    .to(eyebrow, { autoAlpha: 1, y: 0, duration: 0.36 }, '-=0.12')
    .to(heading, { autoAlpha: 1, y: 0, duration: 0.48, ease: 'power4.out' }, '-=0.1')
    .to(description, { autoAlpha: 1, y: 0, duration: 0.36 }, '-=0.16')
    .to(actions, { autoAlpha: 1, y: 0, duration: 0.32, stagger: 0.1 }, '-=0.08')
    .to(hint, { autoAlpha: 1, y: 0, duration: 0.3 }, '-=0.04')
    .to(showcase, { autoAlpha: 1, y: 0, duration: 0.56, ease: 'power2.out' }, '-=0.35');
}

if (!loader) {
  playHomeEntrance();
} else if (progress && percent) {
  const mark = loader.querySelector<HTMLElement>('.veltrio-loader-mark-wrap');
  const wordmark = loader.querySelector<HTMLElement>('.veltrio-loader-wordmark');
  const track = loader.querySelector<HTMLElement>('.veltrio-loader-track');
  const state = { value: 0 };
  gsap.set([mark, wordmark, track, percent], { autoAlpha: 0, y: 12 });
  gsap.set(progress, { width: '0%' });

  const timeline = gsap.timeline({
    onComplete: () => gsap.to(loader, {
      yPercent: -105,
      duration: 0.68,
      ease: 'power3.inOut',
      onComplete: () => {
        loader.remove();
        playHomeEntrance();
      },
    }),
  });
  timeline
    .to({}, { duration: 0.08 })
    .to(mark, { autoAlpha: 1, y: 0, scale: 1, duration: 0.38, ease: 'power3.out' })
    .to(wordmark, { autoAlpha: 1, y: 0, duration: 0.34, ease: 'power2.out' }, '-=0.12')
    .to([track, percent], { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.07, ease: 'power2.out' }, '-=0.08')
    .to(state, {
      value: 100,
      duration: 1.15,
      ease: 'sine.inOut',
      onUpdate: () => {
        const value = Math.round(state.value);
        progress.style.width = `${state.value}%`;
        percent.textContent = String(value);
        loader.setAttribute('aria-label', `Loading Veltrio ${value}%`);
      },
    });
}
