/**
 * "Universitäten": all universities and degree programmes from angebote.json, without AI.
 * Search plus the same filters as the cards in the assistant (Land, Rechtsform, Kosten, Sprache,
 * Felder). Every card shows a rough Abi estimate and an estimated admission difficulty from
 * app-data/schaetzungen.json (clearly marked as estimates, "Grobe Schätzungen, ohne Gewähr").
 * "Nach Zugänglichkeit sortieren" puts the least competitive universities first.
 */
import est from '../../app-data/schaetzungen.json';
import {
  COST_STEPS,
  defaultFilters,
  FIELD_LABEL,
  filterOffers,
  formatEuro,
  OFFERS,
  SPRACHE_LABEL,
  type Filters,
  type Offer,
} from './offers';

type Zugang = 'niedrig' | 'mittel' | 'hoch' | 'sehr hoch';
interface Estimate {
  abi: number;
  zugang: Zugang;
  zugang_geschaetzt: boolean;
}
const ESTIMATES = (est as { schaetzungen: Record<string, Estimate> }).schaetzungen;
export const estimateFor = (id: string): Estimate | null => ESTIMATES[id] ?? null;

const ZUGANG_RANK: Record<Zugang, number> = { niedrig: 0, mittel: 1, hoch: 2, 'sehr hoch': 3 };
const ZUGANG_LABEL: Record<Zugang, string> = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch', 'sehr hoch': 'Sehr hoch' };
const COST_LABELS = COST_STEPS.map((v, i) => (i === COST_STEPS.length - 1 ? `${formatEuro(v)} oder mehr` : formatEuro(v)));
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
const isUni = (o: Offer) => o.typ === 'hochschule' || o.typ === 'studiengang';

/** least competitive first: difficulty, then the easier Abi estimate, then the name */
export function byAccessibility(a: Offer, b: Offer): number {
  const ea = estimateFor(a.id);
  const eb = estimateFor(b.id);
  const ra = ea ? ZUGANG_RANK[ea.zugang] : 9;
  const rb = eb ? ZUGANG_RANK[eb.zugang] : 9;
  return ra - rb || (eb?.abi ?? 0) - (ea?.abi ?? 0) || a.name.localeCompare(b.name, 'de');
}

/** the estimate block, placed in the card right above its footer */
function estimateHTML(o: Offer): string {
  const e = estimateFor(o.id);
  if (!e) return '';
  const level = e.zugang.replace(' ', '-');
  return `<div class="uni-est">
      <dl class="uni-est__list">
        <div><dt>Abi-Schnitt</dt><dd>ca. ${e.abi.toFixed(1).replace('.', ',')}</dd></div>
        <div><dt>Zulassungshürde</dt><dd><span class="uni-est__level uni-est__level--${level}">${ZUGANG_LABEL[e.zugang]}</span></dd></div>
      </dl>
      <p class="uni-est__note">Grobe Schätzungen, ohne Gewähr</p>
    </div>`;
}

export interface UnisDeps {
  /** the card from the assistant (same look, same save button) */
  card(o: Offer): string;
  /** saving an offer, as in the assistant */
  toggleSaved(id: string): void;
  /** onboarding answers: goal, fields and study budget preset the filters */
  prefs?(): { ziel?: string; felder?: string[]; budget?: number; system?: string; stufe?: number; jahre?: number };
}

