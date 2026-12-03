import { jsPDF } from 'jspdf';

// Schriften des Posters (SIL Open Font License, Latin-Subset in public/fonts/).
export const FONT_NAMES = ['Inter-Regular', 'Inter-Medium', 'Inter-SemiBold', 'SpaceGrotesk-Medium', 'SpaceGrotesk-Bold'];

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** Lädt die TTF-Dateien im Browser als Base64 (für jsPDF). */
export async function fetchFontData(baseUrl = '/fonts/') {
  const entries = await Promise.all(
    FONT_NAMES.map(async (name) => {
      const res = await fetch(`${baseUrl}${name}.ttf`);
      if (!res.ok) throw new Error(`Schrift ${name} konnte nicht geladen werden (${res.status}).`);
      return [name, arrayBufferToBase64(await res.arrayBuffer())];
    }),
  );
  return Object.fromEntries(entries);
}

export function registerFonts(doc, fontData) {
  for (const name of FONT_NAMES) {
    doc.addFileToVFS(`${name}.ttf`, fontData[name]);
    doc.addFont(`${name}.ttf`, name, 'normal');
  }
}

/** Misst Text mit denselben Schriftmetriken, die später ins PDF eingebettet werden. */
export function createMeasurer(fontData) {
  const doc = new jsPDF({ unit: 'mm', format: 'a3' });
  registerFonts(doc, fontData);
  const use = (font, sizePt) => {
    doc.setFont(font, 'normal');
    doc.setFontSize(sizePt);
  };
  return {
    width(text, font, sizePt, charSpace = 0) {
      use(font, sizePt);
      return doc.getTextWidth(text) + charSpace * Math.max([...text].length - 1, 0);
    },
    split(text, font, sizePt, maxWidth) {
      use(font, sizePt);
      return doc.splitTextToSize(text, maxWidth);
    },
  };
}
