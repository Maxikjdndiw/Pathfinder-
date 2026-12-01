/**
 * Picks the offers the coach sees in this chat (at most 40 of the full list), without an extra
 * API call. Pure function: the same mode, profile, messages and date always give the same lines.
 *
 * 1. Anchors: ids from the coach's earlier markers (ids=, KARTE, QUELLEN, FRISTEN) and offers the
 *    student names (name or provider, whole words, short forms like LSE, TUM, ETH). Newest first.
 * 2. Direction: profile fields plus keywords for fields, countries, cities and offer types in the
 *    student's messages; newer messages weigh more.
 * 3. Ranking by field, country or city, type, Stufe and tab; expired deadlines rank lower. Every
 *    named field, country, city and type gets at least two places.
 * Without any direction: a mixed starter set of 25 (upcoming deadlines, several types and fields).
 */
import { ANGEBOTS_INDEX, type IndexOffer } from './data.generated';

export type SelectMode = 'orientierung' | 'cv_linkedin' | 'praktika' | 'studium';
export interface SelectProfile {
  felder?: string[];
  stufe?: string;
}
export interface SelectMessage {
  role: 'user' | 'assistant';
  content: string;
}
export interface OfferSelection {
  /** the chosen offers, sorted by id (stable prompt, better cache hits) */
  offers: IndexOffer[];
  /** size of the full list */
  total: number;
  /** offers per type in the full list */
  perTyp: Record<string, number>;
  /** true when fields, countries, cities or types steered the choice */
  directed: boolean;
}

export const MAX_OFFERS = 40;
export const STARTER_OFFERS = 25;
const PER_SIGNAL = 2;

// ---------- text helpers ----------
/** lower case, accents and umlauts flattened (ä to a, ß to ss) */
export function norm(s: string): string {
  return s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');
}
const words = (s: string): string[] => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

/** a keyword: "stem" matches words starting with it, "word$" only the whole word, "a b" a phrase */
function hits(ws: string[], joined: string, kw: string): boolean {
  if (kw.includes(' ')) return joined.includes(` ${kw}`);
  if (kw.endsWith('$')) return ws.includes(kw.slice(0, -1));
  return ws.some((w) => w.startsWith(kw));
}

// ---------- keywords (German and English) ----------
const FIELD_KEYWORDS: Record<string, string[]> = {
  ki: ['ki$', 'ai$', 'kunstliche intelligenz', 'artificial intelligence', 'machine learning', 'maschinelles lernen', 'deep learning', 'chatgpt$'],
  informatik: ['informatik', 'programmier', 'coding', 'coden', 'software', 'computer', 'it$', 'webentwickl', 'web development', 'hacker', 'hackathon', 'cyber', 'data science', 'datenanalyse'],
  ingenieur: ['ingenieur', 'engineer', 'maschinenbau', 'elektrotechnik', 'mechatronik', 'technik$', 'robot', 'luftfahrt', 'aerospace'],
  naturwiss: ['naturwissenschaft', 'science$', 'sciences$', 'physik', 'physics', 'chemie', 'chemistry', 'biolog', 'mathe', 'math', 'forschung', 'research'],
  finanzen: ['finanz', 'finance', 'financial', 'bank', 'invest', 'borse', 'stock market', 'trading', 'asset management', 'private equity', 'wirtschaftsprufung', 'accounting', 'versicherung'],
  politik: ['politik', 'politic', 'government', 'regierung', 'bundestag', 'parlament', 'demokrat', 'policy'],
  sprachen: ['sprachen$', 'fremdsprach', 'language', 'ubersetz', 'dolmetsch', 'translation', 'linguist'],
  wirtschaft: ['wirtschaft', 'bwl$', 'vwl$', 'business', 'economics', 'okonom', 'betriebswirt', 'volkswirt', 'management'],
  beratung: ['beratung', 'berater', 'consult', 'mckinsey', 'bcg$', 'bain$'],
  'intl-business': ['international business', 'internationales business', 'international management', 'global business'],
  eu: ['eu$', 'europaische union', 'european union', 'brussel'],
  'internationale-orgs': ['vereinte nationen', 'united nations', 'uno$', 'un$', 'nato$', 'unesco', 'unicef', 'ngo$', 'ngos$', 'internationale organisation', 'international organi'],
  diplomatie: ['diplomat', 'auswartig', 'foreign service', 'botschaft', 'embassy'],
  gruendung: ['firma grunden', 'unternehmen grunden', 'grundung', 'grunder', 'startup', 'start up', 'entrepreneur', 'eigene firma', 'eigenes unternehmen'],
  gesundheit: ['gesundheit', 'health', 'pflege', 'pharma', 'biotech'],
  lehramt: ['lehramt', 'lehrer', 'teacher', 'teaching', 'padagog'],
  sport: ['sport', 'fitness', 'athlet'],
  jura: ['jura$', 'jurist', 'rechtswissenschaft', 'law$', 'anwalt', 'lawyer', 'richter'],
  medizin: ['medizin', 'medicine', 'medical', 'arzt', 'arztin', 'doctor', 'chirurg'],
  medien: ['medien', 'media', 'journalis', 'film', 'fernseh', 'podcast', 'youtube', 'presse'],
  marketing: ['marketing', 'werbung', 'advertising', 'social media', 'branding'],
  mode: ['mode$', 'fashion', 'modedesign', 'textil', 'luxus', 'luxury'],
  architektur: ['architekt', 'architecture', 'stadtplanung', 'urban'],
  design: ['design', 'grafik', 'graphic', 'gestaltung', 'ux$', 'illustration', 'kunst', 'arts$'],
  psychologie: ['psycholog', 'therapeut', 'neurowissenschaft', 'neuroscience'],
};

