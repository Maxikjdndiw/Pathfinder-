/**
 * Sudoku engine for the "Denksport" tab: generator and solver, all in the browser, no dependencies.
 * A grid is a flat array (row by row); 0 is an empty cell.
 * Every generated puzzle has exactly one solution: a cell is only removed when the solver
 * still finds exactly one solution afterwards.
 */
export type Level = 'leicht' | 'mittel' | 'schwer';

export interface Shape {
  /** side length: 6 or 9 */
  n: number;
  /** box height and width (6x6: 2 rows x 3 columns) */
  boxR: number;
  boxC: number;
}

export const LEVELS: Record<Level, Shape & { givens: number }> = {
  leicht: { n: 6, boxR: 2, boxC: 3, givens: 16 },
  mittel: { n: 9, boxR: 3, boxC: 3, givens: 34 },
  schwer: { n: 9, boxR: 3, boxC: 3, givens: 25 },
};

export interface Puzzle {
  level: Level;
  /** the clues, 0 where the student fills in */
  puzzle: number[];
  /** the one solution */
  solution: number[];
}

export type Rng = () => number;

/** the cells that share a row, column or box with cell i (without i itself) */
const peerCache = new Map<string, number[][]>();
export function peers(shape: Shape): number[][] {
  const key = `${shape.n}:${shape.boxR}:${shape.boxC}`;
  const hit = peerCache.get(key);
  if (hit) return hit;
  const { n, boxR, boxC } = shape;
  const out: number[][] = [];
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    const br = r - (r % boxR);
    const bc = c - (c % boxC);
    const set = new Set<number>();
    for (let k = 0; k < n; k++) {
      set.add(r * n + k);
      set.add(k * n + c);
    }
    for (let y = br; y < br + boxR; y++) for (let x = bc; x < bc + boxC; x++) set.add(y * n + x);
    set.delete(i);
    out.push([...set]);
  }
  peerCache.set(key, out);
  return out;
}

const popcount = (m: number) => {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
};

/**
 * Counts the solutions of a grid, stopping at `limit`. Backtracking that always fills the
 * cell with the fewest candidates first. With `rng` the candidates are tried in random order
 * and the first solution is written to `out` (used to make a full random grid).
 */
export function countSolutions(grid: readonly number[], shape: Shape, limit = 2, rng?: Rng, out?: number[]): number {
  const { n } = shape;
  const pe = peers(shape);
  const g = [...grid];
  const full = (1 << n) - 1;
  // a clue that clashes with another clue: no solution
  for (let i = 0; i < g.length; i++) if (g[i] && pe[i].some((j) => g[j] === g[i])) return 0;
  let found = 0;
  const cand = (i: number) => {
    let used = 0;
    for (const j of pe[i]) if (g[j]) used |= 1 << (g[j] - 1);
    return full & ~used;
  };
  const step = (): boolean => {
    let best = -1;
    let bestMask = 0;
    let bestCount = n + 1;
    for (let i = 0; i < g.length; i++) {
      if (g[i]) continue;
      const m = cand(i);
      const c = popcount(m);
      if (c === 0) return false;
      if (c < bestCount) {
        best = i;
        bestMask = m;
        bestCount = c;
        if (c === 1) break;
      }
    }
    if (best < 0) {
      found++;
      if (out && found === 1) out.splice(0, out.length, ...g);
      return found >= limit;
    }
    const digits: number[] = [];
    for (let d = 1; d <= n; d++) if (bestMask & (1 << (d - 1))) digits.push(d);
    if (rng) shuffle(digits, rng);
    for (const d of digits) {
      g[best] = d;
      if (step()) return true;
    }
    g[best] = 0;
    return false;
  };
  step();
  return found;
}

function shuffle<T>(a: T[], rng: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** a new random puzzle with exactly one solution */
export function generate(level: Level, rng: Rng = Math.random): Puzzle {
  const shape = LEVELS[level];
  const cells = shape.n * shape.n;
  const solution: number[] = [];
  countSolutions(new Array(cells).fill(0), shape, 1, rng, solution);
  const puzzle = [...solution];
  let givens = cells;
  // remove cells in random order; put a cell back if the puzzle would get a second solution
  for (const i of shuffle([...Array(cells).keys()], rng)) {
    if (givens <= shape.givens) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle, shape, 2) !== 1) puzzle[i] = keep;
    else givens--;
  }
  return { level, puzzle, solution };
}

/** cells whose value clashes with an equal value in the same row, column or box */
export function conflicts(values: readonly number[], shape: Shape): Set<number> {
  const pe = peers(shape);
  const out = new Set<number>();
  values.forEach((v, i) => {
    if (v && pe[i].some((j) => values[j] === v)) out.add(i);
  });
  return out;
}
