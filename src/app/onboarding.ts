/**
 * Onboarding after the first login: one tappable question per screen, about a minute.
 * Everything can be skipped except question 1 (school). The answers go into the shared student
 * profile (all chats, the Universitäten filters) and can be changed later via "Mein Profil".
 * Styles: src/app/onboarding.css (existing tokens, fonts, cards and the cost slider).
 */
import { COST_STEPS, FIELD_LABEL, formatEuro } from './offers';

export type System = 'de' | 'alevel' | 'ib' | 'anderes';
export type Richtung = 'weiss' | 'ungefaehr' | 'keine';
export type Ziel = 'de' | 'ausland' | 'dual' | 'offen';
export type Hilfe = 'praktika' | 'summer' | 'unis' | 'cv';

/** the raw answers (kept for editing); the profile gets readable values from toProfile() */
export interface Answers {
  system?: System;
  /** de/anderes: Klasse 5 to 13, alevel: Year 7 to 13, ib: 1 to 5 = MYP 1 to 5, 6 = DP 1, 7 = DP 2 */
  stufe?: number;
  /** IB only: 12 or 13 school years in total */
  jahre?: 12 | 13;
  richtung?: Richtung;
  felder?: string[];
  ziel?: Ziel;
  /** index into COST_STEPS */
  budget?: number;
  /** 2 years or less: a scholarship would be needed; more: as cheap as possible */
  budgetExtra?: boolean;
  /** which budget was asked: true for the study budget (2 years or less) */
  budgetStudium?: boolean;
  hilfe?: Hilfe[];
}

export interface SchoolInfo {
  /** total school years */
  schuljahre: number;
  /** comparable German class (for the existing profile field "klasse") */
  klasse: number;
  abschlussjahr: number;
  jahreBis: number;
  /** offer stage used by the filters: jung, mittel, abschluss */
  stufe: 'jung' | 'mittel' | 'abschluss';
}

const SYSTEM_LABEL: Record<System, string> = { de: 'Deutsche Schule', alevel: 'A-Levels', ib: 'IB', anderes: 'Anderes' };
const RICHTUNG_LABEL: Record<Richtung, string> = { weiss: 'Ich weiß schon, was ich will', ungefaehr: 'Ungefähr', keine: 'Keine Ahnung' };
const ZIEL_LABEL: Record<Ziel, string> = { de: 'Studium in Deutschland', ausland: 'Studium im Ausland', dual: 'Duales Studium oder Ausbildung', offen: 'Weiß ich noch nicht' };
const HILFE_LABEL: Record<Hilfe, string> = { praktika: 'Praktika', summer: 'Summer Schools', unis: 'Unis', cv: 'CV und LinkedIn' };

export const stufeLabel = (system: System, n: number): string =>
  system === 'alevel' ? `Year ${n}` : system === 'ib' ? (n <= 5 ? `MYP ${n}` : `DP ${n - 5}`) : `Klasse ${n}`;
const stufeOptions = (system: System): number[] =>
  system === 'alevel' ? [7, 8, 9, 10, 11, 12, 13] : system === 'ib' ? [1, 2, 3, 4, 5, 6, 7] : [5, 6, 7, 8, 9, 10, 11, 12, 13];

/**
 * System, stage and total years to the leaving year. The school year starts in August; the
 * Abitur, A-Levels and the IB Diploma end in the summer of the last school year.
 * German schools and "Anderes" count 13 years, A-Levels end with Year 13, the IB with DP 2.
 */
export function schoolInfo(system: System, stufe: number, jahre: 12 | 13 | undefined, today = new Date()): SchoolInfo {
  const y = today.getFullYear();
  const schoolYearEnd = today.getMonth() >= 7 ? y + 1 : y;
  let remaining: number;
  let schuljahre: number;
  let klasse: number;
  if (system === 'ib') {
    schuljahre = jahre ?? 12;
    remaining = Math.max(0, 7 - stufe);
    klasse = schuljahre - remaining;
  } else {
    schuljahre = 13;
    remaining = Math.max(0, 13 - stufe);
    klasse = stufe;
  }
  const abschlussjahr = schoolYearEnd + remaining;
  const jahreBis = abschlussjahr - y;
  return { schuljahre, klasse, abschlussjahr, jahreBis, stufe: jahreBis <= 1 ? 'abschluss' : jahreBis <= 3 ? 'mittel' : 'jung' };
}