const COUNTRY_KEYWORDS: Record<string, string[]> = {
  DE: ['deutschland', 'germany', 'inland'],
  IT: ['italien', 'italy'],
  ES: ['spanien', 'spain'],
  NL: ['niederlande', 'netherlands', 'holland', 'hollandisch', 'niederlandisch', 'dutch'],
  GB: ['england', 'grossbritannien', 'britain', 'british', 'uk$', 'vereinigtes konigreich', 'united kingdom', 'schottland', 'scotland', 'wales$'],
  US: ['usa$', 'amerika', 'america', 'vereinigte staaten', 'united states'],
  CH: ['schweiz', 'switzerland', 'swiss'],
  AT: ['osterreich', 'austria'],
  CN: ['china$', 'chinesisch'],
  HK: ['hongkong', 'hong kong'],
  DK: ['danemark', 'denmark', 'danish'],
  FR: ['frankreich', 'france'],
  IE: ['irland', 'ireland', 'irish'],
  SE: ['schweden', 'sweden', 'swedish'],
  LV: ['lettland', 'latvia'],
  FI: ['finnland', 'finland'],
  NO: ['norwegen', 'norway'],
  PT: ['portugal'],
  SG: ['singapur', 'singapore'],
  CA: ['kanada', 'canada'],
  INT: ['online$'],
};
/** regions: several countries at once */
const REGION_KEYWORDS: [string[], string[]][] = [
  [['skandinavien', 'scandinavia', 'nordeuropa', 'nordics'], ['SE', 'NO', 'DK', 'FI']],
  [['asien', 'asia'], ['CN', 'HK', 'SG']],
  [['nordamerika', 'north america'], ['US', 'CA']],
  [['baltikum', 'baltic'], ['LV']],
];
const ABROAD = ['ausland', 'abroad', 'international studieren', 'nicht in deutschland'];

/** English and other names of cities that the list writes in German */
const CITY_ALIASES: Record<string, string> = {
  munich: 'munchen',
  milan: 'mailand',
  milano: 'mailand',
  cologne: 'koln',
  vienna: 'wien',
  copenhagen: 'kopenhagen',
  lisbon: 'lissabon',
  rome: 'rom',
  roma: 'rom',
  turin: 'turin',
  torino: 'turin',
  singapore: 'singapur',
  hong: 'hongkong',
  geneva: 'genf',
  nuremberg: 'nurnberg',
};
/** words in the ort field that are not places */
const ORT_STOP = new Set(
  'filialen zentrale standorte standort deutschland deutschlandweit bundesweit internate ganz umgebung mehrere stadte beispiel anderem weitere werke niederlassungen behorden direktionen hauptverwaltungen campus partnerschulen wechselnde europa digital online mitte saale clear water norddeutschland baden wurttemberg schleswig holstein city rheingau indien china ghana argentinien massachusetts connecticut jersey pennsylvania main unter zum und bei bay new san am der des'.split(' '),
);
/** city names that are also everyday words: only count when the student writes them capitalised */
const AMBIGUOUS_CITY = new Set(['essen', 'halle', 'heide', 'bath', 'leiden', 'rom', 'hagen', 'lund']);

