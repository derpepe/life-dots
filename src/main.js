import { DAY_MS, computeLife, formatDate, localDate, parseIsoDate } from './compute.js';
import { DOT } from './layout.js';
import { nf, percentLived, sourceNote } from './texts.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const nameInput = $('name');
const birthInput = $('birth');
const downloadButton = $('download');
const yearsEl = $('years');
const tooltip = $('tooltip');

const STORAGE_KEY = 'life-dots:input';
const longDate = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

let current = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const r3 = (v) => Math.round(v * 1000) / 1000;

function circles(points, r) {
  const d = 2 * r;
  let out = '';
  for (const [x, y] of points) out += `M${r3(x - r)} ${r3(y)}a${r} ${r} 0 1 0 ${d} 0a${r} ${r} 0 1 0 ${-d} 0`;
  return out;
}

/** Ein Jahresblock: 31 Spalten (Tage) × 12 Zeilen (Monate), Einheit = ein Rasterschritt. */
function yearBlock(year, life) {
  const filled = [];
  const open = [];
  let today = null;
  for (let m = 0; m < 12; m += 1) {
    const daysInMonth = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    for (let d = 1; d <= daysInMonth; d += 1) {
      const t = Date.UTC(year, m, d);
      if (t < life.birthT || t > life.deathT) continue;
      const p = [d - 0.5, m + 0.5];
      (t <= life.todayT ? filled : open).push(p);
      if (t === life.todayT) today = p;
    }
  }
  const isCurrent = year === life.today.y;
  const label = `${year}: ${filled.length} ${filled.length === 1 ? 'Tag' : 'Tage'} gelebt, ${open.length} ${open.length === 1 ? 'Tag' : 'Tage'} noch vor dir`;
  const todayRing = today
    ? `<circle class="today" cx="${today[0]}" cy="${today[1]}" r="0.72" stroke-width="0.1"/>`
    : '';
  return (
    `<figure class="year${isCurrent ? ' year--current' : ''}">` +
    `<figcaption>${year}</figcaption>` +
    `<svg viewBox="0 0 31 12" data-year="${year}" role="img" aria-label="${esc(label)}">` +
    `<path class="filled" d="${circles(filled, DOT.filledR)}"/>` +
    `<path class="open" stroke-width="${DOT.openStroke}" d="${circles(open, DOT.openR)}"/>` +
    todayRing +
    '</svg></figure>'
  );
}

function showError(message) {
  $('error').textContent = message;
  $('error').hidden = !message;
}

function setResultVisible(visible) {
  for (const id of ['overline', 'dates', 'stats', 'years', 'foot']) $(id).hidden = !visible;
  $('empty').hidden = visible;
  downloadButton.disabled = !visible;
}

function saveInput(value) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Speicher nicht verfügbar (z. B. privater Modus): Eingaben gelten dann nur für diese Sitzung.
  }
}

function restoreInput() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!saved) return;
    nameInput.value = saved.name ?? '';
    birthInput.value = saved.birth ?? '';
    if (saved.sex) {
      const radio = form.querySelector(`input[name="sex"][value="${saved.sex === 'w' ? 'w' : 'm'}"]`);
      if (radio) radio.checked = true;
    }
  } catch {
    // Ungültiger oder nicht lesbarer Speicher: mit leerem Formular starten.
  }
}

function update() {
  const name = nameInput.value;
  const birthRaw = birthInput.value;
  const sex = form.elements.sex.value || null;
  saveInput({ name, birth: birthRaw, sex });
  current = null;

  const birth = parseIsoDate(birthRaw);
  if (!birth || !sex) {
    showError(birthRaw && !birth ? 'Bitte ein gültiges Geburtsdatum eingeben.' : '');
    setResultVisible(false);
    return;
  }
  if (birth.y < 1900) {
    showError('Bitte ein Geburtsdatum ab 1900 eingeben.');
    setResultVisible(false);
    return;
  }

  let life;
  try {
    life = computeLife({ birth, sex, today: localDate() });
  } catch (err) {
    showError(err.message);
    setResultVisible(false);
    return;
  }
  showError('');

  const trimmed = name.trim();
  $('overline').textContent = trimmed;
  $('overline').hidden = !trimmed;
  $('dates').innerHTML =
    `<span>* ${formatDate(life.birth)}</span>` +
    `<span>† ${formatDate(life.death)}<small>(statistisch)</small></span>`;
  $('stat-lived').textContent = nf.format(life.livedDays);
  $('stat-ahead').textContent = nf.format(life.aheadDays);
  $('stat-pct').textContent = percentLived(life);
  $('stand').textContent = `Stand: ${formatDate(life.today)}`;
  $('source').textContent = sourceNote(life);

  let html = '';
  for (let y = life.birth.y; y <= life.death.y; y += 1) html += yearBlock(y, life);
  yearsEl.innerHTML = html;

  setResultVisible(true);
  $('overline').hidden = !trimmed;
  current = { name, life };
  fitGrid();
}

// ---------- Raster an das Fenster anpassen (Desktop) ----------
const FIT_MIN_VIEWPORT = 900;
const MIN_PITCH_PX = 3;
const FALLBACK_PITCH_PX = 5;
const MAX_GAP_X_PX = 40;
const LABEL_BLOCK_PX = 14 + 4; // Jahreszahl (line-height) + Abstand zum Raster

/**
 * Wählt auf dem Desktop die Spaltenzahl, bei der alle Jahre ohne Scrollen ins Fenster
 * passen und die Punkte so groß wie möglich werden. Mobil gilt die Spaltenzahl aus dem CSS.
 */