/** the readable profile fields every chat and the Universitäten tab get */
export function toProfile(a: Answers, today = new Date()): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  if (a.system && a.stufe) {
    const s = schoolInfo(a.system, a.stufe, a.jahre, today);
    Object.assign(p, {
      schulsystem: SYSTEM_LABEL[a.system],
      schulstufe: stufeLabel(a.system, a.stufe),
      schuljahre: String(s.schuljahre),
      abschlussjahr: String(s.abschlussjahr),
      jahre_bis_abschluss: String(s.jahreBis),
      klasse: String(s.klasse),
      stufe: s.stufe,
      fokus: s.jahreBis <= 2 ? 'studium' : 'kurse_praktika',
    });
    if (a.budget !== undefined) {
      const top = COST_STEPS[a.budget];
      p.budget_jahr = a.budget === COST_STEPS.length - 1 ? `${formatEuro(top)} oder mehr` : top === 0 ? 'kostenlos' : `bis ${formatEuro(top)}`;
      p.budget_fuer = s.jahreBis <= 2 ? 'Studium' : 'Kurse, Summer Schools und Programme';
      if (a.budgetExtra) p[s.jahreBis <= 2 ? 'stipendium_noetig' : 'so_guenstig_wie_moeglich'] = 'ja';
    }
  }
  if (a.richtung) p.richtung = RICHTUNG_LABEL[a.richtung];
  if (a.felder?.length) p.felder = a.felder;
  if (a.ziel) p.studienziel = ZIEL_LABEL[a.ziel];
  if (a.hilfe?.length) p.hilfe = a.hilfe.map((h) => HILFE_LABEL[h]);
  return p;
}
/** every profile key the onboarding writes (removed first, so skipped answers do not linger) */
export const PROFILE_KEYS = ['schulsystem', 'schulstufe', 'schuljahre', 'abschlussjahr', 'jahre_bis_abschluss', 'fokus', 'budget_jahr', 'budget_fuer', 'stipendium_noetig', 'so_guenstig_wie_moeglich', 'richtung', 'studienziel', 'hilfe'];

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const COST_TEXT = (i: number) => (i === COST_STEPS.length - 1 ? `${formatEuro(COST_STEPS[i])} oder mehr` : i === 0 ? 'Kostenlos' : `bis ${formatEuro(COST_STEPS[i])}`);

type Step = 'system' | 'stufe' | 'jahre' | 'richtung' | 'felder' | 'ziel' | 'budget' | 'hilfe';
/** which of the five questions a screen belongs to (for the progress bar) */
const QUESTION: Record<Step, number> = { system: 0, stufe: 0, jahre: 0, richtung: 1, felder: 1, ziel: 2, budget: 3, hilfe: 4 };

export interface OnboardingOptions {
  initial?: Answers;
  /** editing from "Mein Profil": the back arrow on the first screen closes it */
  edit?: boolean;
  onDone(a: Answers): void;
  onClose?(): void;
}

