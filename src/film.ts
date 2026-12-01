/**
 * Film look of the landing page:
 * - background films load only when their section comes into view, and pause outside it;
 *   with reduced motion only the posters are shown (the videos never load)
 * - "Film ansehen": the launch film in a full-screen overlay (loads on open, X and Escape close)
 * - sections fade in with a light blur when they come into view
 * - the navigation turns white while it sits over the dark hero
 */
import { mountGrain } from './components/film-grain';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// data saver: posters only
const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/* 1. background films */
export function initFilmBackgrounds(): void {
  const videos = [...document.querySelectorAll<HTMLVideoElement>('video[data-film-src]')];
  if (reduceMotion || saveData) return; // the poster stays
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting) {
          if (!v.src) {
            v.src = v.dataset.filmSrc!;
            v.addEventListener('playing', () => v.classList.add('is-playing'), { once: true });
          }
          v.play().catch(() => {
            /* autoplay blocked: the poster stays */
          });
        } else if (v.src) v.pause();
      }
    },
    { rootMargin: '200px 0px' },
  );
  const begin = () => videos.forEach((v) => io.observe(v));
  // the films wait for the title sequence (index.html), so its clip has the connection to itself
  const w = window as Window & { __pfIntroDone?: boolean };
  if (document.getElementById('intro') && !w.__pfIntroDone) window.addEventListener('pf-intro-done', begin, { once: true });
  else begin();
}

/* 2. the launch film */
export function initFilmOverlay(): void {
  const dialog = document.querySelector<HTMLDialogElement>('[data-film-dialog]');
  const open = document.querySelector<HTMLButtonElement>('[data-film-open]');
  const video = dialog?.querySelector<HTMLVideoElement>('video[data-film-main]');
  if (!dialog || !open || !video) return;
  open.addEventListener('click', () => {
    if (!video.src) video.src = video.dataset.filmMain!;
    dialog.showModal();
    video.currentTime = 0;
    video.play().catch(() => {
      /* the controls are there to start it */
    });
  });
  const close = () => dialog.close();
  dialog.querySelector('[data-film-close]')?.addEventListener('click', close);
  // a click on the dark area around the film closes it too
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  // Escape closes the dialog natively; the film stops in every case
  dialog.addEventListener('close', () => {
    video.pause();
    open.focus();
  });
}

/* 3. sections: short fade with a light blur */
export function initSectionReveal(): void {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  const sections = [...document.querySelectorAll<HTMLElement>('main > .section, .founder__quote, .footer')].filter(
    (el) => el.getBoundingClientRect().top > window.innerHeight * 0.9, // what is already on screen stays as it is
  );
  document.documentElement.classList.add('film-reveal');
  sections.forEach((el) => el.classList.add('film-in'));
  // once faded in, the reveal classes go: no filter (not even blur(0)) stays on the section
  const done = (el: Element) => el.classList.remove('film-in', 'is-shown');
  const show = (el: Element) => {
    el.classList.add('is-shown');
    window.setTimeout(() => done(el), 700); // the fade takes 0.5 s
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        show(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0 },
  );
  sections.forEach((el) => io.observe(el));
  // anything already in view after a reload or a jump to an anchor shows at once
  requestAnimationFrame(() =>
    sections.forEach((el) => {
      if (el.classList.contains('film-in') && el.getBoundingClientRect().top < window.innerHeight * 0.92) {
        io.unobserve(el);
        show(el);
      }
    }),
  );
}

/* 4. white navigation over the dark scenes (hero, Warum, Netzwerk, quote, footer) */
export function initFilmNav(): void {
  const scenes = [...document.querySelectorAll<HTMLElement>('.film-dark')];
  if (!scenes.length) return;
  const root = document.documentElement;
  const under = new Set<Element>();
  let io: IntersectionObserver | null = null;
  // a one pixel line at the height of the nav: white while a dark scene is under it
  const watch = () => {
    io?.disconnect();
    under.clear();
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) under.add(e.target);
          else under.delete(e.target);
        }
        root.classList.toggle('nav-on-film', under.size > 0);
      },
      { rootMargin: `-56px 0px -${Math.max(0, window.innerHeight - 57)}px 0px`, threshold: 0 },
    );
    scenes.forEach((el) => io!.observe(el));
  };
  watch();
  let last = window.innerHeight;
  window.addEventListener('resize', () => {
    if (window.innerHeight === last) return;
    last = window.innerHeight;
    watch();
  });
}

/* 5. fine film grain (src/components/film-grain.ts, src/styles/grain.css): only on pictures and
   films. Films 0.6, photos 0.5. Paper sections and plain dark areas stay smooth. */
export function initFilmGrain(): void {
  document.querySelectorAll<HTMLElement>('.film-bg').forEach((el) => mountGrain(el, 0.6)); // hero, Warum, quote
  document.querySelectorAll<HTMLElement>('[data-film-dialog]').forEach((el) => mountGrain(el, 0.6)); // the launch film
  document.querySelectorAll<HTMLElement>('.polaroid__img').forEach((el) => mountGrain(el, 0.5)); // polaroids (and their clip)
  // the globe: one grain layer over the whole Netzwerk section, edge to edge, so there is no grainy
  // box with hard edges around the globe (the canvas only spans the content width)
  document.querySelectorAll<HTMLElement>('.network.film-dark').forEach((el) => mountGrain(el, 0.5).classList.add('network__grain'));
}
