import { LIFE_TABLE } from './lifetable.js';

export const DAY_MS = 86_400_000;
const DAYS_PER_YEAR = 365.2425;

/** "YYYY-MM-DD" → { y, m, d } (m 1–12) oder null, wenn kein gültiges Kalenderdatum. */
export function parseIsoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const [y, m, d] = match.slice(1).map(Number);
  const t = Date.UTC(y, m - 1, d);
  const check = new Date(t);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return { y, m, d };
}

/** Lokales Kalenderdatum eines Date-Objekts als { y, m, d }. */
export function localDate(date = new Date()) {
  return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
}

export const toUtc = ({ y, m, d }) => Date.UTC(y, m - 1, d);

export function fromUtc(t) {
  const x = new Date(t);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() };
}

export function formatDate({ y, m, d }) {
  return `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`;
}

/** Vollendetes Alter am Stichtag. */
export function completedAge(birth, today) {
  let age = today.y - birth.y;
  if (today.m < birth.m || (today.m === birth.m && today.d < birth.d)) age -= 1;
  return age;
}

/**
 * Berechnet das statistische Lebensende nach der Periodensterbetafel.
 *
 * Methode: Vom letzten Geburtstag (vollendetes Alter x) aus wird die fernere
 * Lebenserwartung e(x) addiert. Der Wert bleibt so bis zum nächsten Geburtstag stabil.
 * Ab 100 Jahren gilt e(100).
 *
 * Gezählt werden alle Kalendertage vom Geburtstag bis einschließlich des
 * rechnerischen Sterbetags; der Stichtag (heute) zählt als gelebt.
 */
export function computeLife({ birth, sex, today }) {
  if (sex !== 'm' && sex !== 'w') throw new Error('Unbekanntes Geschlecht für die Sterbetafel.');
  const birthT = toUtc(birth);
  const todayT = toUtc(today);
  if (birthT > todayT) throw new Error('Das Geburtsdatum liegt in der Zukunft.');

  const age = completedAge(birth, today);
  const tableAge = Math.min(age, 100);
  const remainingYears = LIFE_TABLE[sex][tableAge];
  const lastBirthdayT = Date.UTC(birth.y + age, birth.m - 1, birth.d);
  const deathT = lastBirthdayT + Math.round(remainingYears * DAYS_PER_YEAR) * DAY_MS;

  const totalDays = (deathT - birthT) / DAY_MS + 1;
  const livedDays = (todayT - birthT) / DAY_MS + 1;

  return {
    birth,
    today,
    sex,
    age,
    tableAge,
    remainingYears,
    expectedAge: age + remainingYears,
    death: fromUtc(deathT),
    birthT,
    todayT,
    deathT,
    totalDays,
    livedDays,
    aheadDays: totalDays - livedDays,
  };
}
