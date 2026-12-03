import { formatDate } from './compute.js';
import { nf, percentLived, sourceNote, toPrintableText } from './texts.js';

// A3 hochkant in mm. Maße abgeleitet vom Poster-Entwurf (1123 × 1587 px bei 96 dpi).
export const PAGE = { width: 297, height: 420 };
const PX = 25.4 / 96;
const MARGIN_X = 13;
const RIGHT = PAGE.width - MARGIN_X;
const CONTENT_W = RIGHT - MARGIN_X;

const GRID_TOP = 59;
const GRID_BOTTOM = 382;
const COLS = 6;
const DAYS_PER_ROW = 31;
const MONTHS = 12;
const LABEL_H = 4.1;
const COL_GAP_IN_PITCH = 2.5;
const MIN_ROW_GAP = 2;
const MAX_ROW_GAP = 4.5;

export const COLORS = { ink: '#111111', label: '#444444', year: '#5f5f5f', current: '#000000', legend: '#333333' };

// Punktgrößen relativ zum Rasterabstand – identisch auf Webseite und PDF.
// Offene Punkte haben denselben Außendurchmesser wie gefüllte, nur mit dünnem Rand,
// damit gefüllt/offen auch verkleinert (A3 → A4) klar zu unterscheiden bleibt.
const DOT_R = 0.43;
const OPEN_STROKE = 0.085;
export const DOT = { filledR: DOT_R, openR: DOT_R - OPEN_STROKE / 2, openStroke: OPEN_STROKE };