function fitGrid() {
  yearsEl.style.removeProperty('--cols');
  yearsEl.style.removeProperty('--gap-x');
  if (!current || yearsEl.hidden || window.innerWidth < FIT_MIN_VIEWPORT) return;

  const count = yearsEl.children.length;
  const cs = getComputedStyle(yearsEl);
  const gapX = parseFloat(cs.columnGap);
  const gapY = parseFloat(cs.rowGap);
  const width = yearsEl.clientWidth;
  const top = yearsEl.getBoundingClientRect().top + window.scrollY + parseFloat(cs.paddingTop);
  const height = window.innerHeight - top - 20;

  let best = { cols: 6, pitch: 0 };
  for (let cols = 4; cols <= 24; cols += 1) {
    const rows = Math.ceil(count / cols);
    const pitchW = (width - (cols - 1) * gapX) / (31 * cols);
    const pitchH = (height - rows * LABEL_BLOCK_PX - (rows - 1) * gapY) / (12 * rows);
    const pitch = Math.min(pitchW, pitchH);
    if (pitch > best.pitch) best = { cols, pitch };
  }

  if (best.pitch < MIN_PITCH_PX) {
    // Sehr niedriges Fenster: lieber scrollen als winzige Punkte.
    const cols = Math.max(4, Math.floor((width + gapX) / (31 * FALLBACK_PITCH_PX + gapX)));
    yearsEl.style.setProperty('--cols', cols);
    return;
  }

  // Ist die Höhe der Engpass, wird die übrige Breite auf die Spaltenabstände verteilt.
  const spare = width - best.cols * 31 * best.pitch;
  const spreadGap = best.cols > 1 ? Math.min(MAX_GAP_X_PX, spare / (best.cols - 1)) : gapX;
  yearsEl.style.setProperty('--cols', best.cols);
  yearsEl.style.setProperty('--gap-x', `${Math.max(gapX, spreadGap)}px`);
}

let fitFrame;
const scheduleFit = () => {
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(fitGrid);
};
window.addEventListener('resize', scheduleFit);
document.fonts?.ready.then(scheduleFit);

// ---------- Tooltip je Tag ----------
function dayAt(svg, clientX, clientY) {
  const rect = svg.getBoundingClientRect();
  const col = Math.floor(((clientX - rect.left) / rect.width) * 31);
  const row = Math.floor(((clientY - rect.top) / rect.height) * 12);
  if (col < 0 || col > 30 || row < 0 || row > 11) return null;
  const year = Number(svg.dataset.year);
  const t = Date.UTC(year, row, col + 1);
  if (new Date(t).getUTCMonth() !== row) return null;
  if (t < current.life.birthT || t > current.life.deathT) return null;
  return t;
}

function describeDay(t) {
  const { life } = current;
  const dayNo = (t - life.birthT) / DAY_MS + 1;
  let state;
  if (t === life.todayT) state = 'heute';
  else if (t < life.todayT) state = 'gelebt';
  else {
    const inDays = (t - life.todayT) / DAY_MS;
    state = inDays === 1 ? 'morgen' : `in ${nf.format(inDays)} Tagen`;
  }
  if (t === life.birthT) state = 'Geburtstag';
  if (t === life.deathT) state = 'statistischer letzter Tag';
  return `<strong>${longDate.format(t)}</strong><span>Tag ${nf.format(dayNo)} · ${state}</span>`;
}

function showTooltip(event) {
  const svg = event.target.closest?.('svg[data-year]');
  const t = current && svg ? dayAt(svg, event.clientX, event.clientY) : null;
  if (t === null) {
    tooltip.hidden = true;
    return;
  }
  tooltip.innerHTML = describeDay(t);
  tooltip.hidden = false;
  const half = tooltip.offsetWidth / 2 + 8;
  tooltip.style.left = `${Math.min(Math.max(event.clientX, half), window.innerWidth - half)}px`;
  tooltip.style.top = `${event.clientY}px`;
}

yearsEl.addEventListener('pointermove', showTooltip);
yearsEl.addEventListener('pointerdown', showTooltip);
yearsEl.addEventListener('pointerleave', () => {
  tooltip.hidden = true;
});
window.addEventListener('scroll', () => {
  tooltip.hidden = true;
}, { passive: true });

// ---------- PDF ----------
function fileName(name) {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `Jeder-Punkt-ein-Tag${slug ? `-${slug}` : ''}.pdf`;
}

downloadButton.addEventListener('click', async () => {
  if (!current) return;
  const label = downloadButton.textContent;
  downloadButton.setAttribute('aria-busy', 'true');
  downloadButton.disabled = true;
  downloadButton.textContent = 'PDF wird erstellt …';
  try {
    const { createPosterPdf } = await import('./pdf.js');
    const doc = await createPosterPdf(current);
    doc.save(fileName(current.name));
  } catch (err) {
    showError(`Das PDF konnte nicht erstellt werden: ${err.message}`);
  } finally {
    downloadButton.removeAttribute('aria-busy');
    downloadButton.disabled = !current;
    downloadButton.textContent = label;
  }
});

// ---------- Eingaben ----------
let timer;
const scheduleUpdate = () => {
  clearTimeout(timer);
  timer = setTimeout(update, 120);
};
form.addEventListener('input', scheduleUpdate);
form.addEventListener('change', scheduleUpdate);
form.addEventListener('submit', (e) => e.preventDefault());

birthInput.max = (() => {
  const t = localDate();
  return `${t.y}-${String(t.m).padStart(2, '0')}-${String(t.d).padStart(2, '0')}`;
})();
restoreInput();
update();
