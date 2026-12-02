import { describe, expect, it } from 'vitest';
import { schoolInfo, toProfile } from './onboarding';

// December 2026: the school year 2026/27 ends in summer 2027
const DEC = new Date('2026-12-01T12:00:00');
const MAR = new Date('2027-03-01T12:00:00');

describe('onboarding: school years', () => {
  it('Deutsche Schule: Klasse 13 finishes this summer, Klasse 10 in 2030', () => {
    expect(schoolInfo('de', 13, undefined, DEC)).toMatchObject({ abschlussjahr: 2027, jahreBis: 1, klasse: 13, schuljahre: 13, stufe: 'abschluss' });
    expect(schoolInfo('de', 11, undefined, DEC)).toMatchObject({ abschlussjahr: 2029, jahreBis: 3, stufe: 'mittel' });
    expect(schoolInfo('de', 10, undefined, DEC)).toMatchObject({ abschlussjahr: 2030, jahreBis: 4, stufe: 'jung' });
    expect(schoolInfo('de', 13, undefined, MAR)).toMatchObject({ abschlussjahr: 2027, jahreBis: 0 });
  });
  it('A-Levels: Year 13 is the last year', () => {
    expect(schoolInfo('alevel', 12, undefined, DEC)).toMatchObject({ abschlussjahr: 2028, jahreBis: 2 });
  });
  it('IB: DP 2 is the last year, 12 or 13 years give the comparable class', () => {
    expect(schoolInfo('ib', 7, 12, DEC)).toMatchObject({ abschlussjahr: 2027, jahreBis: 1, klasse: 12, schuljahre: 12 });
    expect(schoolInfo('ib', 6, 13, DEC)).toMatchObject({ abschlussjahr: 2028, jahreBis: 2, klasse: 12, schuljahre: 13 });
    expect(schoolInfo('ib', 5, 13, DEC)).toMatchObject({ abschlussjahr: 2029, jahreBis: 3, klasse: 11 });
  });
});

describe('onboarding: profile', () => {
  it('fokus studium with 2 years or less, study budget and scholarship', () => {
    const p = toProfile({ system: 'ib', stufe: 6, jahre: 13, richtung: 'weiss', felder: ['finanzen'], ziel: 'ausland', budget: 4, budgetExtra: true, hilfe: ['unis', 'cv'] }, DEC);
    expect(p).toMatchObject({ schulsystem: 'IB', schulstufe: 'DP 1', schuljahre: '13', abschlussjahr: '2028', jahre_bis_abschluss: '2', fokus: 'studium', felder: ['finanzen'], studienziel: 'Studium im Ausland', budget_fuer: 'Studium', stipendium_noetig: 'ja', hilfe: ['Unis', 'CV und LinkedIn'] });
    expect(String(p.budget_jahr)).toContain('20.000');
  });
  it('fokus kurse_praktika with more than 2 years, course budget', () => {
    const p = toProfile({ system: 'de', stufe: 9, budget: 0, budgetExtra: true }, DEC);
    expect(p).toMatchObject({ fokus: 'kurse_praktika', budget_fuer: 'Kurse, Summer Schools und Programme', so_guenstig_wie_moeglich: 'ja', budget_jahr: 'kostenlos', klasse: '9', stufe: 'jung' });
    expect(p).not.toHaveProperty('stipendium_noetig');
  });
  it('skipped questions leave no fields', () => {
    const p = toProfile({ system: 'alevel', stufe: 13 }, DEC);
    for (const k of ['richtung', 'felder', 'studienziel', 'budget_jahr', 'hilfe']) expect(p).not.toHaveProperty(k);
  });
});
