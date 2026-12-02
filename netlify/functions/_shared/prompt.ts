/**
 * System prompt for the Pathfinder DE coach.
 * Block 1 (cached, the same for every student and tab): coach rules, field profiles, tips.
 * Block 2 (cached, one per tab): the tab's focus, for example the CV templates or the study knowledge.
 * Block 3 (cached): the offers chosen for this chat (select-offers.ts, at most 40, sorted by id).
 * Block 4 (changes per student): knowledge for the chosen fields and the shared profile.
 */
import type Anthropic from '@anthropic-ai/sdk';
import {
  COST_LEGEND,
  CROSS_NOTE,
  FIELD_IDS,
  FIELD_PROFILES,
  PROMPT_CORE,
  TIPPS_ALLGEMEIN,
  VORLAGEN,
  WISSEN_BY_FIELD,
  WISSEN_GENERAL,
  WISSEN_STUDIUM,
  WISSEN_BY_MODUS,
  DASHBOARD_WISSEN,
  LINKEDIN_WISSEN,
  CV_VORLAGEN,
} from './data.generated';
import { MENTORS } from '../../../src/content/mentors';
import { selectOffers, type SelectMessage } from './select-offers';

export const MODES = ['orientierung', 'cv_linkedin', 'praktika', 'studium'] as const;
export type Mode = (typeof MODES)[number];

/** One profile per access code, shared by all four tabs (stored in the student's browser). */
export interface Profile {
  klasse?: string;
  bundesland?: string;
  interessen?: string[];
  felder?: string[];
  note?: string;
  berufe?: string[];
  cv_status?: string;
  ziel?: string;
  naechster_schritt?: string;
  stufe?: string;
  /** from the onboarding (src/app/onboarding.ts) */
  schulsystem?: string;
  schulstufe?: string;
  schuljahre?: string;
  abschlussjahr?: string;
  jahre_bis_abschluss?: string;
  fokus?: string;
  richtung?: string;
  studienziel?: string;
  budget_jahr?: string;
  budget_fuer?: string;
  stipendium_noetig?: string;
  so_guenstig_wie_moeglich?: string;
  hilfe?: string[];
}
const PROFILE_TEXT = [
  'klasse', 'bundesland', 'note', 'cv_status', 'ziel', 'naechster_schritt', 'stufe',
  // onboarding
  'schulsystem', 'schulstufe', 'schuljahre', 'abschlussjahr', 'jahre_bis_abschluss', 'fokus', 'richtung', 'studienziel',
  'budget_jahr', 'budget_fuer', 'stipendium_noetig', 'so_guenstig_wie_moeglich',
] as const;
const PROFILE_LIST = ['interessen', 'felder', 'berufe', 'hilfe'] as const;

/** Only the known profile fields, short, so a tampered browser cannot blow up the prompt. */
export function cleanProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of PROFILE_TEXT) if (typeof r[k] === 'string' || typeof r[k] === 'number') out[k] = String(r[k]).trim().slice(0, 200);
  for (const k of PROFILE_LIST)
    if (Array.isArray(r[k])) out[k] = (r[k] as unknown[]).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 10);
  for (const k of Object.keys(out)) if (out[k] === '' || (Array.isArray(out[k]) && !(out[k] as unknown[]).length)) delete out[k];
  return Object.keys(out).length ? (out as Profile) : null;
}

const STAND = '20.11.2026';

/** Tips from professionals: personal opinion of the named person, never of their employer. */
function mentorTips(): string {
  return MENTORS.map((m) =>
    [
      `- ${m.name}, ${m.role}. Feld: ${m.field}. Freigabe liegt vor: ja. Freigegebener Wortlaut, jeder Satz einzeln zitierbar:`,
      ...[...(m.headline ? [m.headline] : []), ...m.tips].map((t) => `  "${t}"`),
    ].join('\n'),
  ).join('\n');
}

