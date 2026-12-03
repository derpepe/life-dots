import { jsPDF } from 'jspdf';
import { formatDate } from './compute.js';
import { LIFE_TABLE_META } from './lifetable.js';

// A3 hochkant, alle Maße in Millimetern, Schriftgrößen in Punkt.
export const PAGE = { width: 297, height: 420 };
const MARGIN_X = 17;
const CONTENT_W = PAGE.width - 2 * MARGIN_X;
const GRID_TOP = 54;
const GRID_BOTTOM = 381;
const COLS = 6;
const DAYS_PER_ROW = 31;
const MONTHS = 12;
const LABEL_H = 3.8;
const MIN_ROW_GAP = 2.2;
const MAX_ROW_GAP = 6;

export const INK = '#111111';
export const MUTED = '#4a4a4a';
export const SUBTLE = '#666666';

const PT_TO_MM = 25.4 / 72;
const nf = new Intl.NumberFormat('de-DE');
const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

let measureDoc;
/** Textbreite in mm mit den Metriken der PDF-Standardschrift Helvetica. */
export function measure(text, sizePt, bold = false, charSpace = 0) {
  measureDoc ??= new jsPDF({ unit: 'mm', format: 'a3' });
  measureDoc.setFont('helvetica', bold ? 'bold' : 'normal');
  measureDoc.setFontSize(sizePt);
  return measureDoc.getTextWidth(text) + charSpace * Math.max(text.length - 1, 0);
}

// Zeichen, die die PDF-Standardschriften (WinAnsi) zusätzlich zu Latin-1 darstellen können.
const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

