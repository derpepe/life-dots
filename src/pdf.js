import { createMeasurer, fetchFontData } from './fonts.js';
import { buildPoster } from './layout.js';
import { renderPdf } from './render-pdf.js';

let fontsPromise;
let measurer;

/** Erstellt das A3-Poster als jsPDF-Dokument. Schriften werden beim ersten Aufruf geladen. */
export async function createPosterPdf({ name, life }) {
  fontsPromise ??= fetchFontData();
  let fontData;
  try {
    fontData = await fontsPromise;
  } catch (err) {
    fontsPromise = undefined;
    throw err;
  }
  measurer ??= createMeasurer(fontData);
  const poster = buildPoster({ name, life, measure: measurer });
  const cleanName = name.trim();
  return renderPdf(poster, fontData, {
    title: `Jeder Punkt ein Tag${cleanName ? ` – ${cleanName}` : ''}`,
    subject: 'Lebenstage als Punkte',
  });
}
