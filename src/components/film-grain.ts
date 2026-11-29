/**
 * Film grain: a fine SVG noise texture (public/film/grain.svg, styles in src/styles/grain.css),
 * laid over pictures and films only. It replaces the earlier canvas component completely:
 * no drawing in JavaScript, the movement is a CSS animation (8 jumps a second, still with
 * reduced motion).
 */
export function mountGrain(parent: HTMLElement, strength = 0.6): HTMLElement {
  const el = document.createElement('div');
  el.className = 'grain';
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--grain', String(strength));
  parent.appendChild(el);
  return el;
}