export function runOnboarding(root: HTMLElement, opts: OnboardingOptions): void {
  const a: Answers = structuredClone(opts.initial ?? {});
  const history: Step[] = [];
  let step: Step = 'system';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  root.innerHTML = `
    <div class="ob__bar" aria-hidden="true"><span class="ob__fill" data-ob-fill></span></div>
    <div class="ob__top">
      <button type="button" class="ob__back" data-ob-back aria-label="Zurück"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button type="button" class="ob__skip" data-ob-skip>Überspringen</button>
    </div>
    <div class="ob__stage" data-ob-stage></div>`;
  const stage = root.querySelector<HTMLElement>('[data-ob-stage]')!;
  const fill = root.querySelector<HTMLElement>('[data-ob-fill]')!;
  const back = root.querySelector<HTMLButtonElement>('[data-ob-back]')!;
  const skip = root.querySelector<HTMLButtonElement>('[data-ob-skip]')!;

  const card = (value: string, label: string, on: boolean, extra = '') =>
    `<button type="button" class="start ob-card${extra}" data-v="${esc(value)}" aria-pressed="${on}"><span class="start__title">${esc(label)}</span></button>`;
  const twoYearsOrLess = () => (a.system && a.stufe ? schoolInfo(a.system, a.stufe, a.jahre).jahreBis <= 2 : false);

  function html(s: Step): string {
    switch (s) {
      case 'system':
        return `<h1 class="ob__q" tabindex="-1">Welches System?</h1>
          <div class="ob__cards">${(Object.keys(SYSTEM_LABEL) as System[]).map((k) => card(k, SYSTEM_LABEL[k], a.system === k)).join('')}</div>`;
      case 'stufe': {
        const sys = a.system!;
        const q = sys === 'alevel' ? 'In welchem Year bist du?' : sys === 'ib' ? 'Wo bist du gerade?' : 'In welcher Klasse bist du?';
        return `<h1 class="ob__q" tabindex="-1">${q}</h1>
          <div class="ob__cards ob__cards--grid">${stufeOptions(sys).map((n) => card(String(n), stufeLabel(sys, n), a.stufe === n, ' ob-card--small')).join('')}</div>`;
      }
      case 'jahre':
        return `<h1 class="ob__q" tabindex="-1">Hast du insgesamt 12 oder 13 Schuljahre?</h1>
          <div class="ob__cards">${card('12', '12 Schuljahre', a.jahre === 12)}${card('13', '13 Schuljahre', a.jahre === 13)}</div>`;
      case 'richtung':
        return `<h1 class="ob__q" tabindex="-1">Weißt du schon, wohin es gehen soll?</h1>
          <div class="ob__cards">${(Object.keys(RICHTUNG_LABEL) as Richtung[]).map((k) => card(k, RICHTUNG_LABEL[k], a.richtung === k)).join('')}</div>`;
      case 'felder': {
        const sel = new Set(a.felder ?? []);
        const q = a.richtung === 'weiss' ? 'Welche Felder?' : 'Welche Felder ungefähr?';
        return `<h1 class="ob__q" tabindex="-1">${q}</h1>
          <div class="ob__cards ob__cards--grid" data-multi>${Object.entries(FIELD_LABEL).map(([k, l]) => card(k, l, sel.has(k), ' ob-card--small')).join('')}</div>
          <div class="ob__next"><button type="button" class="btn btn--primary" data-ob-next>Weiter</button></div>`;
      }
      case 'ziel':
        return `<h1 class="ob__q" tabindex="-1">Was ist dein Ziel?</h1>
          <div class="ob__cards">${(Object.keys(ZIEL_LABEL) as Ziel[]).map((k) => card(k, ZIEL_LABEL[k], a.ziel === k)).join('')}</div>`;
      case 'budget': {
        const study = twoYearsOrLess();
        // the other budget question than last time: its old answer does not apply
        if (a.budgetStudium !== undefined && a.budgetStudium !== study) {
          delete a.budget;
          delete a.budgetExtra;
        }
        a.budgetStudium = study;
        const i = a.budget ?? COST_STEPS.length - 1;
        return `<h1 class="ob__q" tabindex="-1">${study ? 'Budget pro Jahr fürs Studium' : 'Budget pro Jahr für Kurse, Summer Schools und Programme'}</h1>
          <div class="ob__budget">
            <output class="ob__amount" data-ob-amount>${COST_TEXT(i)}</output>
            <div class="range2 ob__range"><input type="range" min="0" max="${COST_STEPS.length - 1}" step="1" value="${i}" data-ob-range aria-label="Budget pro Jahr" /></div>
            <div class="ob__cards">${card('extra', study ? 'Stipendium wäre nötig' : 'So günstig wie möglich', !!a.budgetExtra)}</div>
          </div>
          <div class="ob__next"><button type="button" class="btn btn--primary" data-ob-next>Weiter</button></div>`;
      }
      case 'hilfe': {
        const sel = new Set(a.hilfe ?? []);
        return `<h1 class="ob__q" tabindex="-1">Wobei brauchst du Hilfe?</h1>
          <div class="ob__cards" data-multi>${(Object.keys(HILFE_LABEL) as Hilfe[]).map((k) => card(k, HILFE_LABEL[k], sel.has(k))).join('')}</div>
          <div class="ob__next"><button type="button" class="btn btn--primary" data-ob-next>Fertig</button></div>`;
      }
    }
  }

  /** the step after s (with the answers so far) */
  function next(s: Step): Step | null {
    if (s === 'system') return 'stufe';
    if (s === 'stufe') return a.system === 'ib' ? 'jahre' : 'richtung';
    if (s === 'jahre') return 'richtung';
    if (s === 'richtung') return a.richtung === 'weiss' || a.richtung === 'ungefaehr' ? 'felder' : 'ziel';
    if (s === 'felder') return 'ziel';
    if (s === 'ziel') return 'budget';
    if (s === 'budget') return 'hilfe';
    return null;
  }

  function show(s: Step, dir: 1 | -1) {
    step = s;
    const q = QUESTION[s];
    fill.style.width = `${Math.round(((q + (s === 'stufe' || s === 'jahre' || s === 'felder' ? 0.5 : 0)) / 5) * 100)}%`;
    back.hidden = history.length === 0 && !opts.edit;
    skip.hidden = q === 0;
    const draw = () => {
      stage.innerHTML = `<div class="ob__screen">${html(s)}</div>`;
      bind();
      const screen = stage.firstElementChild as HTMLElement;
      if (!reduce) screen.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
      stage.querySelector<HTMLElement>('.ob__q')?.focus({ preventScroll: true });
    };
    const old = stage.firstElementChild as HTMLElement | null;
    if (old && !reduce) old.animate([{ opacity: 1 }, { opacity: 0, transform: `translateX(${dir * -16}px)` }], { duration: 140, easing: 'ease-in' }).finished.then(draw, draw);
    else draw();
  }
  const go = (s: Step | null) => {
    if (!s) return finish();
    history.push(step);
    show(s, 1);
  };
  function finish() {
    fill.style.width = '100%';
    opts.onDone(a);
  }

  function bind() {
    const multi = stage.querySelector('[data-multi]');
    stage.querySelectorAll<HTMLButtonElement>('.ob-card').forEach((b) =>
      b.addEventListener('click', () => {
        const v = b.dataset.v!;
        if (multi && multi.contains(b)) {
          b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
          const chosen = [...multi.querySelectorAll<HTMLButtonElement>('[aria-pressed="true"]')].map((x) => x.dataset.v!);
          if (step === 'felder') a.felder = chosen;
          else a.hilfe = chosen as Hilfe[];
          return;
        }
        if (step === 'budget') {
          a.budgetExtra = b.getAttribute('aria-pressed') !== 'true';
          b.setAttribute('aria-pressed', String(a.budgetExtra));
          return;
        }
        // single choice: mark it, then move on after a short moment
        stage.querySelectorAll('.ob-card').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        if (step === 'system') {
          if (a.system !== v) delete a.stufe;
          a.system = v as System;
          if (a.system !== 'ib') delete a.jahre;
        } else if (step === 'stufe') a.stufe = Number(v);
        else if (step === 'jahre') a.jahre = Number(v) as 12 | 13;
        else if (step === 'richtung') {
          a.richtung = v as Richtung;
          if (a.richtung === 'keine') delete a.felder;
        } else if (step === 'ziel') a.ziel = v as Ziel;
        const from = step;
        setTimeout(() => step === from && go(next(from)), reduce ? 0 : 220);
      }),
    );
    const range = stage.querySelector<HTMLInputElement>('[data-ob-range]');
    if (range) {
      if (a.budget === undefined) a.budget = Number(range.value);
      range.addEventListener('input', () => {
        a.budget = Number(range.value);
        stage.querySelector('[data-ob-amount]')!.textContent = COST_TEXT(a.budget);
      });
    }
    stage.querySelector<HTMLButtonElement>('[data-ob-next]')?.addEventListener('click', () => go(next(step)));
  }

  back.addEventListener('click', () => {
    const prev = history.pop();
    if (prev) show(prev, -1);
    else if (opts.edit) opts.onClose?.();
  });
  // skip: this question's answers are dropped, then the next question
  skip.addEventListener('click', () => {
    if (QUESTION[step] === 0) return;
    if (step === 'richtung' || step === 'felder') {
      delete a.richtung;
      delete a.felder;
      return go('ziel');
    }
    if (step === 'ziel') delete a.ziel;
    if (step === 'budget') {
      delete a.budget;
      delete a.budgetExtra;
      delete a.budgetStudium;
    }
    if (step === 'hilfe') delete a.hilfe;
    go(next(step));
  });
  show('system', 1);
}