type TypeRule = { key: string; kws: string[]; match: (o: IndexOffer) => boolean };
const UNI = (o: IndexOffer) => o.typ === 'hochschule' || o.typ === 'studiengang';
const TYPE_RULES: TypeRule[] = [
  { key: 'praktikum', kws: ['praktik', 'internship', 'werkstudent', 'schnupper'], match: (o) => o.typ === 'praktikum' },
  { key: 'wettbewerb', kws: ['wettbewerb', 'olympiad', 'competition', 'contest', 'award', 'challenge', 'hackathon'], match: (o) => o.typ === 'wettbewerb' },
  { key: 'dual', kws: ['duales studium', 'dual studieren', 'duale ausbildung', 'dual$', 'duale$', 'dualen$', 'duales$'], match: (o) => /dual/i.test(o.id) || /dual/i.test(o.name) },
  { key: 'gapyear', kws: ['gap year', 'gapyear', 'freiwillig', 'fsj$', 'foj$', 'bundesfreiwillig', 'auslandsjahr', 'volunteer', 'work and travel'], match: (o) => o.typ === 'freiwilligendienst' },
  { key: 'sommerkurs', kws: ['sommerkurs', 'sommerschule', 'summer school', 'summer program', 'summer course', 'sommerakademie', 'ferienkurs', 'sommerprogramm'], match: (o) => o.typ === 'sommerkurs' || o.typ === 'kurs' },
  { key: 'studium', kws: ['studium$', 'studieren', 'studiengang', 'studienplatz', 'uni$', 'unis$', 'universit', 'hochschul', 'bachelor', 'degree', 'undergraduate'], match: UNI },
  { key: 'online', kws: ['onlinekurs', 'online kurs', 'online course', 'mooc$', 'simulation', 'planspiel'], match: (o) => o.typ === 'simulation' || o.typ === 'onlinekurs' },
];

/** short forms students use; values are id prefixes or exact ids */
const SHORT_FORMS: { form: string; ids: string[]; caseSensitive?: boolean }[] = [
  { form: 'lse', ids: ['lse-'] },
  { form: 'tum', ids: ['tum-'] },
  { form: 'eth', ids: ['eth-'] },
  { form: 'epfl', ids: ['epfl'] },
  { form: 'hsg', ids: ['hsg-'] },
  { form: 'st gallen', ids: ['hsg-'] },
  { form: 'lmu', ids: ['lmu-'] },
  { form: 'ucl', ids: ['ucl-'] },
  { form: 'kcl', ids: ['kcl-'] },
  { form: 'kings college', ids: ['kcl-'] },
  { form: 'MIT', ids: ['mit-'], caseSensitive: true },
  { form: 'KIT', ids: ['kit-'], caseSensitive: true },
  { form: 'rwth', ids: ['rwth-'] },
  { form: 'whu', ids: ['whu-'] },
  { form: 'ebs', ids: ['ebs-'] },
  { form: 'sse', ids: ['sse-'] },
  { form: 'kth', ids: ['kth-'] },
  { form: 'cbs', ids: ['cbs-'] },
  { form: 'upf', ids: ['upf-'] },
  { form: 'nyu', ids: ['nyu-'] },
  { form: 'nus', ids: ['nus-'] },
  { form: 'ntu', ids: ['ntu-'] },
  { form: 'smu', ids: ['smu-'] },
  { form: 'ubc', ids: ['ubc'] },
  { form: 'cuhk', ids: ['cuhk'] },
  { form: 'hku', ids: ['hku-'] },
  { form: 'hkust', ids: ['hkust-'] },
  { form: 'uva', ids: ['uva-'] },
  { form: 'ual', ids: ['ual-'] },
  { form: 'csm', ids: ['ual-csm'] },
  { form: 'saint martins', ids: ['ual-csm'] },
  { form: 'wu wien', ids: ['wu-wien'] },
  { form: 'sciences po', ids: ['sciences-po'] },
  { form: 'frankfurt school', ids: ['frankfurt-school'] },
  { form: 'humboldt', ids: ['hu-berlin'] },
  { form: 'hu berlin', ids: ['hu-berlin'] },
  { form: 'fu berlin', ids: ['fu-berlin'] },
  { form: 'tu berlin', ids: ['tu-berlin'] },
  { form: 'wharton', ids: ['upenn-'] },
  { form: 'upenn', ids: ['upenn-'] },
  { form: 'ie university', ids: ['ie-university'] },
];

