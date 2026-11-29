/**
 * Film look of the app (styles in src/app/film.css). Only looks, no app logic:
 * - login and code pages on desktop: the corridor film on the right loads only once that
 *   panel is visible (it is hidden on phones and on every other screen); with reduced motion
 *   or data saver only its poster shows. Film grain on top (FilmGrain).
 * - the name insert in the mentor chat plays once it comes into view.
 * - saving (a "Speichern" or "Zu Meine Fristen hinzufügen" button): a short "GESPEICHERT" stamp on
 *   the card. It only listens; saving itself stays in main.ts (toggleSaved) exactly as it was.
 */
import { mountFilmGrain } from '../components/film-grain';
import { initLowerThirds } from '../components/lower-third';

export function initAppFilmLook(): void {
  const panel = document.querySelector<HTMLElement>('[data-login-film]');
  const video = panel?.querySelector<HTMLVideoElement>('video[data-film-src]');
  if (panel && video) {
    mountFilmGrain(panel);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    if (!reduce && !saveData) {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) {
          if (!video.getAttribute('src')) video.src = video.dataset.filmSrc!;
          video.play().catch(() => {
            /* autoplay blocked: the poster stays */
          });
        } else if (video.getAttribute('src')) video.pause();
      }).observe(panel);
    }
  }
  initLowerThirds();
  initSaveStamp();
}

/* the stamp: shown after the app's own click handler has run, only when the item is now saved */
function initSaveStamp(): void {
  document.addEventListener('click', (e) => {
    const btn = (e.target as Element | null)?.closest<HTMLButtonElement>('button[data-save]');
    if (!btn) return;
    const id = btn.dataset.save!;
    const before = btn.closest<HTMLElement>('.offer, .dl-card');
    // the app may redraw the cards while saving: wait a frame, then find the card again if needed
    requestAnimationFrame(() => {
      const card =
        before?.isConnected
          ? before
          : [...document.querySelectorAll<HTMLButtonElement>(`button[data-save="${CSS.escape(id)}"]`)]
              .map((b) => b.closest<HTMLElement>('.offer, .dl-card'))
              .find((c): c is HTMLElement => !!c && c.offsetParent !== null);
      const pressed = card?.querySelector<HTMLButtonElement>(`button[data-save="${CSS.escape(id)}"]`) ?? btn;
      if (!card || pressed.getAttribute('aria-pressed') !== 'true') return; // removed again: no stamp
      card.querySelector('.save-stamp')?.remove();
      const stamp = document.createElement('span');
      stamp.className = 'save-stamp';
      stamp.setAttribute('aria-hidden', 'true'); // the button itself already says "Gespeichert"
      stamp.textContent = 'Gespeichert';
      card.classList.add('has-stamp');
      card.appendChild(stamp);
      stamp.addEventListener('animationend', () => {
        stamp.remove();
        if (!card.querySelector('.save-stamp')) card.classList.remove('has-stamp');
      });
    });
  });
}