const STATIC_PROMPT = `${PROMPT_CORE}

# Technische Nachrichten des Frontends

- \`[[SYSTEM: START]]\` kommt, wenn der Schüler einen Tab zum ersten Mal öffnet. Antworte mit dem Einstieg dieses Modus (siehe <modus>) und knüpfe an das <schueler_profil> an, statt Bekanntes neu zu fragen. Erwähne die technische Nachricht nicht.
- Marker, die du selbst geschrieben hast, siehst du im Verlauf. Das Frontend hat sie ausgewertet und dem Schüler nicht gezeigt.

# Wissensblock

Stand: ${STAND}
Feld-Kennungen (für EMPFEHLUNGEN und PROFIL): ${FIELD_IDS.join(', ')}

<inhalte>
Geprüfte Inhalte aus dem Dashboard des Schülers (Ticker, große Neuigkeit, Artikel). Die Kennungen gelten für QUELLEN:
${DASHBOARD_WISSEN}
</inhalte>

<feldprofile>
${COST_LEGEND}

${FIELD_PROFILES}

${CROSS_NOTE}
</feldprofile>

Die geprüften Fakten zu den Feldern, die der Schüler gewählt hat, stehen weiter unten im Block <wissen>. Nur dort und in den Feldprofilen stehende Zahlen, Fristen und Programme darfst du nennen. Fehlt ein Feld im Block <wissen>, sprich allgemein und verweise auf die offizielle Seite.

<tipps>
${TIPPS_ALLGEMEIN}

Tipps von Menschen aus der Praxis (nur als persönliche Meinung der Person weitergeben):
${mentorTips()}
</tipps>`;

/** Only known field ids, at most six, so the dynamic block stays small. */
export function cleanFields(felder: unknown): string[] {
  if (!Array.isArray(felder)) return [];
  const known = new Set<string>(FIELD_IDS);
  return [...new Set(felder.map((f) => String(f).toLowerCase().trim()).filter((f) => known.has(f)))].slice(0, 6);
}

const TAB_NOTE =
  'Jeder Tab hat seinen eigenen Verlauf. Du siehst nur den Verlauf dieses Tabs. Was in den anderen Tabs passiert ist, steht im <schueler_profil>.';

/** The focus of each tab: what this chat is for and the material it works with. */
const TAB_FOCUS: Record<Mode, string> = {
  orientierung: `<tab_fokus modus="orientierung">
${TAB_NOTE}
Fokus: Interessen und Felder entdecken. Halte Interessen, Felder und Berufe, die der Schüler gewählt hat, mit [[PROFIL]] fest, damit die anderen Tabs sie kennen.
${WISSEN_BY_MODUS.orientierung ? `\n<wissen_tab>\n${WISSEN_BY_MODUS.orientierung}\n</wissen_tab>\n` : ''}</tab_fokus>`,
  cv_linkedin: `<tab_fokus modus="cv_linkedin">
${TAB_NOTE}
Fokus: Lebenslauf, Portfolio und LinkedIn. Arbeite mit den Vorlagen und der LinkedIn-Anleitung unten und mit den Feldern aus dem Profil. Halte den Stand mit [[PROFIL]] in "cv_status" fest (zum Beispiel "Entwurf Schule und Engagement fertig").

<vorlagen>
${VORLAGEN}
</vorlagen>

<cv_vorlagen>
Die drei Word-Vorlagen zum Herunterladen, mit ihren Abschnitten in dieser Reihenfolge. Nutze die Vorlage, die du nach dem Feld empfiehlst (Zuordnung im Abschnitt Modus 2). Für Kreativ, Medien und Design gibt es die PowerPoint-Mappe, dort nur Struktur und Checkliste.
${CV_VORLAGEN}
</cv_vorlagen>

<linkedin_anleitung>
${LINKEDIN_WISSEN}
</linkedin_anleitung>
${WISSEN_BY_MODUS.cv_linkedin ? `\n<wissen_tab>\n${WISSEN_BY_MODUS.cv_linkedin}\n</wissen_tab>\n` : ''}</tab_fokus>`,
  praktika: `<tab_fokus modus="praktika">
${TAB_NOTE}
Fokus: Praktika, Sommerkurse, Wettbewerbe und Bewerbungen dafür, passend zu Feldern und Stufe aus dem Profil. Nutze die Angebotsauswahl im Block <angebote>.
${WISSEN_BY_MODUS.praktika ? `\n<wissen_tab>\n${WISSEN_BY_MODUS.praktika}\n</wissen_tab>\n` : ''}</tab_fokus>`,
  studium: `<tab_fokus modus="studium">
${TAB_NOTE}
Fokus: Hochschulen und Studienwege. Nutze den Studium-Block und die Hochschulen in der Angebotsauswahl im Block <angebote>. Hält der Schüler eine Note fest, setze sie mit [[PROFIL]] in "note".

${WISSEN_STUDIUM}
</tab_fokus>`,
};

