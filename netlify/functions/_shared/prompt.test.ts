import { describe, expect, it } from 'vitest';
import { buildSystem, cleanFields, cleanProfile } from './prompt';

describe('system prompt', () => {
  it('has a cached static block, a cached tab block, a cached offers block and a per-student block', () => {
    const [stat, tab, offers, dyn] = buildSystem('orientierung', { klasse: '10', felder: ['mode', 'Medizin', 'quatsch'] });
    expect(stat.cache_control).toEqual({ type: 'ephemeral' });
    expect(tab.cache_control).toEqual({ type: 'ephemeral' });
    expect(offers.cache_control).toEqual({ type: 'ephemeral' });
    expect(offers.text).toContain('<angebote>');
    expect(dyn.cache_control).toBeUndefined();
    expect(stat.text).toContain('Du bist der Pathfinder-Coach');
    expect(stat.text).toContain('Simone Simoncelli');
    // no template placeholders from the draft left over
    expect(stat.text).not.toMatch(/\[(Datum eintragen|hier eintragen|Vorlage einfügen|einfügen)\]/);
    expect(dyn.text).toContain('<modus>orientierung</modus>');
    expect(dyn.text).toContain('Feld "mode"');
    expect(dyn.text).toContain('Feld "medizin"');
    expect(dyn.text).not.toContain('Feld "jura"');
  });
  it('keeps the static block identical for every student (cache hits)', () => {
    expect(buildSystem('praktika', null)[0].text).toBe(buildSystem('orientierung', { felder: ['ki'] })[0].text);
  });
  it('gives each tab its own focus', () => {
    const cv = buildSystem('cv_linkedin', null)[1].text;
    const uni = buildSystem('studium', null)[1].text;
    expect(cv).toContain('<vorlagen>');
    expect(cv).toContain('LinkedIn');
    expect(cv).not.toContain('Studium-Block');
    expect(uni).toContain('Studium-Block');
    // no offer list in the static or the tab block any more, only in the selection block
    expect(uni).not.toContain('bocconi-bsc');
    expect(buildSystem('praktika', null)[0].text).not.toMatch(/^[a-z0-9-]+ \| .* \| (hochschule|praktikum|wettbewerb) \| /m);
    expect(uni).not.toContain('<vorlagen>');
    expect(buildSystem('praktika', null)[0].text).not.toContain('<vorlagen>');
  });
  it('keeps only known, short profile fields', () => {
    const p = cleanProfile({ felder: ['mode'], cv_status: 'x'.repeat(500), passwort: 'geheim', berufe: [], note: '' });
    expect(p).toEqual({ felder: ['mode'], cv_status: 'x'.repeat(200) });
    expect(cleanProfile('quatsch')).toBeNull();
    // the onboarding fields reach every chat
    expect(cleanProfile({ schulsystem: 'IB', fokus: 'studium', hilfe: ['Unis'], budget_jahr: 'bis 20.000 €' })).toEqual({ schulsystem: 'IB', fokus: 'studium', hilfe: ['Unis'], budget_jahr: 'bis 20.000 €' });
    expect(buildSystem('studium', { note: 'IB 38' })[3].text).toContain('"note":"IB 38"');
  });
  it('A: quotes only the approved wording, with name and role', () => {
    const stat = buildSystem('orientierung', null)[0].text;
    expect(stat).toContain('Simone Simoncelli, Associate bei BlackRock. Feld: Finance. Freigabe liegt vor: ja.');
    expect(stat).toContain('"In Networking investieren"');
    expect(stat).toContain('"Wir wollen den Menschen hinter der Bewerbung kennenlernen."');
    expect(stat).toContain('Nicht kürzen, nicht umschreiben');
  });
  it('B: offers reach the model with deadline, costs, link and check date', () => {
    const stat = buildSystem('praktika', null)[0].text;
    const offers = buildSystem('praktika', null, [{ role: 'user', content: 'Was ist Jugend forscht?' }])[2].text;
    expect(offers).toMatch(/jugend-forscht-2027 \| .*Frist: 2026-11-30 \| Kosten: .* \| Link: https:\/\/\S+ \| geprüft: 2026-11-20/);
    expect(stat).toContain('Dazu habe ich keine geprüfte Information.');
    // field facts arrive for the fields in the profile
    expect(buildSystem('praktika', { felder: ['informatik'] })[3].text).toContain('Feld "informatik"');
  });
  it('C and D: the CV tab knows the three Word templates and the LinkedIn guide', () => {
    const cv = buildSystem('cv_linkedin', null)[1].text;
    for (const t of ['<cv_vorlagen>', 'DAS MACHT MICH AUS', 'SIMULATIONEN, KURSE UND ZERTIFIKATE', 'WETTBEWERBE UND AUSZEICHNUNGEN', '<linkedin_anleitung>', 'Lizenzen und Zertifikate', 'erst ab 16 Jahren']) expect(cv).toContain(t);
    expect(buildSystem('studium', null)[1].text).not.toContain('<linkedin_anleitung>');
    expect(buildSystem('cv_linkedin', null)[0].text).toContain('Codeblock');
  });
  it('Ergänzung 28.11.: each tab gets only its own new sections', () => {
    const stat = buildSystem('orientierung', null)[0].text;
    const tab = (m: Parameters<typeof buildSystem>[0]) => buildSystem(m, null)[1].text;
    expect(tab('orientierung')).toContain('Check-U');
    expect(tab('studium')).toContain('Nachweise bis 20.01.2027');
    expect(tab('studium')).toContain('13 Begabtenförderungswerke');
    expect(tab('studium')).toContain('KMK-Vereinbarung');
    expect(tab('praktika')).toContain('vom Verbot der Kinderarbeit ausgenommen');
    expect(tab('cv_linkedin')).toContain('Körpergröße und Wunschberuf');
    expect(tab('cv_linkedin')).toContain('Quelle (Auszug');
    for (const m of ['orientierung', 'praktika', 'cv_linkedin'] as const) expect(tab(m)).not.toContain('BAföG gibt es');
    expect(tab('studium')).not.toContain('Check-U');
    expect(stat).not.toContain('Check-U');
    expect(stat).not.toContain('Jugendarbeitsschutz');
    // Jugend forscht details only with a matching field
    expect(buildSystem('praktika', { felder: ['informatik'] })[3].text).toContain('Arbeitswelt, Biologie, Chemie');
    expect(buildSystem('praktika', { felder: ['mode'] })[3].text).not.toContain('Arbeitswelt, Biologie, Chemie');
    // date and rules
    expect(buildSystem('praktika', null)[3].text).toMatch(/<heute>\d{4}-\d{2}-\d{2}<\/heute>/);
    expect(stat).toContain('Termine nennst du immer mit Jahr');
    // contradicting statements were not added
    expect(JSON.stringify(buildSystem('studium', { felder: ['informatik'] }))).not.toContain('hier noch keine Termine nennen');
    expect(JSON.stringify(buildSystem('studium', { felder: ['informatik'] }))).not.toContain('jüngere mindestens in Klasse 4');
  });
  it('offers block: only a selection, with counts, rules and stable order', () => {
    const msgs = [{ role: 'user' as const, content: 'Finanzen in den Niederlanden' }];
    const text = buildSystem('studium', null, msgs, '2026-12-01')[2].text;
    const lines = text.split('\n').filter((l) => / \| (hochschule|studiengang|praktikum|wettbewerb|simulation|onlinekurs|sommerkurs|kurs|freiwilligendienst) \| /.test(l));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThanOrEqual(40);
    expect(text).toContain(`Das ist nur eine Auswahl von ${lines.length} Angeboten`);
    expect(text).toMatch(/\d+ Hochschulen/);
    expect(text).toContain('Die Karten im Frontend nutzen immer die vollständige Liste.');
    expect(text).toContain('Sag nie, dass es ein Angebot oder eine Hochschule nicht gibt.');
    expect(text).toContain('ohne ids');
    expect(text).toContain('"geprüft", wenn seine Zeile ein Datum zeigt');
    const ids = lines.map((l) => l.split(' | ')[0]);
    expect(ids).toEqual([...ids].sort());
    // universities carry Rechtsform and Felder
    expect(lines.find((l) => l.includes(' | hochschule | '))).toMatch(/Rechtsform: .* \| Felder: /);
    // same chat, same block (cache hits)
    expect(buildSystem('studium', null, msgs, '2026-12-01')[2].text).toBe(text);
    // the date in the per-student block follows the given day
    expect(buildSystem('studium', null, msgs, '2026-12-01')[3].text).toContain('<heute>2026-12-01</heute>');
  });
  it('unchecked universities show no check date', () => {
    const text = buildSystem('studium', null, [{ role: 'user', content: 'Was ist mit der NUS in Singapur?' }], '2026-12-01')[2].text;
    const line = text.split('\n').find((l) => l.startsWith('nus-singapore |'));
    expect(line).toBeDefined();
    if (line!.includes('noch nicht auf der Quellseite geprüft')) expect(line).not.toMatch(/geprüft: \d/);
  });
  it('accepts only known field ids', () => {
    expect(cleanFields(['KI', 'ki', 'hacking', 3])).toEqual(['ki']);
  });
});
