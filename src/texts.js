import { LIFE_TABLE_META } from './lifetable.js';

export const nf = new Intl.NumberFormat('de-DE');
export const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const percentLived = (life) => `${nf1.format((life.livedDays / life.totalDays) * 100)} %`;

/** Quellenhinweis, wie er auf Poster und Webseite steht. */
export function sourceNote(life) {
  const ageWord = life.tableAge === 1 ? 'Jahr' : 'Jahren';
  const sexWord = life.sex === 'm' ? 'Männer' : 'Frauen';
  const capNote = life.age > 100 ? ' (Tafelwert für 100 Jahre)' : '';
  return (
    `Erwartetes Lebensalter ${nf1.format(life.expectedAge)} Jahre: fernere Lebenserwartung für ${sexWord} ` +
    `im Alter von ${life.tableAge} ${ageWord}${capNote} (${nf2.format(life.remainingYears)} Jahre) laut ` +
    `${LIFE_TABLE_META.citation}. ${nf.format(life.totalDays)} Tage insgesamt. ` +
    'Statistischer Durchschnitt, keine persönliche Vorhersage.'
  );
}

// Zeichenbereiche der eingebetteten Schrift-Subsets (siehe README, Abschnitt Schriften).
const inSubset = (code) =>
  (code >= 0x20 && code <= 0x7e) ||
  (code >= 0xa0 && code <= 0x17f) ||
  (code >= 0x218 && code <= 0x21b) ||
  (code >= 0x2000 && code <= 0x206f) ||
  code === 0x20ac ||
  code === 0x2122 ||
  code === 0x2212;

/** Ersetzt Zeichen, die die eingebetteten Schriften nicht enthalten, durch ihre Grundbuchstaben. */
export function toPrintableText(value) {
  let out = '';
  for (const ch of value ?? '') {
    if (inSubset(ch.codePointAt(0))) {
      out += ch;
      continue;
    }
    const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
    if ([...base].every((c) => inSubset(c.codePointAt(0)))) out += base;
  }
  return out.replace(/\s+/g, ' ').trim();
}