/** Ersetzt Zeichen, die Helvetica im PDF nicht kennt, durch ihre Grundbuchstaben (z. B. ł → l, ğ → g). */
export function toPrintableText(value) {
  const special = { 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D', 'ı': 'i' };
  let out = '';
  for (const ch of value) {
    const code = ch.codePointAt(0);
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.has(ch)) {
      out += ch;
      continue;
    }
    if (special[ch]) {
      out += special[ch];
      continue;
    }
    const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
    if ([...base].every((c) => c.codePointAt(0) <= 0xff)) out += base;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function truncateToWidth(text, sizePt, bold, charSpace, maxW) {
  if (measure(text, sizePt, bold, charSpace) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}…`, sizePt, bold, charSpace) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/**
 * Baut das Poster als Liste einfacher Zeichenelemente, die SVG- und PDF-Renderer
 * identisch umsetzen.
 */
export function buildPoster({ name, life }) {
  const texts = [];
  const lines = [];
  const legendDots = [];
  const text = (props) => texts.push({ align: 'left', bold: false, color: INK, charSpace: 0, ...props });

  // ---------- Kopf ----------
  const right = PAGE.width - MARGIN_X;
  const stats = [
    { value: nf.format(life.livedDays), label: 'Tage gelebt', bold: true },
    { value: nf.format(life.aheadDays), label: 'Tage noch vor mir', bold: false },
    { value: `${nf1.format((life.livedDays / life.totalDays) * 100)} %`, label: 'des Weges', bold: false },
  ];
  let colRight = right;
  for (let i = stats.length - 1; i >= 0; i -= 1) {
    const s = stats[i];
    text({ x: colRight, y: 34, text: s.value, size: 22, bold: s.bold, align: 'right' });
    text({ x: colRight, y: 39.5, text: s.label, size: 8.5, color: MUTED, align: 'right' });
    const w = Math.max(measure(s.value, 22, s.bold), measure(s.label, 8.5));
    colRight -= w + 9;
  }
  const headerLeftMax = colRight - MARGIN_X - 6;

  const printableName = toPrintableText(name ?? '');
  if (printableName) {
    const overline = truncateToWidth(printableName.toUpperCase(), 10, true, 0.45, headerLeftMax);
    text({ x: MARGIN_X, y: 20.5, text: overline, size: 10, bold: true, color: MUTED, charSpace: 0.45 });
  }
  text({ x: MARGIN_X, y: 33.5, text: 'Jeder Punkt ein Tag.', size: 36, bold: true });

  const born = `* ${formatDate(life.birth)}`;
  const died = `† ${formatDate(life.death)}`;
  text({ x: MARGIN_X, y: 41.8, text: born, size: 13 });
  const diedX = MARGIN_X + measure(born, 13) + 7;
  text({ x: diedX, y: 41.8, text: died, size: 13 });
  text({ x: diedX + measure(died, 13) + 1.6, y: 41.8, text: '(statistisch)', size: 9.5, color: MUTED });

  lines.push({ x1: MARGIN_X, y1: 47, x2: right, y2: 47, width: 0.45, color: INK });

  // ---------- Raster: ein Block je Kalenderjahr, eine Zeile je Monat ----------
  const firstYear = life.birth.y;
  const lastYear = life.death.y;
  const yearCount = lastYear - firstYear + 1;
  const rows = Math.ceil(yearCount / COLS);
  const gridH = GRID_BOTTOM - GRID_TOP;

  const pitchByWidth = CONTENT_W / (COLS * DAYS_PER_ROW + (COLS - 1) * 4);
  const pitchByHeight = (gridH - (rows - 1) * MIN_ROW_GAP - rows * LABEL_H) / (rows * MONTHS);
  const pitch = Math.min(pitchByWidth, pitchByHeight);
  const colGap = 4 * pitch;
  const blockW = DAYS_PER_ROW * pitch;
  const blockH = LABEL_H + MONTHS * pitch;
  const rowGap = rows > 1 ? Math.min(MAX_ROW_GAP, (gridH - rows * blockH) / (rows - 1)) : 0;
  const usedW = COLS * blockW + (COLS - 1) * colGap;
  const usedH = rows * blockH + (rows - 1) * rowGap;
  const gridLeft = MARGIN_X + (CONTENT_W - usedW) / 2;
  const gridTop = GRID_TOP + (gridH - usedH) / 2;

  const filled = [];
  const open = [];
  const currentYear = life.today.y;

  for (let i = 0; i < yearCount; i += 1) {
    const year = firstYear + i;
    const bx = gridLeft + (i % COLS) * (blockW + colGap);
    const by = gridTop + Math.floor(i / COLS) * (blockH + rowGap);
    const isCurrent = year === currentYear;
    text({ x: bx, y: by + 2.7, text: String(year), size: 8, bold: isCurrent, color: isCurrent ? INK : SUBTLE });

    const dotsTop = by + LABEL_H;
    for (let m = 0; m < MONTHS; m += 1) {
      const daysInMonth = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
      for (let d = 1; d <= daysInMonth; d += 1) {
        const t = Date.UTC(year, m, d);
        if (t < life.birthT || t > life.deathT) continue;
        const point = [bx + (d - 0.5) * pitch, dotsTop + (m + 0.5) * pitch];
        (t <= life.todayT ? filled : open).push(point);
      }
    }
  }

  const dot = {
    filledR: 0.37 * pitch,
    openR: 0.32 * pitch,
    openStroke: Math.max(0.12, 0.11 * pitch),
  };

  // ---------- Fuß: Legende und Quelle ----------
  const legendY = 391;
  let lx = MARGIN_X;
  const legendItem = (kind, label) => {
    legendDots.push({ kind, x: lx + 1.1, y: legendY - 1.05, r: kind === 'filled' ? 1.1 : 0.98 });
    text({ x: lx + 3.4, y: legendY, text: label, size: 8.5, color: MUTED });
    lx += 3.4 + measure(label, 8.5) + 6;
  };
  legendItem('filled', 'gelebter Tag');
  legendItem('open', 'Tag, der noch kommt');
  text({ x: lx, y: legendY, text: 'Zeile = Monat · Block = Jahr', size: 8.5, color: MUTED });

  const ageWord = life.tableAge === 1 ? 'Jahr' : 'Jahren';
  const sexWord = life.sex === 'm' ? 'Männer' : 'Frauen';
  const capNote = life.age > 100 ? ' (Tafelwert für 100 Jahre)' : '';
  const source =
    `Erwartetes Lebensalter ${nf1.format(life.expectedAge)} Jahre: fernere Lebenserwartung für ${sexWord} im Alter von ` +
    `${life.tableAge} ${ageWord}${capNote}: ${nf2.format(life.remainingYears)} Jahre laut ${LIFE_TABLE_META.citation}. ` +
    `${nf.format(life.totalDays)} Tage insgesamt. ` +
    'Ein statistischer Durchschnitt, keine persönliche Vorhersage.';
  const stand = `Stand: ${formatDate(life.today)}`;
  const sourceMaxW = CONTENT_W - measure(stand, 8) - 12;
  measureDoc.setFont('helvetica', 'normal');
  measureDoc.setFontSize(8);
  const sourceLines = measureDoc.splitTextToSize(source, sourceMaxW);
  sourceLines.slice(0, 3).forEach((line, idx) => {
    text({ x: MARGIN_X, y: 397 + idx * 3.9, text: line, size: 8, color: MUTED });
  });
  text({ x: right, y: 397 + Math.min(sourceLines.length - 1, 2) * 3.9, text: stand, size: 8, color: MUTED, align: 'right' });

  return { page: PAGE, texts, lines, filled, open, dot, legendDots, ptToMm: PT_TO_MM };
}

