/**
 * "Denksport": a Sudoku in the logged-in app (engine in sudoku.ts, styles in denksport.css).
 * Everything runs in the browser. The open puzzle per level and the best time per level are kept
 * in localStorage under a key made from a hash of the access code, never the code itself.
 * A puzzle solved with "Tipp" does not count as best time.
 */
import { conflicts, generate, LEVELS, type Level } from './sudoku';

interface Game {
  level: Level;
  puzzle: number[];
  solution: number[];
  values: number[];
  /** pencil marks per cell, bit d-1 for digit d */
  notes: number[];
  /** milliseconds played */
  elapsed: number;
  hinted: boolean;
  solved: boolean;
}
interface Saved {
  level: Level;
  games: Partial<Record<Level, Game>>;
  best: Partial<Record<Level, number>>;
}
type Step = { i: number; value: number; notes: number };

const LEVEL_LABEL: Record<Level, string> = { leicht: 'Leicht', mittel: 'Mittel', schwer: 'Schwer' };
const LEVEL_HINT: Record<Level, string> = { leicht: '6 x 6', mittel: '9 x 9', schwer: '9 x 9, weniger Vorgaben' };
const LEVEL_KEYS = Object.keys(LEVEL_LABEL) as Level[];

/** storage key for one student: a hash of the code, so the code itself is never stored here */
export function denksportKey(code: string): string {
  // FNV-1a, two rounds with different seeds, 64 bits as hex
  const fnv = (s: string, h: number) => {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };
  const s = `pathfinder-denksport:${code}`;
  return `pf-denksport:${fnv(s, 2166136261)}${fnv(s, 3735928559)}`;
}

export const formatTime = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

function isGame(g: unknown, level: Level): g is Game {
  const cells = LEVELS[level].n ** 2;
  const x = g as Game;
  return (
    !!x &&
    x.level === level &&
    [x.puzzle, x.solution, x.values, x.notes].every((a) => Array.isArray(a) && a.length === cells && a.every((v) => Number.isInteger(v))) &&
    typeof x.elapsed === 'number'
  );
}

export interface Denksport {
  /** show the tab for this student (loads their saved puzzle) */
  open(code: string): void;
  /** the timer only runs while the tab is on screen */
  setActive(on: boolean): void;
}