function truncate(measure, text, font, size, charSpace, maxW) {
  if (measure.width(text, font, size, charSpace) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure.width(`${t}…`, font, size, charSpace) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/**
 * Baut das Poster als Liste von Zeichenelementen (Texte, Linien, Punkte) in mm.
 * `measure` stammt aus createMeasurer() und nutzt die eingebetteten Schriften.
 */
export function buildPoster({ name, life, measure }) {
  const texts = [];
  const lines = [];
  const legendDots = [];
  const text = (t) => texts.push({ align: 'left', color: COLORS.ink, charSpace: 0, ...t });

  // ---------- Kopf ----------
  const stats = [
    { value: nf.format(life.livedDays), label: 'Tage gelebt', font: 'SpaceGrotesk-Bold' },
    { value: nf.format(life.aheadDays), label: 'Tage noch vor mir', font: 'SpaceGrotesk-Medium' },
    { value: percentLived(life), label: 'des Weges', font: 'SpaceGrotesk-Medium' },
  ];
  let colRight = RIGHT;
  for (let i = stats.length - 1; i >= 0; i -= 1) {
    const s = stats[i];
    text({ x: colRight, y: 39.6, text: s.value, font: s.font, size: 21, align: 'right' });
    text({ x: colRight, y: 45.2, text: s.label, font: 'Inter-Regular', size: 9, color: COLORS.label, align: 'right' });
    colRight -= Math.max(measure.width(s.value, s.font, 21), measure.width(s.label, 'Inter-Regular', 9)) + 28 * PX;
  }
  const headLeftMax = colRight - MARGIN_X - 4;

  const printableName = toPrintableText(name).toUpperCase();
  if (printableName) {
    const overline = truncate(measure, printableName, 'Inter-Medium', 10.5, 0.52, headLeftMax);
    text({ x: MARGIN_X, y: 20.4, text: overline, font: 'Inter-Medium', size: 10.5, color: COLORS.label, charSpace: 0.52 });
  }
  text({ x: MARGIN_X, y: 35.7, text: 'Jeder Punkt ein Tag.', font: 'SpaceGrotesk-Bold', size: 39, charSpace: -0.27 });

  const born = `* ${formatDate(life.birth)}`;
  const died = `† ${formatDate(life.death)}`;
  text({ x: MARGIN_X, y: 45.2, text: born, font: 'Inter-Medium', size: 13.5 });
  const diedX = MARGIN_X + measure.width(born, 'Inter-Medium', 13.5) + 22 * PX;
  text({ x: diedX, y: 45.2, text: died, font: 'Inter-Medium', size: 13.5 });
  text({
    x: diedX + measure.width(died, 'Inter-Medium', 13.5) + 1.4,
    y: 45.2,
    text: '(statistisch)',
    font: 'Inter-Regular',
    size: 9.75,
    color: COLORS.label,
  });

  lines.push({ x1: MARGIN_X, y1: 51.5, x2: RIGHT, y2: 51.5, width: 1.5 * PX, color: COLORS.ink });

  // ---------- Raster: ein Block je Kalenderjahr, eine Zeile je Monat ----------
  const firstYear = life.birth.y;
  const yearCount = life.death.y - firstYear + 1;
  const rows = Math.ceil(yearCount / COLS);
  const gridH = GRID_BOTTOM - GRID_TOP;

  const pitchByWidth = CONTENT_W / (COLS * DAYS_PER_ROW + (COLS - 1) * COL_GAP_IN_PITCH);
  const pitchByHeight = (gridH - (rows - 1) * MIN_ROW_GAP - rows * LABEL_H) / (rows * MONTHS);
  const pitch = Math.min(pitchByWidth, pitchByHeight);
  const colGap = COL_GAP_IN_PITCH * pitch;
  const blockW = DAYS_PER_ROW * pitch;
  const blockH = LABEL_H + MONTHS * pitch;
  const rowGap = rows > 1 ? Math.min(MAX_ROW_GAP, (gridH - rows * blockH) / (rows - 1)) : 0;
  const usedW = COLS * blockW + (COLS - 1) * colGap;
  const gridLeft = MARGIN_X + (CONTENT_W - usedW) / 2;

  const filled = [];
  const open = [];
  for (let i = 0; i < yearCount; i += 1) {
    const year = firstYear + i;
    const bx = gridLeft + (i % COLS) * (blockW + colGap);
    const by = GRID_TOP + Math.floor(i / COLS) * (blockH + rowGap);
    const isCurrent = year === life.today.y;
    text({
      x: bx,
      y: by + 2.9,
      text: String(year),
      font: isCurrent ? 'Inter-SemiBold' : 'Inter-Regular',
      size: 8.25,
      color: isCurrent ? COLORS.current : COLORS.year,
    });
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
  const dot = { filledR: DOT.filledR * pitch, openR: DOT.openR * pitch, openStroke: DOT.openStroke * pitch };

  // ---------- Fuß: Legende, Stand, Quelle ----------
  const legendY = 391.5;
  let lx = MARGIN_X;
  const legendItem = (kind, label) => {
    legendDots.push({ kind, x: lx + 1.2, y: legendY - 1.1, r: kind === 'filled' ? 1.2 : 1.05 });
    text({ x: lx + 3.8, y: legendY, text: label, font: 'Inter-Regular', size: 9, color: COLORS.legend });
    lx += 3.8 + measure.width(label, 'Inter-Regular', 9) + 6;
  };
  legendItem('filled', 'gelebter Tag');
  legendItem('open', 'Tag, der noch kommt');
  text({ x: lx, y: legendY, text: 'Zeile = Monat · Block = Jahr', font: 'Inter-Regular', size: 9, color: COLORS.legend });
  text({
    x: RIGHT,
    y: legendY,
    text: `Stand: ${formatDate(life.today)}`,
    font: 'Inter-Regular',
    size: 9,
    color: COLORS.label,
    align: 'right',
  });

  measure.split(sourceNote(life), 'Inter-Regular', 9, CONTENT_W).slice(0, 3).forEach((line, idx) => {
    text({ x: MARGIN_X, y: 397 + idx * 4.3, text: line, font: 'Inter-Regular', size: 9, color: COLORS.label });
  });

  return { page: PAGE, texts, lines, filled, open, dot, legendDots };
}
