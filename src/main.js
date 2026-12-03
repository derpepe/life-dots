import { computeLife, formatDate, localDate, parseIsoDate } from './compute.js';
import { buildPoster, toPrintableText } from './layout.js';
import { renderSvg } from './render-svg.js';

const form = document.getElementById('form');
const nameInput = document.getElementById('name');
const birthInput = document.getElementById('birth');
const errorBox = document.getElementById('error');
const facts = document.getElementById('facts');
const preview = document.getElementById('preview');
const downloadButton = document.getElementById('download');

const nf = new Intl.NumberFormat('de-DE');
const todayIso = (() => {
  const t = localDate();
  return `${t.y}-${String(t.m).padStart(2, '0')}-${String(t.d).padStart(2, '0')}`;
})();
birthInput.max = todayIso;

let current = null;

function readInput() {
  const sex = form.elements.sex.value || null;
  return { name: nameInput.value, birthRaw: birthInput.value, sex };
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = !message;
}

function update() {
  const { name, birthRaw, sex } = readInput();
  current = null;
  downloadButton.disabled = true;

  const birth = parseIsoDate(birthRaw);
  if (!birth || !sex) {
    showError(birthRaw && !birth ? 'Bitte ein gültiges Geburtsdatum eingeben.' : '');
    facts.hidden = true;
    return;
  }
  if (birth.y < 1900) {
    showError('Bitte ein Geburtsdatum ab 1900 eingeben.');
    facts.hidden = true;
    return;
  }

  let life;
  try {
    life = computeLife({ birth, sex, today: localDate() });
  } catch (err) {
    showError(err.message);
    facts.hidden = true;
    return;
  }

  showError('');
  const poster = buildPoster({ name, life });
  preview.innerHTML = renderSvg(poster);
  document.getElementById('fact-lived').textContent = `${nf.format(life.livedDays)} Tage`;
  document.getElementById('fact-ahead').textContent = `${nf.format(life.aheadDays)} Tage`;
  document.getElementById('fact-death').textContent = formatDate(life.death);
  facts.hidden = false;

  current = { name, life, poster };
  downloadButton.disabled = false;
}

function fileName(name) {
  const slug = toPrintableText(name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `Lebenstage${slug ? `-${slug}` : ''}.pdf`;
}

async function download(event) {
  event.preventDefault();
  if (!current) return;
  downloadButton.setAttribute('aria-busy', 'true');
  downloadButton.textContent = 'PDF wird erstellt …';
  try {
    const { renderPdf } = await import('./render-pdf.js');
    const doc = renderPdf(current.poster, {
      title: `Lebenstage${current.name.trim() ? ` – ${current.name.trim()}` : ''}`,
      subject: 'Jeder Punkt ein Tag',
    });
    doc.save(fileName(current.name));
  } catch (err) {
    showError(`Das PDF konnte nicht erstellt werden: ${err.message}`);
  } finally {
    downloadButton.removeAttribute('aria-busy');
    downloadButton.textContent = 'PDF herunterladen (A3)';
  }
}

let timer;
const scheduleUpdate = () => {
  clearTimeout(timer);
  timer = setTimeout(update, 120);
};

nameInput.addEventListener('input', scheduleUpdate);
birthInput.addEventListener('input', scheduleUpdate);
birthInput.addEventListener('change', update);
form.addEventListener('change', scheduleUpdate);
form.addEventListener('submit', download);

update();
