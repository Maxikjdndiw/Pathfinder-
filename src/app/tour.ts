/**
 * The short tour of the logged-in area: shown once after the onboarding, on the dashboard
 * (tourSeen in the student profile), again via "Tour wiederholen". A plain custom overlay:
 * soft dim, one rounded cutout that glides from element to element, a bubble with one sentence.
 * On phones the real nav sits in the menu, so the tour points at the "Menü" button or at the
 * matching part of the dashboard, scrolled into view. Styles: src/app/tour.css.
 */
interface TourStep {
  title: string;
  text: string;
  /** tried in order; the first visible one is highlighted */
  targets: string[];
  /** a step only shown when its element exists */
  optional?: boolean;
}

const STEPS: TourStep[] = [
  {
    title: 'Start',
    text: 'Hier findest du aktuelle News und kurze Einblicke in verschiedene Berufsfelder, zum Beispiel ein Tag im Leben oder Mythos und Fakt.',
    targets: ['.app-nav [data-nav="start"]', 'section[aria-labelledby="stories-title"]', '[data-dash-ticker]'],
  },
  { title: 'Meine Fristen', text: 'Hier siehst du die Fristen, die du gespeichert hast.', targets: ['.app-nav [data-nav="fristen"]', '#fristen'] },
  {
    title: 'KI-Assistent',
    text: 'Hier sprichst du mit der KI in getrennten Chats: Orientierung, CV und LinkedIn, Praktika und Studium.',
    targets: ['.app-nav [data-nav="ki"]', '[data-sheet-open]'],
  },
  { title: 'Mentor', text: 'Hier schreibst du direkt mit dem Gründer von Pathfinder.', targets: ['.app-nav [data-nav="mentor"]', '[data-sheet-open]'] },
  { title: 'Universitäten', text: 'Hier suchst du selbst nach Universitäten, ohne KI.', targets: ['.app-nav [data-nav="unis"]', '[data-sheet-open]'] },
  { title: 'Denksport', text: 'Hier trainierst du dein Denken mit einem Rätsel.', targets: ['.app-nav [data-nav="denksport"]', '[data-sheet-open]'] },
  { title: 'Dein nächster Schritt', text: 'Und hier geht es für dich weiter.', targets: ['[data-next-step]'], optional: true },
];

const visible = (el: Element | null): el is HTMLElement => {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};
const findTarget = (s: TourStep) => s.targets.map((q) => document.querySelector(q)).find(visible) ?? null;

const PAD = 8;
const isPhone = () => window.matchMedia('(max-width: 640px)').matches;

