/**
 * Documentary name inserts ("NAME · ROLLE"): a thin line (about 40 px) draws itself, then the
 * name and role slide in from the left in capitals (0.6 s). Once per insert, when it comes into
 * view. Without JS or with reduced motion the insert simply stands there.
 *
 * Markup: <p class="lower-third" data-lower-third><span class="lower-third__line"></span>
 *         <span class="lower-third__text">Maxi · Gründer</span></p>
 */
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function lowerThirdHTML(text: string): string {
  return `<p class="lower-third" data-lower-third><span class="lower-third__line" aria-hidden="true"></span><span class="lower-third__text">${text}</span></p>`;
}

/** plays the insert (once) */
export function playLowerThird(el: Element | null | undefined): void {
  el?.classList.add('is-played');
}

/** turns the animation on and plays every insert outside `skip` when it comes into view */
export function initLowerThirds(skip?: string): void {
  if (reduceMotion() || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('lt-anim');
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        // after the section's own fade-in (0.5 s), so the line draws on a sharp picture
        window.setTimeout(() => playLowerThird(e.target), 450);
      }
    },
    { threshold: 0.6, rootMargin: '0px 0px -10% 0px' },
  );
  document.querySelectorAll('[data-lower-third]').forEach((el) => {
    if (!skip || !el.closest(skip)) io.observe(el);
  });
}
