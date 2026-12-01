import { describe, expect, it } from 'vitest';
import { ANGEBOTS_INDEX } from './data.generated';
import { MAX_OFFERS, selectOffers, STARTER_OFFERS, type SelectMessage } from './select-offers';

const TODAY = '2026-12-01';
const user = (content: string): SelectMessage => ({ role: 'user', content });
const coach = (content: string): SelectMessage => ({ role: 'assistant', content });
const ids = (r: ReturnType<typeof selectOffers>) => r.offers.map((o) => o.id);

describe('offer selection', () => {
  it('without any direction: a mixed starter set of at most 25 with upcoming deadlines', () => {
    const r = selectOffers('orientierung', null, [user('Hallo, ich weiß noch nicht, was ich machen will.')], TODAY);
    expect(r.directed).toBe(false);
    expect(r.offers.length).toBeGreaterThan(0);
    expect(r.offers.length).toBeLessThanOrEqual(STARTER_OFFERS);
    expect(new Set(r.offers.map((o) => o.typ)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(r.offers.map((o) => o.felder[0])).size).toBeGreaterThanOrEqual(5);
    for (const o of r.offers) if (o.frist && /^\d{4}-\d{2}-\d{2}$/.test(o.frist)) expect(o.frist >= TODAY).toBe(true);
    expect(r.total).toBe(ANGEBOTS_INDEX.length);
  });

  it('Finanzen plus Niederlande: both are represented, Dutch finance offers rank first', () => {
    const r = selectOffers('studium', null, [user('Ich interessiere mich für Finanzen und würde gern in den Niederlanden studieren.')], TODAY);
    expect(r.directed).toBe(true);
    expect(r.offers.filter((o) => o.felder.includes('finanzen')).length).toBeGreaterThanOrEqual(2);
    expect(r.offers.filter((o) => o.land === 'NL').length).toBeGreaterThanOrEqual(2);
    const both = ANGEBOTS_INDEX.filter((o) => o.land === 'NL' && o.felder.includes('finanzen'));
    for (const o of both) expect(ids(r)).toContain(o.id);
  });

  it('several fields or countries: each one gets a place', () => {
    const r = selectOffers('studium', null, [user('Medizin in Österreich oder Design in Kanada?')], TODAY);
    expect(r.offers.some((o) => o.felder.includes('medizin'))).toBe(true);
    expect(r.offers.some((o) => o.felder.includes('design'))).toBe(true);
    expect(r.offers.some((o) => o.land === 'AT')).toBe(true);
    expect(r.offers.some((o) => o.land === 'CA')).toBe(true);
  });

  it('a university named directly is always in', () => {
    expect(ids(selectOffers('studium', null, [user('Was kostet ein Jahr an der Bocconi?')], TODAY))).toContain('bocconi-bsc');
    expect(ids(selectOffers('orientierung', null, [user('Erzähl mir was über die University of St Andrews')], TODAY))).toContain('st-andrews');
  });

  it('short forms: LSE, TUM and ETH, but the German word "mit" is not MIT', () => {
    expect(ids(selectOffers('studium', null, [user('Wie schwer ist es, an die lse zu kommen?')], TODAY))).toContain('lse-undergraduate');
    const r = selectOffers('studium', null, [user('TUM oder ETH, was ist besser?')], TODAY);
    expect(ids(r)).toContain('tum-informatik');
    expect(ids(r)).toContain('eth-zuerich-bachelor');
    expect(ids(selectOffers('praktika', null, [user('Ich will was mit Medien machen')], TODAY))).not.toContain('mit-undergraduate');
    expect(ids(selectOffers('studium', null, [user('Wie komme ich ans MIT?')], TODAY))).toContain('mit-undergraduate');
  });

  it('ids from earlier markers stay in, even after the topic changes', () => {
    const msgs = [
      user('Ich mag Mode'),
      coach('Hier sind Ideen.\n[[EMPFEHLUNGEN: felder=mode | stufe=mittel | ids=marangoni-milano,ied-milano]]\n[[FRISTEN: jugend-forscht-2027: passt zu dir]]'),
      user('Und Unis?'),
      coach('Schau mal.\n[[KARTE: ual-csm]]\n[[QUELLEN: bocconi-bsc,gibt-es-nicht]]'),
      user('Eigentlich doch eher Informatik in Deutschland.'),
    ];
    const r = selectOffers('studium', null, msgs, TODAY);
    for (const id of ['marangoni-milano', 'ied-milano', 'jugend-forscht-2027', 'ual-csm', 'bocconi-bsc']) expect(ids(r)).toContain(id);
    expect(ids(r)).not.toContain('gibt-es-nicht');
    expect(r.offers.some((o) => o.felder.includes('informatik') && o.land === 'DE')).toBe(true);
  });

  it('never more than 40; the newest earlier ids win', () => {
    const all = ANGEBOTS_INDEX.map((o) => o.id);
    const old = coach(`[[EMPFEHLUNGEN: felder=ki | ids=${all.slice(0, 30).join(',')}]]`);
    const recent = coach(`[[KARTE: ${all.slice(30, 60).join(',')}]]`);
    const r = selectOffers('studium', { felder: ['finanzen', 'informatik'] }, [user('Hallo'), old, user('weiter'), recent, user('Finanzen, Informatik, Medizin, Jura in UK, USA, Spanien und Schweden, Praktikum oder Wettbewerb')], TODAY);
    expect(r.offers.length).toBe(MAX_OFFERS);
    for (const id of all.slice(30, 60)) expect(ids(r)).toContain(id);
    const wide = selectOffers('praktika', null, [user('Finanzen, Informatik, Medizin, Jura, Design in Deutschland, UK, USA, Spanien und Schweden, Praktikum, Sommerkurs oder Wettbewerb')], TODAY);
    expect(wide.offers.length).toBeLessThanOrEqual(MAX_OFFERS);
  });

  it('the same input gives the same output, sorted by id', () => {
    const msgs = [user('Ich suche ein Praktikum in München im Bereich Informatik'), coach('[[EMPFEHLUNGEN: felder=informatik | ids=sap-sommerpraktikum-schueler]]'), user('Und Wettbewerbe?')];
    const a = selectOffers('praktika', { felder: ['informatik'], stufe: 'mittel' }, msgs, TODAY);
    const b = selectOffers('praktika', { felder: ['informatik'], stufe: 'mittel' }, msgs.map((m) => ({ ...m })), TODAY);
    expect(ids(a)).toEqual(ids(b));
    expect(ids(a)).toEqual([...ids(a)].sort());
  });

  it('expired deadlines rank lower', () => {
    const past = ANGEBOTS_INDEX.filter((o) => o.typ === 'wettbewerb' && o.frist && o.frist < TODAY);
    if (!past.length) return;
    const r = selectOffers('praktika', null, [user('Ich suche einen Wettbewerb')], TODAY);
    const comp = ANGEBOTS_INDEX.filter((o) => o.typ === 'wettbewerb');
    const open = comp.filter((o) => !(o.frist && /^\d{4}/.test(o.frist) && o.frist < TODAY));
    // all open competitions fit in 40, so none of them is pushed out by an expired one
    if (open.length <= MAX_OFFERS) for (const o of open) expect(ids(r)).toContain(o.id);
  });
});
