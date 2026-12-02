/**
 * Real insider cards, shown first in the "Insider-Tipps" card stack (placeholders follow).
 * Add a card by adding an entry; it replaces one placeholder.
 * Full tips unlock after signup, so cards only show short bullets.
 */
export interface Mentor {
  /** chip at the top left */
  field: string;
  name: string;
  role: string;
  /** optional square photo (path under public/, consent given); without it the initials show */
  photo?: string;
  /** optional heading above the bullets */
  headline?: string;
  /** optional profile link on the name (opens in a new tab) */
  nameUrl?: string;
  /** optional link on the company name inside the role (opens in a new tab) */
  company?: { name: string; url: string };
  tips: string[];
}

export const MENTORS: Mentor[] = [
  {
    field: 'Finance',
    name: 'Simone Simoncelli',
    role: 'Associate bei BlackRock',
    photo: '/images/mentor-simoncelli.jpg',
    tips: [
      'In Networking investieren',
      'Diszipliniert und konstant lernen',
      'Der Uni-Name definiert nicht deine Ziele',
      'Dranbleiben und flexibel sein',
      'Nie aufhören zu lernen',
    ],
  },
  {
    field: 'Private Equity',
    name: 'Martin Blaumoser',
    role: 'Managing Director bei Callista Private Equity',
    nameUrl: 'https://www.linkedin.com/in/martin-blaumoser-956063149/',
    photo: '/images/mentor-blaumoser.jpg',
    company: { name: 'Callista Private Equity', url: 'https://www.callista-pe.de' },
    headline: 'Bereich Operations',
    tips: [
      'Mindestens 2 bis 3 Jahre Beratungs- oder Berufserfahrung mitbringen',
      'Kommunikationsstärke entwickeln',
      'Umsetzungsstärke zeigen',
      'Affinität zu Zahlen haben',
      'Unternehmerisch denken und handeln',
      'Sprachen lernen',
    ],
  },
  {
    field: 'Private Equity',
    name: 'Martin Blaumoser',
    role: 'Managing Director bei Callista Private Equity',
    nameUrl: 'https://www.linkedin.com/in/martin-blaumoser-956063149/',
    photo: '/images/mentor-blaumoser.jpg',
    company: { name: 'Callista Private Equity', url: 'https://www.callista-pe.de' },
    headline: 'Investmentteam',
    tips: [
      'Analytische Fähigkeiten aufbauen',
      'Geschäftsmodelle gut beurteilen können',
      'Affinität zu Zahlen haben',
      'Praktika während des Studiums machen',
      'Einstiegschancen prüfen, z. B. Projektstudien oder Werkstudentenstellen',
    ],
  },
  {
    field: 'Deep Tech',
    name: 'Axel Thierauf',
    role: 'Venture Capital Deep Tech Investor, QAI Ventures',
    tips: [
      'Gute Grundlagen schaffen (Mathe, Informatik, Physik)',
      'Selbst etwas ausprobieren',
      'Neugierig bleiben und Fragen stellen',
      'Deep Tech braucht verschiedene Talente',
    ],
  },
  {
    field: 'Mode',
    name: 'Xiao Lan',
    role: 'Hat Modedesign studiert, arbeitet jetzt im Luxuseinzelhandel',
    tips: [
      'Hab keine Angst, die Richtung zu ändern.',
      'Ein unerwarteter Job kann dir Selbstvertrauen und den Umgang mit Menschen beibringen.',
      'Du musst noch nicht alles wissen.',
    ],
  },
  {
    field: 'Bewerbung',
    name: 'Harshita Anindya Werneke',
    role: 'Student Recruitment Manager an der EBS Universität',
    headline: 'Wir wollen den Menschen hinter der Bewerbung kennenlernen.',
    tips: [
      'Zeig mehr als Noten: Ehrenamt, Sport und Interessen zählen.',
      'Halte deinen Lebenslauf klar und aktuell.',
      'Bewirb dich früh, das nimmt Druck.',
      'Sprich vorher mit der Uni, du brauchst nicht alle Antworten.',
      'Sei ehrlich, wenn eine Uni nicht passt.',
    ],
  },
];