/** words that never identify one offer by themselves */
const GENERIC = new Set(
  'universitat universitaet university universiteit universitat universita universidad uni school college hochschule fachhochschule business bachelor master science sciences technology technologie technische technical institute institut international applied management economics studium duales duale programm program programme summer sommer academy akademie jugend junge schuler schule student studenten deutsch deutsche deutscher deutschen national nationale europaische european stiftung foundation camp woche week young youth global world welt zentrum center centre royal state free freie polytechnic istituto escuela ecole kurs course online praktikum wettbewerb bundeswettbewerb undergraduate college fakultat department'.split(' '),
);

// ---------- precomputed per list ----------
interface Prepared {
  cities: Map<string, Set<string>>; // city word -> offer ids
  tokens: Map<string, Set<string>>; // distinctive name word -> offer ids
  phrases: { phrase: string; id: string }[]; // core names ("universitat mannheim" -> "uni mannheim")
  byId: Map<string, IndexOffer>;
}
const cache = new WeakMap<IndexOffer[], Prepared>();

const ALL_KEYWORDS = [...Object.values(FIELD_KEYWORDS).flat(), ...Object.values(COUNTRY_KEYWORDS).flat(), ...TYPE_RULES.flatMap((t) => t.kws)].map((k) => k.replace(/\$$/, ''));
const isKeyword = (w: string) => ALL_KEYWORDS.some((k) => !k.includes(' ') && (w === k || w.startsWith(k)));
const uniWord = (s: string) => s.replace(/\b(universitat|universitaet|university|universiteit|universita|universidad|universite)\b/g, 'uni');

function prepare(index: IndexOffer[]): Prepared {
  const hit = cache.get(index);
  if (hit) return hit;
  const cities = new Map<string, Set<string>>();
  for (const o of index)
    for (const w of words(o.ort))
      if (w.length >= 3 && !ORT_STOP.has(w) && !/^\d/.test(w)) (cities.get(w) ?? cities.set(w, new Set()).get(w)!).add(o.id);
  const df = new Map<string, Set<string>>();
  for (const o of index) for (const w of new Set(words(`${o.name} ${o.anbieter}`))) (df.get(w) ?? df.set(w, new Set()).get(w)!).add(o.id);
  const tokens = new Map<string, Set<string>>();
  for (const [w, ids] of df)
    if (w.length >= 4 && ids.size <= 2 && !GENERIC.has(w) && !cities.has(w) && !isKeyword(w) && !/^\d+$/.test(w)) tokens.set(w, ids);
  const phrases = index.flatMap((o) => {
    // the core name: before the first comma or bracket ("Universität Mannheim, Bachelor BWL")
    const core = uniWord(words(o.name.split(/[,(]/)[0]).join(' '));
    return core.split(' ').length >= 2 ? [{ phrase: core, id: o.id }] : [];
  });
  const prepared = { cities, tokens, phrases, byId: new Map(index.map((o) => [o.id, o])) };
  cache.set(index, prepared);
  return prepared;
}

// ---------- reading the chat ----------
const MARKER = /\[\[(EMPFEHLUNGEN|KARTE|QUELLEN|FRISTEN):([^\]]*)\]\]/g;
function markerIds(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(MARKER)) {
    const [, kind, body] = m;
    if (kind === 'EMPFEHLUNGEN') {
      const ids = /ids=([^|]*)/.exec(body)?.[1] ?? '';
      out.push(...ids.split(','));
    } else if (kind === 'FRISTEN') out.push(...body.split('|').map((p) => p.split(':')[0]));
    else out.push(...body.split(','));
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

function mentionedIds(text: string, p: Prepared, index: IndexOffer[]): string[] {
  const ws = words(text);
  const joined = ` ${uniWord(ws.join(' '))} `;
  const out: string[] = [];
  for (const sf of SHORT_FORMS) {
    const found = sf.caseSensitive ? new RegExp(`\\b${sf.form}\\b`).test(text) : joined.includes(` ${norm(sf.form)} `);
    if (found) for (const o of index) if (sf.ids.some((x) => (x.endsWith('-') ? o.id.startsWith(x) : o.id === x))) out.push(o.id);
  }
  for (const { phrase, id } of p.phrases) if (joined.includes(` ${phrase} `)) out.push(id);
  for (const w of ws) {
    const ids = p.tokens.get(w);
    if (ids) out.push(...[...ids].sort());
  }
  return out;
}

interface Signals {
  fields: Map<string, number>;
  countries: Map<string, number>;
  cities: Map<string, number>;
  types: Map<string, number>;
}
const add = (m: Map<string, number>, k: string, w: number) => m.set(k, (m.get(k) ?? 0) + w);

function readSignals(userTexts: string[], p: Prepared, profile: SelectProfile | null): Signals {
  const s: Signals = { fields: new Map(), countries: new Map(), cities: new Map(), types: new Map() };
  for (const f of profile?.felder ?? []) if (FIELD_KEYWORDS[f]) add(s.fields, f, 0.5);
  // userTexts: newest first; the newest message counts 1, the one before 1/2, then 1/3 ...
  userTexts.forEach((text, age) => {
    const w = 1 / (age + 1);
    const ws = words(text);
    const joined = ` ${ws.join(' ')} `;
    for (const [f, kws] of Object.entries(FIELD_KEYWORDS)) if (kws.some((k) => hits(ws, joined, k))) add(s.fields, f, w);
    for (const [c, kws] of Object.entries(COUNTRY_KEYWORDS)) if (kws.some((k) => hits(ws, joined, k))) add(s.countries, c, w);
    for (const [kws, cs] of REGION_KEYWORDS) if (kws.some((k) => hits(ws, joined, k))) cs.forEach((c) => add(s.countries, c, w));
    if (ABROAD.some((k) => hits(ws, joined, k))) add(s.countries, 'ABROAD', w);
    for (const t of TYPE_RULES) if (t.kws.some((k) => hits(ws, joined, k))) add(s.types, t.key, w);
    const raw = text.split(/[^\p{L}0-9]+/u).filter(Boolean);
    raw.forEach((r) => {
      const n = CITY_ALIASES[norm(r)] ?? norm(r);
      if (!p.cities.has(n)) return;
      if (AMBIGUOUS_CITY.has(n) && r[0] !== r[0].toUpperCase()) return;
      add(s.cities, n, w);
    });
  });
  return s;
}

// ---------- ranking ----------
const STUFEN = ['jung', 'mittel', 'abschluss'];
const isIso = (d: string | null): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);