export function startTour(onEnd: () => void): void {
  if (document.querySelector('.tour')) return;
  const steps = STEPS.filter((s) => !s.optional || findTarget(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prevOverflow = document.documentElement.style.overflow;
  const before = document.activeElement as HTMLElement | null;

  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = `
    <div class="tour__hole" data-tour-hole aria-hidden="true"></div>
    <div class="tour__bubble" role="dialog" aria-modal="true" aria-labelledby="tour-title" data-tour-bubble>
      <span class="tour__arrow" data-tour-arrow aria-hidden="true"></span>
      <h2 class="tour__title" id="tour-title" data-tour-title></h2>
      <p class="tour__text" data-tour-text aria-live="polite"></p>
      <div class="tour__foot">
        <div class="tour__dots" data-tour-dots aria-hidden="true"></div>
        <div class="tour__actions">
          <button type="button" class="tour__skip" data-tour-skip>Überspringen</button>
          <button type="button" class="btn btn--primary tour__next" data-tour-next>Weiter</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  const hole = root.querySelector<HTMLElement>('[data-tour-hole]')!;
  const bubble = root.querySelector<HTMLElement>('[data-tour-bubble]')!;
  const arrow = root.querySelector<HTMLElement>('[data-tour-arrow]')!;
  const title = root.querySelector<HTMLElement>('[data-tour-title]')!;
  const text = root.querySelector<HTMLElement>('[data-tour-text]')!;
  const dots = root.querySelector<HTMLElement>('[data-tour-dots]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-tour-next]')!;
  const skip = root.querySelector<HTMLButtonElement>('[data-tour-skip]')!;
  dots.innerHTML = steps.map(() => '<span class="tour__dot"></span>').join('');

  let i = 0;
  let target: HTMLElement | null = null;
  let finished = false;

  /** puts the cutout on the element and the bubble next to it (phones: at the bottom edge) */
  function place() {
    if (finished) return;
    if (!target) {
      // the end: no cutout, the bubble in the middle
      hole.classList.add('is-off');
      bubble.classList.add('is-center');
      bubble.style.left = bubble.style.top = '';
      arrow.hidden = true;
      return;
    }
    hole.classList.remove('is-off');
    bubble.classList.remove('is-center');
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const phone = isPhone();
    const b = bubble.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    // the visible part of the element: on phones it must stay above the bubble
    const bottomLimit = phone ? vh - b.height - 24 : vh - 8;
    const top = Math.max(8, r.top - PAD);
    const bottom = Math.min(bottomLimit, r.bottom + PAD);
    const left = Math.max(8, r.left - PAD);
    const right = Math.min(vw - 8, r.right + PAD);
    Object.assign(hole.style, { left: `${left}px`, top: `${top}px`, width: `${Math.max(0, right - left)}px`, height: `${Math.max(0, bottom - top)}px` });
    const cx = (left + right) / 2;
    arrow.hidden = false;
    if (phone) {
      bubble.style.left = '';
      bubble.style.top = '';
      arrow.className = 'tour__arrow is-up';
      arrow.style.left = `${Math.min(b.width - 24, Math.max(24, cx - (vw - b.width) / 2))}px`;
      return;
    }
    // below the element if there is room, else above; arrow toward the element
    const below = bottom + 14 + b.height < vh - 8;
    const bx = Math.min(vw - b.width - 16, Math.max(16, cx - b.width / 2));
    const by = below ? bottom + 14 : Math.max(8, top - 14 - b.height);
    bubble.style.left = `${bx}px`;
    bubble.style.top = `${by}px`;
    arrow.className = `tour__arrow ${below ? 'is-up' : 'is-down'}`;
    arrow.style.left = `${Math.min(b.width - 24, Math.max(24, cx - bx))}px`;
  }

  function show(n: number) {
    i = n;
    const s = steps[n];
    const end = n >= steps.length;
    target = end ? null : findTarget(s);
    title.textContent = end ? 'Fertig, viel Spaß' : s.title;
    text.textContent = end ? 'Alles Weitere entdeckst du in deinem Tempo.' : s.text;
    text.hidden = false;
    next.textContent = end ? 'Schließen' : 'Weiter';
    skip.hidden = end;
    dots.hidden = end;
    dots.querySelectorAll('.tour__dot').forEach((d, k) => d.classList.toggle('is-on', k === n));
    // elements in the page (not the fixed header): bring them into view first
    if (target && !target.closest('header')) {
      const r = target.getBoundingClientRect();
      const room = isPhone() ? window.innerHeight * 0.55 : window.innerHeight - 220;
      if (r.top < 90 || r.bottom > room) window.scrollTo({ top: window.scrollY + r.top - 96, behavior: reduce ? 'auto' : 'smooth' });
    }
    if (!reduce) bubble.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
    place();
    // after a smooth scroll the element has moved: follow it
    setTimeout(place, reduce ? 0 : 380);
    next.focus({ preventScroll: true });
  }

  function end() {
    if (finished) return;
    finished = true;
    window.removeEventListener('resize', place);
    window.removeEventListener('scroll', place, true);
    document.removeEventListener('keydown', onKey, true);
    document.documentElement.style.overflow = prevOverflow;
    const done = () => root.remove();
    if (reduce) done();
    else root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).finished.then(done, done);
    before?.focus?.({ preventScroll: true });
    onEnd();
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      end();
    } else if (e.key === 'Tab') {
      // focus stays in the bubble
      const items = [...bubble.querySelectorAll<HTMLElement>('button:not([hidden])')];
      const idx = items.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      items[(idx + (e.shiftKey ? items.length - 1 : 1)) % items.length]?.focus();
    }
  }

  next.addEventListener('click', () => (i >= steps.length ? end() : show(i + 1)));
  skip.addEventListener('click', end);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, true);
  document.addEventListener('keydown', onKey, true);
  if (!reduce) root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
  show(0);
}