export function mountDenksport(root: HTMLElement): Denksport {
  let key = '';
  let data: Saved = { level: 'mittel', games: {}, best: {} };
  let game: Game;
  let sel = -1;
  let notesMode = false;
  let history: Step[] = [];
  let active = false;
  let tick = 0;
  let lastTick = 0;
  let savedAt = 0;

  root.innerHTML = `
    <div class="denk__head">
      <p class="denk__label">Pause für den Kopf</p>
      <h1 class="denk__title" id="denk-title">Denksport</h1>
      <p class="denk__lead">Jedes Mal ein neues Sudoku. Jede Zahl kommt in jeder Zeile, jeder Spalte und jedem Block genau einmal vor.</p>
    </div>
    <div class="denk__levels" role="group" aria-label="Schwierigkeit">
      ${LEVEL_KEYS.map((l) => `<button type="button" class="qbtn denk__level" data-level="${l}" aria-pressed="false"><span>${LEVEL_LABEL[l]}</span><small>${LEVEL_HINT[l]}</small></button>`).join('')}
    </div>
    <div class="denk__bar">
      <p class="denk__time"><span class="sr-only">Zeit: </span><span data-denk-time>0:00</span></p>
      <p class="denk__best" data-denk-best></p>
    </div>
    <div class="denk__board">
      <div class="denk__grid" data-denk-grid role="grid" aria-label="Sudoku" tabindex="0"></div>
      <div class="denk__done" data-denk-done role="status" hidden></div>
    </div>
    <div class="denk__pad" data-denk-pad aria-label="Zahlen eingeben"></div>
    <div class="denk__tools">
      <button type="button" class="qbtn" data-denk="undo">Rückgängig</button>
      <button type="button" class="qbtn" data-denk="erase">Löschen</button>
      <button type="button" class="qbtn" data-denk="notes" aria-pressed="false">Notizen</button>
      <button type="button" class="qbtn" data-denk="hint">Tipp</button>
      <button type="button" class="qbtn qbtn--strong" data-denk="new">Neues Rätsel</button>
    </div>
    <p class="denk__note">Mit der Tastatur: Pfeiltasten wählen ein Feld, 1 bis 9 tragen ein, Rücktaste löscht, N schaltet Notizen um. Ein Tipp füllt ein richtiges Feld, dann zählt die Zeit nicht als Bestzeit.</p>
    <p class="sr-only" aria-live="polite" data-denk-live></p>`;

  const grid = root.querySelector<HTMLElement>('[data-denk-grid]')!;
  const pad = root.querySelector<HTMLElement>('[data-denk-pad]')!;
  const timeEl = root.querySelector<HTMLElement>('[data-denk-time]')!;
  const bestEl = root.querySelector<HTMLElement>('[data-denk-best]')!;
  const done = root.querySelector<HTMLElement>('[data-denk-done]')!;
  const live = root.querySelector<HTMLElement>('[data-denk-live]')!;
  const notesBtn = root.querySelector<HTMLButtonElement>('[data-denk="notes"]')!;

  const shape = () => LEVELS[game.level];

  // ---------- storage ----------
  function persist() {
    if (!key) return;
    data.games[game.level] = game;
    data.level = game.level;
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      /* storage full or blocked: the game still works, it just is not kept */
    }
    savedAt = Date.now();
  }
  function restore() {
    data = { level: 'mittel', games: {}, best: {} };
    try {
      const raw = key ? localStorage.getItem(key) : null;
      if (raw) {
        const r = JSON.parse(raw) as Partial<Saved>;
        if (r.level && LEVEL_KEYS.includes(r.level)) data.level = r.level;
        for (const l of LEVEL_KEYS) {
          if (isGame(r.games?.[l], l)) data.games[l] = r.games![l];
          const b = r.best?.[l];
          if (typeof b === 'number' && b > 0) data.best[l] = b;
        }
      }
    } catch {
      /* unreadable: start fresh */
    }
  }

  // ---------- game ----------
  function fresh(level: Level): Game {
    const p = generate(level);
    const cells = p.puzzle.length;
    return { level, puzzle: p.puzzle, solution: p.solution, values: [...p.puzzle], notes: new Array(cells).fill(0), elapsed: 0, hinted: false, solved: false };
  }
  function setLevel(level: Level, forceNew = false) {
    if (game && game.level !== level) persist();
    game = !forceNew && data.games[level] ? data.games[level]! : fresh(level);
    history = [];
    sel = game.solved ? -1 : game.values.findIndex((v) => !v);
    buildGrid();
    buildPad();
    render();
    persist();
    syncTimer();
  }
  const given = (i: number) => game.puzzle[i] !== 0;

  function change(i: number, value: number, notes: number, record = true) {
    if (game.solved || given(i)) return;
    if (game.values[i] === value && game.notes[i] === notes) return;
    if (record) history.push({ i, value: game.values[i], notes: game.notes[i] });
    game.values[i] = value;
    game.notes[i] = notes;
    // a placed digit clears that digit from the notes of its row, column and box
    if (value) {
      const n = shape().n;
      const r = Math.floor(i / n);
      const c = i % n;
      const { boxR, boxC } = shape();
      game.notes.forEach((m, j) => {
        const rj = Math.floor(j / n);
        const cj = j % n;
        const same = rj === r || cj === c || (rj - (rj % boxR) === r - (r % boxR) && cj - (cj % boxC) === c - (c % boxC));
        if (same && m & (1 << (value - 1))) game.notes[j] = m & ~(1 << (value - 1));
      });
    }
    checkSolved();
    render();
    persist();
  }
  function input(d: number) {
    if (sel < 0 || game.solved || given(sel)) return;
    if (notesMode) {
      if (game.values[sel]) return;
      change(sel, 0, game.notes[sel] ^ (1 << (d - 1)));
    } else change(sel, game.values[sel] === d ? 0 : d, 0);
  }
  function erase() {
    if (sel >= 0) change(sel, 0, 0);
  }
  function undo() {
    const s = history.pop();
    if (!s || game.solved) return;
    game.values[s.i] = s.value;
    game.notes[s.i] = s.notes;
    sel = s.i;
    render();
    persist();
  }
  function hint() {
    if (game.solved) return;
    const wrong = (i: number) => !given(i) && game.values[i] !== game.solution[i];
    let i = sel >= 0 && wrong(sel) ? sel : -1;
    if (i < 0) {
      const open = game.values.map((_, j) => j).filter(wrong);
      if (!open.length) return;
      i = open[Math.floor(Math.random() * open.length)];
    }
    game.hinted = true;
    sel = i;
    change(i, game.solution[i], 0);
    live.textContent = `Tipp: Zeile ${Math.floor(i / shape().n) + 1}, Spalte ${(i % shape().n) + 1} ist ${game.solution[i]}.`;
  }
  function checkSolved() {
    if (!game.values.every((v, i) => v === game.solution[i])) return;
    game.solved = true;
    syncTimer();
    const best = data.best[game.level];
    const record = !game.hinted && (!best || game.elapsed < best);
    if (record) data.best[game.level] = game.elapsed;
    showDone(record);
  }

  // ---------- drawing ----------
  function buildGrid() {
    const { n, boxR, boxC } = shape();
    grid.style.setProperty('--n', String(n));
    grid.dataset.n = String(n);
    grid.innerHTML = Array.from({ length: n }, (_, r) => {
      const cells = Array.from({ length: n }, (_, c) => {
        const cls = ['denk__cell', (c + 1) % boxC === 0 && c < n - 1 ? 'is-box-r' : '', (r + 1) % boxR === 0 && r < n - 1 ? 'is-box-b' : ''].filter(Boolean).join(' ');
        return `<button type="button" role="gridcell" class="${cls}" data-i="${r * n + c}" tabindex="-1"></button>`;
      }).join('');
      return `<div class="denk__row" role="row">${cells}</div>`;
    }).join('');
  }
  function buildPad() {
    const { n } = shape();
    pad.style.setProperty('--n', String(n));
    pad.innerHTML = Array.from({ length: n }, (_, k) => `<button type="button" class="denk__key" data-digit="${k + 1}" aria-label="${k + 1} eintragen">${k + 1}</button>`).join('');
  }
  function render() {
    const { n, boxR, boxC } = shape();
    const bad = conflicts(game.values, shape());
    const sr = sel >= 0 ? Math.floor(sel / n) : -1;
    const sc = sel >= 0 ? sel % n : -1;
    const sv = sel >= 0 ? game.values[sel] : 0;
    const inBox = (i: number) => sel >= 0 && Math.floor(i / n) - (Math.floor(i / n) % boxR) === sr - (sr % boxR) && (i % n) - ((i % n) % boxC) === sc - (sc % boxC);
    grid.querySelectorAll<HTMLButtonElement>('.denk__cell').forEach((b) => {
      const i = Number(b.dataset.i);
      const r = Math.floor(i / n);
      const c = i % n;
      const v = game.values[i];
      b.classList.toggle('is-given', given(i));
      b.classList.toggle('is-sel', i === sel);
      b.classList.toggle('is-peer', i !== sel && (r === sr || c === sc || inBox(i)));
      b.classList.toggle('is-same', !!sv && v === sv && i !== sel);
      b.classList.toggle('is-bad', bad.has(i));
      b.tabIndex = i === (sel >= 0 ? sel : 0) ? 0 : -1;
      if (v) b.innerHTML = `<span class="denk__v">${v}</span>${bad.has(i) ? '<span class="denk__flag" aria-hidden="true">!</span>' : ''}`;
      else if (game.notes[i])
        b.innerHTML = `<span class="denk__notes">${Array.from({ length: n }, (_, d) => `<span>${game.notes[i] & (1 << d) ? d + 1 : ''}</span>`).join('')}</span>`;
      else b.innerHTML = '';
      const what = v ? `${v}${given(i) ? ', vorgegeben' : ''}${bad.has(i) ? ', Konflikt' : ''}` : game.notes[i] ? `leer, Notizen ${[...Array(n).keys()].filter((d) => game.notes[i] & (1 << d)).map((d) => d + 1).join(' ')}` : 'leer';
      b.setAttribute('aria-label', `Zeile ${r + 1}, Spalte ${c + 1}: ${what}`);
      b.setAttribute('aria-selected', String(i === sel));
    });
    // digits that are complete (n times, without conflicts) are shown as used on the pad
    pad.querySelectorAll<HTMLButtonElement>('.denk__key').forEach((k) => {
      const d = Number(k.dataset.digit);
      const count = game.values.filter((v) => v === d).length;
      k.classList.toggle('is-full', count >= n);
      k.disabled = game.solved;
    });
    root.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === game.level)));
    notesBtn.setAttribute('aria-pressed', String(notesMode));
    root.querySelectorAll<HTMLButtonElement>('[data-denk="undo"], [data-denk="erase"], [data-denk="notes"], [data-denk="hint"]').forEach((b) => (b.disabled = game.solved));
    root.classList.toggle('is-solved', game.solved);
    if (!game.solved) done.hidden = true;
    else if (done.hidden) showDone(false);
    timeEl.textContent = formatTime(game.elapsed);
    const best = data.best[game.level];
    bestEl.textContent = best ? `Bestzeit ${LEVEL_LABEL[game.level]}: ${formatTime(best)}` : `Noch keine Bestzeit für ${LEVEL_LABEL[game.level]}`;
  }
  function showDone(record: boolean) {
    const line = game.hinted
      ? 'Mit Tipp gelöst, das zählt nicht als Bestzeit.'
      : record
        ? 'Neue Bestzeit!'
        : `Deine Bestzeit: ${formatTime(data.best[game.level] ?? game.elapsed)}`;
    done.innerHTML = `<p class="denk__done-title">Gelöst in ${formatTime(game.elapsed)}</p><p class="denk__done-text">${line}</p><button type="button" class="qbtn qbtn--strong" data-denk="new">Neues Rätsel</button>`;
    done.hidden = false;
    live.textContent = `Gelöst in ${formatTime(game.elapsed)}. ${line}`;
  }

  // ---------- timer: runs only while the tab is shown and the page is visible ----------
  function syncTimer() {
    const run = active && !document.hidden && !!game && !game.solved;
    if (run && !tick) {
      lastTick = Date.now();
      tick = window.setInterval(() => {
        const now = Date.now();
        game.elapsed += now - lastTick;
        lastTick = now;
        timeEl.textContent = formatTime(game.elapsed);
        if (now - savedAt > 5000) persist();
      }, 250);
    } else if (!run && tick) {
      game.elapsed += Date.now() - lastTick;
      clearInterval(tick);
      tick = 0;
      persist();
    }
  }
  document.addEventListener('visibilitychange', syncTimer);
  window.addEventListener('pagehide', () => {
    if (tick) {
      game.elapsed += Date.now() - lastTick;
      lastTick = Date.now();
    }
    if (game) persist();
  });

  // ---------- input ----------
  const select = (i: number, focus = true) => {
    sel = i;
    render();
    if (focus) grid.querySelector<HTMLButtonElement>(`[data-i="${i}"]`)?.focus({ preventScroll: true });
  };
  grid.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('.denk__cell');
    if (b) select(Number(b.dataset.i));
  });
  grid.addEventListener('keydown', (e) => {
    const { n } = shape();
    const cur = sel >= 0 ? sel : 0;
    const r = Math.floor(cur / n);
    const c = cur % n;
    const move: Record<string, number> = {
      ArrowUp: ((r + n - 1) % n) * n + c,
      ArrowDown: ((r + 1) % n) * n + c,
      ArrowLeft: r * n + ((c + n - 1) % n),
      ArrowRight: r * n + ((c + 1) % n),
    };
    if (e.key in move) {
      e.preventDefault();
      select(move[e.key]);
    } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) {
      e.preventDefault();
      if (sel < 0) sel = cur;
      input(Number(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      e.preventDefault();
      if (sel < 0) sel = cur;
      erase();
    } else if (e.key === 'n' || e.key === 'N') {
      notesMode = !notesMode;
      render();
    } else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      undo();
    }
  });
  pad.addEventListener('click', (e) => {
    const k = (e.target as Element).closest<HTMLButtonElement>('[data-digit]');
    if (k) input(Number(k.dataset.digit));
  });
  root.addEventListener('click', (e) => {
    const t = (e.target as Element).closest<HTMLButtonElement>('[data-denk], [data-level]');
    if (!t) return;
    if (t.dataset.level) return setLevel(t.dataset.level as Level);
    const a = t.dataset.denk;
    if (a === 'new') {
      setLevel(game.level, true);
      grid.focus({ preventScroll: true });
    } else if (a === 'undo') undo();
    else if (a === 'erase') erase();
    else if (a === 'hint') hint();
    else if (a === 'notes') {
      notesMode = !notesMode;
      render();
    }
  });

  return {
    open(code: string) {
      const k = denksportKey(code);
      if (k !== key || !game) {
        if (game && key) persist();
        key = k;
        restore();
        notesMode = false;
        setLevel(data.level);
      }
    },
    setActive(on: boolean) {
      active = on;
      if (game) syncTimer();
    },
  };
}