function relevance(o: IndexOffer, s: Signals, p: Prepared): number {
  let r = 0;
  for (const f of o.felder) r += 3 * (s.fields.get(f) ?? 0);
  r += 3 * (s.countries.get(o.land) ?? 0);
  if (o.land !== 'DE' && o.land !== 'INT') r += 1.5 * (s.countries.get('ABROAD') ?? 0);
  for (const [c, w] of s.cities) if (p.cities.get(c)?.has(o.id)) r += 3 * w;
  for (const t of TYPE_RULES) if (s.types.has(t.key) && t.match(o)) r += 2 * s.types.get(t.key)!;
  return r;
}

function bonus(o: IndexOffer, mode: SelectMode, stufe: string | undefined, today: string): number {
  let b = 0;
  if (stufe) b += o.stufen.includes(stufe) ? 1 : -1;
  if (mode === 'studium') b += UNI(o) ? 1.5 : 0;
  if (mode === 'praktika') b += UNI(o) ? 0 : 1.5;
  if (isIso(o.frist) && o.frist < today) b -= 2;
  return b;
}

/** sooner upcoming deadline first, then open deadlines, then expired ones; ties by id */
function byDeadline(today: string) {
  const rank = (o: IndexOffer) => (isIso(o.frist) ? (o.frist >= today ? 0 : 2) : 1);
  return (a: IndexOffer, b: IndexOffer) =>
    rank(a) - rank(b) || (rank(a) === 0 && a.frist !== b.frist ? (a.frist! < b.frist! ? -1 : 1) : a.id < b.id ? -1 : 1);
}

const byScore = (today: string) => {
  const d = byDeadline(today);
  return (a: { o: IndexOffer; score: number }, b: { o: IndexOffer; score: number }) => b.score - a.score || d(a.o, b.o);
};