export function mountUnis(root: HTMLElement, deps: UnisDeps): { refresh(): void } {
  const unis = OFFERS.filter(isUni);
  const f: Filters = defaultFilters([], null, ['hochschule', 'studiengang']);
  let query = '';
  // the onboarding answers preset the filters (they stay changeable)
  const pre = deps.prefs?.() ?? {};
  if (pre.ziel === 'de') f.land = 'de';
  if (pre.ziel === 'ausland') f.land = 'ausland';
  if (pre.felder?.length) f.felder = pre.felder.filter((x) => unis.some((o) => o.felder.includes(x)));
  if (typeof pre.budget === 'number' && pre.budget >= 0 && pre.budget < COST_STEPS.length) f.kostenMax = pre.budget;
  let accessible = false;
  const fields = [...new Set(unis.flatMap((o) => o.felder))].filter((x) => FIELD_LABEL[x]).sort((a, b) => FIELD_LABEL[a].localeCompare(FIELD_LABEL[b], 'de'));
  const langs = Object.entries(SPRACHE_LABEL).filter(([c]) => unis.some((o) => (o.unterrichtssprache?.length ? o.unterrichtssprache : [o.sprache ?? 'de']).includes(c)));

  root.innerHTML = `
    <div class="unis__head">
      <p class="unis__label">Ohne KI</p>
      <h1 class="unis__title" id="unis-title">Universitäten</h1>
      <p class="unis__lead">Alle Hochschulen aus unserer Liste. Suche, filtere und vergleiche in Ruhe.</p>
    </div>
    <label class="field unis__search"><span class="field__label">Suche</span>
      <input class="input" type="search" data-u-search placeholder="Name, Stadt, Land oder Fach" autocomplete="off" /></label>
    <details class="recs__filters unis__filters">
      <summary>Filter</summary>
      <div class="filter-grid">
        <label class="field"><span class="field__label">Land</span>
          <select class="input" data-u="land"><option value="alle">Alle</option><option value="de"${f.land === 'de' ? ' selected' : ''}>Deutschland</option><option value="ausland"${f.land === 'ausland' ? ' selected' : ''}>Ausland</option></select></label>
        <label class="field"><span class="field__label">Rechtsform</span>
          <select class="input" data-u="rechtsform"><option value="alle">Alle</option><option value="oeffentlich">Öffentlich</option><option value="privat">Privat</option></select></label>
        <div class="field field--wide"><span class="field__label" id="unis-cost">Kosten pro Jahr: <output data-u-cost-out></output></span>
          <div class="range2" role="group" aria-labelledby="unis-cost">
            <input type="range" min="0" max="${COST_STEPS.length - 1}" step="1" data-u="kostenMin" aria-label="Kosten mindestens" value="0" />
            <input type="range" min="0" max="${COST_STEPS.length - 1}" step="1" data-u="kostenMax" aria-label="Kosten höchstens" value="${f.kostenMax}" />
          </div>
          <div class="chips chips--small">
            <button type="button" class="chip" data-u-cost="0,0">Kostenlos oder nur Semesterbeitrag</button>
            <button type="button" class="chip" data-u-cost="0,1">bis 1.000 €</button>
            <button type="button" class="chip" data-u-cost="5,6">über 30.000 €</button>
          </div>
        </div>
        <div class="field field--wide"><span class="field__label">Sprache</span>
          <div class="chips chips--small">${langs.map(([c, l]) => `<button type="button" class="chip" aria-pressed="false" data-u-sprache="${c}">${esc(l)}</button>`).join('')}</div></div>
        <div class="field field--wide"><span class="field__label">Studienfeld</span>
          <div class="chips chips--small">${fields.map((x) => `<button type="button" class="chip" aria-pressed="${f.felder.includes(x)}" data-u-feld="${x}">${esc(FIELD_LABEL[x])}</button>`).join('')}</div></div>
      </div>
    </details>
    <div class="unis__bar">
      <p class="recs__count" data-u-count aria-live="polite"></p>
      <button type="button" class="qbtn unis__sort" data-u-sort aria-pressed="false"><span class="unis__sort-icon" aria-hidden="true"></span>Nach Zugänglichkeit sortieren</button>
    </div>
    <div class="cards unis__cards" data-u-cards></div>`;

  const cards = root.querySelector<HTMLElement>('[data-u-cards]')!;
  const sel = (k: string) => root.querySelector<HTMLInputElement & HTMLSelectElement>(`[data-u="${k}"]`)!;
  const minEl = sel('kostenMin');
  const maxEl = sel('kostenMax');

  function list(): Offer[] {
    const q = norm(query.trim());
    const hits = filterOffers(unis, { ...f, sort: 'kosten' }).filter((o) => {
      if (!q) return true;
      const hay = norm([o.name, o.anbieter, o.ort ?? '', o.land ?? '', ...(o.studiengaenge ?? []), ...o.felder.map((x) => FIELD_LABEL[x] ?? x)].join(' '));
      return q.split(/\s+/).every((w) => hay.includes(w));
    });
    return hits.sort(accessible ? byAccessibility : (a, b) => a.name.localeCompare(b.name, 'de'));
  }
  function render() {
    root.querySelector('[data-u-cost-out]')!.textContent = `${COST_LABELS[f.kostenMin]} bis ${COST_LABELS[f.kostenMax]}`;
    const items = list();
    root.querySelector('[data-u-count]')!.textContent = `${items.length} ${items.length === 1 ? 'Hochschule' : 'Hochschulen'}`;
    cards.innerHTML = items.length
      ? items.map((o) => deps.card(o).replace('<div class="offer__foot">', `${estimateHTML(o)}<div class="offer__foot">`)).join('')
      : `<div class="empty-film empty-film--plain"><div class="empty-film__text"><p class="empty-film__title">Nichts gefunden.</p><p>Lockere die Filter oder ändere die Suche.</p></div></div>`;
    cards.querySelectorAll<HTMLButtonElement>('[data-save]').forEach((b) => b.addEventListener('click', () => deps.toggleSaved(b.dataset.save!)));
  }

  root.querySelector<HTMLInputElement>('[data-u-search]')!.addEventListener('input', (e) => {
    query = (e.target as HTMLInputElement).value;
    render();
  });
  sel('land').addEventListener('change', () => {
    f.land = sel('land').value as Filters['land'];
    render();
  });
  sel('rechtsform').addEventListener('change', () => {
    f.rechtsform = sel('rechtsform').value as Filters['rechtsform'];
    render();
  });
  minEl.addEventListener('input', () => {
    f.kostenMin = Math.min(Number(minEl.value), f.kostenMax);
    minEl.value = String(f.kostenMin);
    render();
  });
  maxEl.addEventListener('input', () => {
    f.kostenMax = Math.max(Number(maxEl.value), f.kostenMin);
    maxEl.value = String(f.kostenMax);
    render();
  });
  root.querySelectorAll<HTMLElement>('[data-u-cost]').forEach((b) =>
    b.addEventListener('click', () => {
      const [a, c] = b.dataset.uCost!.split(',').map(Number);
      f.kostenMin = a;
      f.kostenMax = c;
      minEl.value = String(a);
      maxEl.value = String(c);
      render();
    }),
  );
  const toggle = (attr: 'uSprache' | 'uFeld', key: 'sprachen' | 'felder') =>
    root.querySelectorAll<HTMLButtonElement>(`[data-${attr === 'uSprache' ? 'u-sprache' : 'u-feld'}]`).forEach((b) =>
      b.addEventListener('click', () => {
        const on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(on));
        const v = b.dataset[attr]!;
        f[key] = on ? [...new Set([...f[key], v])] : f[key].filter((x) => x !== v);
        render();
      }),
    );
  toggle('uSprache', 'sprachen');
  toggle('uFeld', 'felder');

  // the sort: a short reload animation, then the least competitive universities come first
  const sortBtn = root.querySelector<HTMLButtonElement>('[data-u-sort]')!;
  let busy = false;
  sortBtn.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    accessible = sortBtn.getAttribute('aria-pressed') !== 'true';
    sortBtn.setAttribute('aria-pressed', String(accessible));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.classList.add('is-reloading');
    cards.setAttribute('aria-busy', 'true');
    setTimeout(
      () => {
        render();
        root.classList.remove('is-reloading');
        cards.removeAttribute('aria-busy');
        busy = false;
      },
      reduce ? 120 : 650,
    );
  });

  render();
  return { refresh: render };
}
