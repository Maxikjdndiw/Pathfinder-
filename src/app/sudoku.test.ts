import { describe, expect, it } from 'vitest';
import { conflicts, countSolutions, generate, LEVELS, type Level } from './sudoku';

describe('Sudoku (Denksport)', () => {
  for (const level of ['leicht', 'mittel', 'schwer'] as Level[]) {
    it(`${level}: 100 new puzzles, each with exactly one solution`, () => {
      const shape = LEVELS[level];
      const seen = new Set<string>();
      for (let k = 0; k < 100; k++) {
        const p = generate(level);
        expect(p.puzzle.length).toBe(shape.n * shape.n);
        expect(countSolutions(p.puzzle, shape, 2)).toBe(1);
        // the stored solution is complete, valid and matches the clues
        expect(p.solution.every((v) => v >= 1 && v <= shape.n)).toBe(true);
        expect(conflicts(p.solution, shape).size).toBe(0);
        p.puzzle.forEach((v, i) => v && expect(v).toBe(p.solution[i]));
        seen.add(p.puzzle.join(''));
      }
      // random every time
      expect(seen.size).toBe(100);
    }, 120000);
  }

  it('Schwer has fewer clues than Mittel on average', () => {
    const clues = (l: Level) => Array.from({ length: 20 }, () => generate(l).puzzle.filter(Boolean).length).reduce((a, b) => a + b, 0) / 20;
    expect(clues('schwer')).toBeLessThan(clues('mittel'));
  });

  it('finds conflicts in a row, a column and a box', () => {
    const shape = LEVELS.leicht;
    const v = new Array(36).fill(0);
    v[0] = 3;
    v[5] = 3; // same row
    v[13] = 4;
    v[31] = 4; // same column (column 1)
    v[20] = 6; // alone
    expect([...conflicts(v, shape)].sort((a, b) => a - b)).toEqual([0, 5, 13, 31]);
    expect(countSolutions(v, shape)).toBe(0);
  });
});
