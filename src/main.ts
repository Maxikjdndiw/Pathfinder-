import './styles/index.css';
import './styles/film.css'; // film look of the landing page (after the base styles)
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initNavGlass, initNavWave, initSignupLinks } from './common';
import { initScrollStory } from './components/scroll-story';
import { initFaq } from './components/faq';
import './components/topography.css'; // the hero fallback gradient needs it before the WebGL chunk loads
import { initSvgLiquidGlass } from './liquidGlass';
import { mountResultCard } from './quiz/card';
import { ARCHETYPES } from './quiz/content';
import { initFilmBackgrounds, initFilmGrain, initFilmNav, initFilmOverlay, initSectionReveal } from './film';
import { mountGrain } from './components/film-grain';
import { initPolaroidClips } from './components/polaroid-clips';
import { initLowerThirds, lowerThirdHTML, playLowerThird } from './components/lower-third';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Film look: background films, the launch film, section fades, white nav over the hero */
initFilmBackgrounds();
initFilmOverlay();
initSectionReveal();
initFilmNav();
initFilmGrain();

/* "Für wen": field chips play a mini clip in the first polaroid */
initPolaroidClips();

/* documentary name inserts (Wer dahintersteht); the insider cards play theirs below */
initLowerThirds('.card-swap');

/* 1. Every "Kostenlos mitmachen" button uses the one link from src/config.ts */
initSignupLinks();
initNavGlass();

/* Nav links: letter wave on hover/focus (src/common.ts) */
initNavWave();

/* 4. Scroll animations */
if (!reduceMotion) {
  root.classList.add('js-reveal');
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top bottom-=24px', // animate as soon as it enters, so nothing sits half-faded on screen
    once: true,
    // slide-up only (see base.css), text stays fully opaque
    onEnter: (els) =>
      gsap.to(els, { y: 0, duration: 0.45, ease: 'power2.out', stagger: 0.05, overwrite: true }),
  });
}

/* "Wie es funktioniert": pinned scroll story on desktop (src/components/scroll-story.ts) */
const story = document.querySelector<HTMLElement>('[data-story]');
if (story) initScrollStory(story);

/* FAQ accordion */
const faq = document.querySelector<HTMLElement>('[data-faq]');
if (faq) initFaq(faq);

/* Hero: Topography contour lines (React Bits, ported). Ink mode on the white page, accent
   blue. Without WebGL2 the CSS gradient of .hero__topo stays as the fallback. */
{
  const host = document.querySelector<HTMLElement>('[data-hero-topo]');
  if (host) {
    const small = window.matchMedia('(max-width: 899px)').matches;
    const start = () =>
      import('./components/topography').then(({ mountTopography }) => {
        const topo = mountTopography(host, {
          lightMode: true,
          color: '#0066CC',
          // tuned on the page: fewer lines and more fog than the start values read calmer;
          // phones look down more steeply so the lines reach the heading
          lineCount: small ? 16 : 18,
          lineWidth: 1.1,
          elevation: 1,
          foreground: 0.2,
          tilt: small ? 50 : 32,
          speed: 0.2,
          direction: 'forward',
          glow: 0,
          depthOfField: 0.3,
          fog: 0.55,
          hoverEffect: 'lift',
          clickEffect: 'pulse',
          markers: 'none',
          intro: true,
        });
        if (topo) requestAnimationFrame(() => host.classList.add('is-on'));
      });
    // after load, when the page is idle: the first screen never waits for it
    const idle = (cb: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(cb, { timeout: 2000 }) : setTimeout(cb, 300));
    if (document.readyState === 'complete') idle(start);
    else window.addEventListener('load', () => idle(start), { once: true });
  }
}

/* 6. Scroll transition into "Für wen": the hero text fades a little. */
if (!reduceMotion) {
  const mm = gsap.matchMedia();
  const scrub = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  mm.add('(min-width: 900px)', () => {
    gsap.to('[data-hero-text]', { autoAlpha: 0.35, ease: 'none', scrollTrigger: scrub });
  });
  mm.add('(max-width: 899px)', () => {
    gsap.to('[data-hero-text]', { autoAlpha: 0.5, ease: 'none', scrollTrigger: { trigger: '[data-hero-text]', start: 'top top', end: 'bottom top', scrub: true } });
  });
}

/* Liquid glass (SVG refraction) for the field tags. Chromium only; others keep frosted glass. */
const svgGlassTargets = [...document.querySelectorAll<HTMLElement>('.tag')];
const stopSvgGlass = initSvgLiquidGlass(svgGlassTargets);