const TYP_PLURAL: Record<string, string> = {
  hochschule: 'Hochschulen',
  studiengang: 'Studiengänge',
  praktikum: 'Praktika',
  wettbewerb: 'Wettbewerbe',
  simulation: 'Simulationen',
  onlinekurs: 'Onlinekurse',
  sommerkurs: 'Sommerkurse',
  kurs: 'Kurse',
  freiwilligendienst: 'Freiwilligendienste',
};

/** today in Berlin as YYYY-MM-DD */
export const berlinToday = (): string => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());

/** the offers block: only the selection for this chat, with the rules for using it */
export function offersBlock(mode: Mode, profile: Profile | null, messages: SelectMessage[], today: string): string {
  const sel = selectOffers(mode, profile, messages, today);
  const counts = Object.entries(sel.perTyp)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([t, n]) => `${n} ${TYP_PLURAL[t] ?? t}`)
    .join(', ');
  return `<angebote>
Das ist nur eine Auswahl von ${sel.offers.length} Angeboten aus der vollständigen Liste mit ${sel.total} Angeboten (${counts}). Die Auswahl passt zu diesem Gespräch.
- Die Karten im Frontend nutzen immer die vollständige Liste.
- Sag nie, dass es ein Angebot oder eine Hochschule nicht gibt. Fehlt sie hier, steht sie vielleicht nur nicht in dieser Auswahl.
- Kennungen für ids=, KARTE, FRISTEN und QUELLEN nur aus dieser Auswahl, nie erfunden.
- Fehlt etwas Passendes, setze [[EMPFEHLUNGEN: ...]] mit felder, land und typen, aber ohne ids, und stelle eine kurze Rückfrage zur Richtung (zum Beispiel Fach, Land oder Art des Angebots).
- Nenne ein Angebot nur dann "geprüft", wenn seine Zeile ein Datum zeigt. Steht dort "noch nicht auf der Quellseite geprüft", sag das dazu.
- Eine Frist in der Vergangenheit ist abgelaufen.
Format: Kennung | Name | Typ | Land, Ort | bei Hochschulen Rechtsform und Felder | Frist | Kosten | Quelle | Link | Prüfung
${sel.offers.map((o) => o.zeile).join('\n')}
</angebote>`;
}

export function buildSystem(mode: Mode, profile: Profile | null, messages: SelectMessage[] = [], today: string = berlinToday()): Anthropic.TextBlockParam[] {
  const clean = cleanProfile(profile);
  const felder = cleanFields(clean?.felder);
  const wissen = [WISSEN_GENERAL, ...felder.map((f) => WISSEN_BY_FIELD[f]).filter(Boolean)].join('\n\n');
  const profil = clean ? JSON.stringify(clean) : 'leer';
  return [
    { type: 'text', text: STATIC_PROMPT, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: TAB_FOCUS[mode], cache_control: { type: 'ephemeral' } },
    { type: 'text', text: offersBlock(mode, clean, messages, today), cache_control: { type: 'ephemeral' } },
    {
      type: 'text',
      text: `<wissen>\nStand: ${STAND}\n${wissen}\n</wissen>\n\n<schueler_profil>\n${profil}\n</schueler_profil>\n\n<modus>${mode}</modus>\n<heute>${today}</heute>`,
    },
  ];
}
