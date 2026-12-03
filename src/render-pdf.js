import { jsPDF } from 'jspdf';
import { registerFonts } from './fonts.js';

/** Poster als A3-Vektor-PDF mit eingebetteten Schriften. */
export function renderPdf(poster, fontData, { title, subject } = {}) {
  const { page, texts, lines, filled, open, dot, legendDots } = poster;
  const doc = new jsPDF({ unit: 'mm', format: [page.width, page.height], orientation: 'portrait', compress: true });
  registerFonts(doc, fontData);
  doc.setProperties({ title: title ?? 'Lebenstage', subject: subject ?? '', creator: 'life-dots' });

  for (const l of lines) {
    doc.setDrawColor(l.color);
    doc.setLineWidth(l.width);
    doc.line(l.x1, l.y1, l.x2, l.y2);
  }

  doc.setFillColor('#111111');
  for (const [x, y] of filled) doc.circle(x, y, dot.filledR, 'F');

  doc.setFillColor('#ffffff');
  doc.setDrawColor('#111111');
  doc.setLineWidth(dot.openStroke);
  for (const [x, y] of open) doc.circle(x, y, dot.openR, 'FD');

  for (const ld of legendDots) {
    if (ld.kind === 'filled') {
      doc.setFillColor('#111111');
      doc.circle(ld.x, ld.y, ld.r, 'F');
    } else {
      doc.setFillColor('#ffffff');
      doc.setDrawColor('#111111');
      doc.setLineWidth(0.25);
      doc.circle(ld.x, ld.y, ld.r, 'FD');
    }
  }

  for (const t of texts) {
    doc.setFont(t.font, 'normal');
    doc.setFontSize(t.size);
    doc.setTextColor(t.color);
    const options = { align: t.align };
    if (t.charSpace) options.charSpace = t.charSpace;
    doc.text(t.text, t.x, t.y, options);
  }

  return doc;
}