// Phones: if scrolling gets choppy, fall back to the plain frosted glass.
if (window.matchMedia('(max-width: 760px)').matches && root.classList.contains('has-svg-glass')) {
  const deltas: number[] = [];
  let last = 0;
  let sampling = false;
  const sample = (t: number) => {
    if (last) deltas.push(t - last);
    last = t;
    if (deltas.length < 90) requestAnimationFrame(sample);
    else {
      const sorted = [...deltas].sort((a, b) => a - b);
      if (sorted[Math.floor(sorted.length / 2)] > 24) stopSvgGlass();
    }
  };
  const onFirstScroll = () => {
    if (sampling) return;
    sampling = true;
    window.removeEventListener('scroll', onFirstScroll);
    requestAnimationFrame(sample);
  };
  window.addEventListener('scroll', onFirstScroll, { passive: true });
}

/* 7. Founder badge on a lanyard (React Bits Lanyard, ported). Loaded only when the
   founder section comes near, so it never slows down the first screen. */
const lanyardBox = document.getElementById('founder-lanyard');
if (lanyardBox) {
  const badge = lanyardBox.closest<HTMLElement>('.founder__badge')!;
  const io = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const { founderArtwork } = await import('./lanyard/founderCard');
      const art = await founderArtwork();
      let lanyard = null;
      if (root.classList.contains('has-3d') || reduceMotion) {
        const { createLanyard } = await import('./lanyard/lanyard.js');
        lanyard = createLanyard(lanyardBox, {
          ...art,
          cardColor: '#F5F5F7',
          strapColor: '#1D1D1F',
          finish: 'glossy',
          metal: 'graphite',
          cornerRadius: 0.35,
          size: 0.6,
          strapLength: 0.52,
          strapWidth: 0.7,
          breeze: 0.35,
          damping: 0.55,
        });
      }
      if (lanyard) badge.classList.add('is-live');
      else {
        // no WebGL: a still image of the same card
        lanyardBox.remove();
        const img = new Image();
        img.className = 'founder__still';
        img.src = art.frontImage;
        img.alt = '';
        badge.appendChild(img);
      }
    },
    { rootMargin: '600px 0px' },
  );
  io.observe(lanyardBox);
}

/* 9. Insider tips as a swapping card stack (React Bits CardSwap, ported).
   Only real cards from src/content/mentors.ts. Counter and arrows follow their number;
   with a single card there are no arrows. All cards share the height of the tallest one. */
