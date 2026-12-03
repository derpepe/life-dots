const FONT = "Helvetica, 'Helvetica Neue', Arial, sans-serif";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => Math.round(v * 1000) / 1000;

function circlePath(points, r) {
  const d = 2 * r;
  let out = '';
  for (const [x, y] of points) {
    out += `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(d)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-d)} 0`;
  }
  return out;
}

/** Poster als SVG-Markup (Einheiten: mm). */
export function renderSvg(poster) {
  const { page, texts, lines, filled, open, dot, legendDots, ptToMm } = poster;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${page.width} ${page.height}" role="img" aria-label="Poster: jeder Punkt ein Lebenstag">`,
    `<rect width="${page.width}" height="${page.height}" fill="#ffffff"/>`,
  ];

  for (const l of lines) {
    parts.push(`<line x1="${n(l.x1)}" y1="${n(l.y1)}" x2="${n(l.x2)}" y2="${n(l.y2)}" stroke="${l.color}" stroke-width="${l.width}"/>`);
  }

  parts.push(`<path d="${circlePath(filled, dot.filledR)}" fill="#111111"/>`);
  parts.push(
    `<path d="${circlePath(open, dot.openR)}" fill="#ffffff" stroke="#111111" stroke-width="${n(dot.openStroke)}"/>`,
  );

  for (const ld of legendDots) {
    parts.push(
      ld.kind === 'filled'
        ? `<circle cx="${n(ld.x)}" cy="${n(ld.y)}" r="${ld.r}" fill="#111111"/>`
        : `<circle cx="${n(ld.x)}" cy="${n(ld.y)}" r="${ld.r}" fill="#ffffff" stroke="#111111" stroke-width="0.2"/>`,
    );
  }

  for (const t of texts) {
    const anchor = t.align === 'right' ? 'end' : 'start';
    const spacing = t.charSpace ? ` letter-spacing="${t.charSpace}"` : '';
    parts.push(
      `<text x="${n(t.x)}" y="${n(t.y)}" font-family="${FONT}" font-size="${n(t.size * ptToMm)}" font-weight="${t.bold ? 700 : 400}" fill="${t.color}" text-anchor="${anchor}"${spacing}>${esc(t.text)}</text>`,
    );
  }

  parts.push('</svg>');
  return parts.join('');
}