/** no direction yet: upcoming deadlines that fit the Stufe, spread over types and fields */
function starter(index: IndexOffer[], mode: SelectMode, stufe: string | undefined, today: string, taken: Set<string>, room: number): IndexOffer[] {
  const pool = index.filter((o) => !taken.has(o.id) && (!stufe || o.stufen.includes(stufe)) && !(isIso(o.frist) && o.frist < today)).sort(byDeadline(today));
  const buckets = new Map<string, IndexOffer[]>();
  for (const o of pool) (buckets.get(o.typ) ?? buckets.set(o.typ, []).get(o.typ)!).push(o);
  const typs = [...buckets.keys()].sort();
  // how many of one type: an even share, more universities in the Studium tab, fewer in Praktika
  const even = Math.max(3, Math.ceil(room / Math.max(1, typs.length)));
  const cap = (t: string) => {
    const uni = t === 'hochschule' || t === 'studiengang';
    if (mode === 'studium') return uni ? Math.ceil(room / 2) : even;
    if (mode === 'praktika') return uni ? 2 : even + 1;
    return even;
  };
  const out: IndexOffer[] = [];
  const typUse = new Map<string, number>();
  const fieldUse = new Map<string, number>();
  // round robin over the types; one main field at most three times
  for (let progress = true; progress && out.length < room; ) {
    progress = false;
    for (const t of typs) {
      if (out.length >= room) break;
      if ((typUse.get(t) ?? 0) >= cap(t)) continue;
      const list = buckets.get(t)!;
      const i = list.findIndex((o) => (fieldUse.get(o.felder[0] ?? '') ?? 0) < 3);
      if (i < 0) continue;
      const [o] = list.splice(i, 1);
      out.push(o);
      typUse.set(t, (typUse.get(t) ?? 0) + 1);
      fieldUse.set(o.felder[0] ?? '', (fieldUse.get(o.felder[0] ?? '') ?? 0) + 1);
      progress = true;
    }
  }
  return out;
}

export function selectOffers(
  mode: SelectMode,
  profile: SelectProfile | null,
  messages: SelectMessage[],
  today: string,
  index: IndexOffer[] = ANGEBOTS_INDEX,
): OfferSelection {
  const p = prepare(index);
  const stufe = STUFEN.includes(profile?.stufe ?? '') ? profile!.stufe : undefined;
  const newestFirst = [...messages].reverse();

  // 1. anchors, newest message first
  const anchors: string[] = [];
  for (const m of newestFirst) {
    const ids = [...markerIds(m.content), ...(m.role === 'user' ? mentionedIds(m.content, p, index) : [])];
    for (const id of ids) if (p.byId.has(id) && !anchors.includes(id)) anchors.push(id);
  }
  const picked = new Set(anchors.slice(0, MAX_OFFERS));

  // 2. direction
  const userTexts = newestFirst.filter((m) => m.role === 'user').map((m) => m.content.replace(MARKER, ' '));
  const s = readSignals(userTexts, p, profile);
  const directed = s.fields.size + s.countries.size + s.cities.size + s.types.size > 0;

  if (directed) {
    const ranked = index
      .map((o) => ({ o, rel: relevance(o, s, p) }))
      .filter((x) => x.rel > 0)
      .map((x) => ({ o: x.o, score: x.rel + bonus(x.o, mode, stufe, today) }))
      .sort(byScore(today));
    const take = (pred: (o: IndexOffer) => boolean) => {
      let n = 0;
      for (const { o } of ranked) {
        if (picked.size >= MAX_OFFERS || n >= PER_SIGNAL) return;
        if (!pred(o)) continue;
        if (!picked.has(o.id)) picked.add(o.id);
        n++;
      }
    };
    // 3. every named field, country, city and type is represented (strongest signal first)
    const strongest = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k]) => k);
    for (const f of strongest(s.fields)) take((o) => o.felder.includes(f));
    for (const c of strongest(s.countries)) take((o) => (c === 'ABROAD' ? o.land !== 'DE' && o.land !== 'INT' : o.land === c));
    for (const c of strongest(s.cities)) take((o) => p.cities.get(c)!.has(o.id));
    for (const t of strongest(s.types)) take(TYPE_RULES.find((r) => r.key === t)!.match);
    for (const { o } of ranked) {
      if (picked.size >= MAX_OFFERS) break;
      picked.add(o.id);
    }
  } else if (picked.size < STARTER_OFFERS) {
    for (const o of starter(index, mode, stufe, today, picked, STARTER_OFFERS - picked.size)) picked.add(o.id);
  }

  const perTyp: Record<string, number> = {};
  for (const o of index) perTyp[o.typ] = (perTyp[o.typ] ?? 0) + 1;
  return {
    offers: [...picked].sort().map((id) => p.byId.get(id)!),
    total: index.length,
    perTyp,
    directed,
  };
}