const insiderStack = document.getElementById('insider-stack');
if (insiderStack) {
  Promise.all([import('./cardSwap'), import('./content/mentors')]).then(([{ createCardSwap, stackBounds }, { MENTORS }]) => {
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const total = String(MENTORS.length).padStart(2, '0');
    const compact = window.matchMedia('(max-width: 560px)').matches;
    const num = (i: number) => `${String(i + 1).padStart(2, '0')} / ${total}`;
    // no photo: the initials (first and last name) in Newsreader on a paper circle
    const initials = (name: string) => {
      const parts = name.trim().split(/\s+/);
      return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
    };
    const avatar = (name: string, photo?: string) =>
      photo
        ? `<span class="insider__avatar insider__avatar--photo" aria-hidden="true"><picture><source srcset="${esc(photo.replace(/\.jpg$/, '.webp'))}" type="image/webp" /><img src="${esc(photo)}" alt="" width="240" height="240" loading="lazy" decoding="async" /></picture></span>`
        : `<span class="insider__avatar insider__avatar--initials" aria-hidden="true">${esc(initials(name))}</span>`;

    // name and company can link out (new tab); a tap on a link never flips the card (cardSwap.ts)
    const link = (html: string, url?: string) => (url ? `<a class="insider__link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${html}</a>` : html);
    const real = MENTORS.map((m, i) => {
      const el = document.createElement('article');
      el.className = `insider insider--featured${compact ? ' insider--compact' : ''}`;
      el.innerHTML = `
        <div class="insider__top"><span class="insider__field">${esc(m.field)}</span><span class="insider__num">${num(i)}</span></div>
        <div class="insider__who">
          ${avatar(m.name, m.photo)}
          ${lowerThirdHTML(`${link(esc(m.name), m.nameUrl)} · ${m.company ? esc(m.role).replace(esc(m.company.name), link(esc(m.company.name), m.company.url)) : esc(m.role)}`)}
        </div>${m.headline ? `
        <p class="insider__headline">${esc(m.headline)}</p>` : ''}
        <ul class="insider__bullets">${m.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
      return el;
    });
    const cards = real;

    const geo = compact
      ? { cardDistance: 12, verticalDistance: 18, depth: 50, skewAmount: 2, visibleCards: Math.min(3, cards.length), pad: 10 }
      : { cardDistance: 40, verticalDistance: 46, depth: 80, skewAmount: 3, visibleCards: Math.min(4, cards.length), pad: 28 };
    // card width: as wide as the column allows (max 560), so the stage is never scaled down
    const avail = insiderStack.clientWidth || insiderStack.parentElement!.clientWidth;
    const boundsFor = (width: number, height: number) =>
      stackBounds({ width, height, cardDistance: geo.cardDistance, verticalDistance: geo.verticalDistance, depth: geo.depth, skewAmount: geo.skewAmount, visible: geo.visibleCards, hoverSpread: 0, pad: geo.pad });
    let width = compact ? 340 : 560;
    for (let k = 0; k < 4; k++) width = Math.floor(width - Math.max(0, boundsFor(width, 400).width - avail));
    width = Math.max(240, width);
    // height: measure the real cards at that width, the tallest sets every card
    const probe = document.createElement('div');
    probe.className = 'card-swap insider-probe';
    probe.style.cssText = `position:absolute;left:-9999px;top:0;visibility:hidden;width:${width}px`;
    document.body.appendChild(probe);
    let tallest = 0;
    for (const card of real) {
      const clone = card.cloneNode(true) as HTMLElement;
      clone.style.height = 'auto';
      probe.appendChild(clone);
      tallest = Math.max(tallest, clone.getBoundingClientRect().height);
      clone.remove();
    }
    const height = Math.max(compact ? 380 : 320, Math.ceil(tallest) + 2);
    probe.remove();

    const count = document.querySelector('[data-swap-count]');
    const totalEl = document.querySelector('[data-swap-total]');
    if (totalEl) totalEl.textContent = total;
    const several = cards.length > 1;
    // one card: no arrows, no counter, nothing to swap
    document.querySelector<HTMLElement>('.insiders__controls')?.toggleAttribute('hidden', !several);
    let stackSeen = false;
    const swap = createCardSwap(insiderStack, cards, {
      ...geo,
      width,
      height,
      delay: 5000,
      autoplay: several && !reduceMotion,
      draggable: several,
      cardRadius: 24, // --radius-card
      dim: 0.45,
      hoverSpread: 0, // no fan out on hover
      parallax: 0, // no tilt towards the pointer
      label: 'Insider-Tipps',
      onChange: (i) => {
        if (count) count.textContent = String(i + 1).padStart(2, '0');
        // a card that comes to the front plays its name insert (once)
        if (stackSeen) playLowerThird(cards[i]?.querySelector('[data-lower-third]'));
      },
    });
    // the front card's name insert plays when the stack first comes into view
    const seenIo = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        seenIo.disconnect();
        stackSeen = true;
        playLowerThird(insiderStack.querySelector('[data-front] [data-lower-third]') ?? cards[0]?.querySelector('[data-lower-third]'));
      },
      { threshold: 0.5 },
    );
    seenIo.observe(insiderStack);
    insiderStack.classList.add('is-sized');
    // phones (no arrows): the first time the cards come into view they nudge once, 6 px to the
    // side and back, as a hint that a tap shows the next one. Never again, never with reduced motion.
    if (several && !reduceMotion && window.matchMedia('(max-width: 768px)').matches) {
      const nudge = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          nudge.disconnect();
          window.setTimeout(() => {
            insiderStack.animate(
              [{ transform: 'translateX(0)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }],
              { duration: 400, easing: 'ease-in-out' },
            );
          }, 350);
        },
        { threshold: 0.6 },
      );
      nudge.observe(insiderStack);
    }
    document.querySelector('[data-swap-prev]')?.addEventListener('click', () => swap.prev());
    document.querySelector('[data-swap-next]')?.addEventListener('click', () => swap.next());
  });
}

/* 10. Pathfinder Run teaser: example result card (Dealmaker), same component as the quiz */
const exampleHost = document.getElementById('example-card');
if (exampleHost) {
  const dealmaker = ARCHETYPES.find((a) => a.id === 'dealmaker')!;
  mountResultCard(
    exampleHost,
    {
      archetype: dealmaker,
      blend: [
        { name: 'Dealmaker', percent: 80 },
        { name: 'Mastermind', percent: 15 },
        { name: 'Creator', percent: 5 },
      ],
      top: [
        { name: 'Finance & Investment', percent: 92 },
        { name: 'Consulting & Strategie', percent: 86 },
      ],
      wildcard: { name: 'Gründen & Startups', percent: 81 },
    },
    // tilt, lift and glare on hover only on laptops and desktops (mouse or trackpad, wide
    // screen); phones and tablets keep the card still. Reduced motion is handled in the card.
    { intro: false, still: !window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)').matches },
  );
  // film look: the illustration as a film still, with the grain of the films
  const front = exampleHost.querySelector<HTMLElement>('.rc-front');
  if (front) mountGrain(front, 0.5);
}

/* 11. Netzwerk section: tile list, bento effects; sphere + Three.js only near the viewport */
{
  const startNetwork = () => import('./network').then(({ initNetwork }) => initNetwork());
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 400));
  if (document.readyState === 'complete') idle(startNetwork);
  else window.addEventListener('load', () => idle(startNetwork), { once: true });
}

/* 12. ASCII gradient behind "Für wen" and the final call to action (React Bits GradientASCII,
   ported). WebGL2 only; created when the section comes near, the CSS glow stays as fallback. */
{
  // light mode: from the edge of the light to its brightest point
  // accent only: a light tint at the edge of the light, the accent at its core
  const BRAND_RAMP = ['#8DB8E8', '#3D8BDB', '#0066CC'];
  const presets: Record<string, import('./gradientAscii/gradientAscii').GradientAsciiOptions> = {
    // a radial glow rising from the section's lower edge (cropped by it), behind the tags
    fields: { shape: 'rise', scale: 1.1, variation: 2, gradientOpacity: 0.8, glyphOpacity: 0.7 },
  };
  document.querySelectorAll<HTMLElement>('[data-ascii]').forEach((host) => {
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const { createGradientAscii } = await import('./gradientAscii/gradientAscii.js');
        const handle = createGradientAscii(host, {
          colors: BRAND_RAMP,
          lightMode: true,
          characters: ' .:+=xX#',
          cellSize: 16,
          density: 0.85,
          glyphOpacity: 0.8,
          gradientOpacity: 0.85,
          glow: 0.25,
          flicker: 0.15,
          softness: 0.7,
          flow: 0.6,
          speed: 0.6,
          grain: 0.04,
          clickEffect: 'wave',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          // calm, slow flow: 24 frames a second are enough; phones render at pixel ratio 1
          maxFps: 24,
          ...(window.matchMedia('(max-width: 899px), (pointer: coarse)').matches ? { dpr: 1 } : {}),
          ...presets[host.dataset.ascii ?? ''],
        });
        if (handle) host.classList.add('is-on');
        // "Für wen": size the band layer to the tags, so it never runs behind the text
        if (host.dataset.ascii === 'fields') {
          const fit = () => {
            const tags = host.parentElement?.querySelector<HTMLElement>('.tags');
            const section = host.parentElement;
            if (!tags || !section) return;
            const t = tags.getBoundingClientRect();
            const sct = section.getBoundingClientRect();
            // full page width. The glow is brightest near the layer's lower edge, so the layer
            // ends a little under the tags: the light sits behind them and fades out softly
            // further down instead of being cut off by the section edge
            const top = Math.max(0, t.top - sct.top - 520);
            const bottom = Math.round(sct.bottom - t.bottom - 90);
            Object.assign(host.style, { left: '0px', width: '100%', top: `${Math.round(top)}px`, bottom: `${bottom}px`, height: 'auto' });
          };
          fit();
          new ResizeObserver(fit).observe(host.parentElement!);
        }
      },
      // starts only once the section is really on screen: it animates every frame
      { rootMargin: '0px', threshold: 0.15 },
    );
    io.observe(host);
  });
}

/* 13. Grainient in the pilot panel and, much lighter, in "Warum Pathfinder DE" (React Bits
   Grainient, ported). WebGL2 only; each panel's CSS gradient stays underneath as the fallback. */
{
  const panels: [string, Record<string, unknown>][] = [
    // the pilot panel no longer uses a Grainient: its film-look gradient and grain are in CSS
    // the same flow, light: surface grey to light accent, dark text reads above 4.5:1
    ['why-grain', { colors: ['#F5F5F7', '#F1F3F8', '#EDF1F9', '#EAF1FA', '#E8F1FB'], grainAmount: 0.14 }],
  ];
  for (const [id, preset] of panels) {
    const host = document.getElementById(id);
    if (!host) continue;
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const { createGrainient } = await import('./grainient/grainient.js');
        const handle = createGrainient(host, {
          type: 'linear',
          angle: 150,
          // a soft fold of light, not a flat field
          flow: 1.6,
          scale: 1.4,
          silk: 0.8,
          contrast: 1.15,
          speed: 0.6,
          grainSize: 1,
          variation: 3,
          ...preset,
        });
        if (handle) host.classList.add('is-on');
      },
      { rootMargin: '300px 0px' },
    );
    io.observe(host);
  }
}
