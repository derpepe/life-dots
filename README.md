# life-dots – Jeder Punkt ein Tag

Live: https://life-dots.netlify.app/

Web-App, die jeden Tag eines Lebens als Punkt zeigt: schwarz gefüllt die gelebten Tage,
weiß mit schwarzem Rand die Tage, die statistisch noch kommen. Die Webseite zeigt alle
Jahre als Raster (ein Block je Jahr, eine Zeile je Monat). Auf dem Desktop wählt sie die
Spaltenzahl so, dass das ganze Leben ohne Scrollen ins Fenster passt; mobil scrollt sie in
2–4 Spalten. Beim Überfahren oder Antippen
eines Punkts erscheinen Datum und Tagesnummer. Dasselbe Bild gibt es als A3-Vektor-PDF zum Herunterladen.

Eingaben: **Name**, **Geburtsdatum** und die **Sterbetafel** (Männer/Frauen). Die amtliche
Sterbetafel wird nach Geschlecht getrennt geführt, deshalb ist diese Auswahl nötig. Alles
andere berechnet die App im Browser. Es werden keine Daten übertragen; die Eingaben werden
nur im `localStorage` des Browsers gemerkt.

## Berechnung

- Grundlage: Allgemeine Sterbetafel 2022/2024 für Deutschland, Statistisches Bundesamt
  (fernere Lebenserwartung e(x) je vollendetem Alter 0–100, `src/lifetable.js`;
  Rohwerte mit lx und Tx zur Kontrolle in `data/raw.txt`).
- Statistischer Sterbetag = letzter Geburtstag + e(x) × 365,2425 Tage (gerundet).
  Der Wert bleibt bis zum nächsten Geburtstag stabil. Ab 100 Jahren gilt e(100).
- Gezählt werden alle Tage vom Geburtstag bis einschließlich Sterbetag; der heutige Tag gilt als gelebt.
- Layout: ein Block je Kalenderjahr, eine Zeile je Monat, 6 Blöcke pro Reihe. Die Punktgröße
  passt sich an, damit das ganze Leben auf die Seite passt.

## Schriften

Space Grotesk (Überschriften, Zahlen) und Inter (Text), beide unter SIL Open Font License
(`public/fonts/OFL-*.txt`). Die Dateien in `public/fonts/` sind Latin-Subsets
(U+0020–007E, U+00A0–017F, U+0218–021B, U+2000–206F, €, ™, −) der Google-Fonts-Schnitte aus
`@expo-google-fonts/*`: WOFF2 für die Webseite, TTF zum Einbetten ins PDF. Die Schriften werden
selbst gehostet, es gibt keine Anfragen an Dritte. Zeichen außerhalb des Subsets werden im PDF
auf ihre Grundbuchstaben abgebildet (`toPrintableText`).

## Aufbau

- `src/compute.js` – Lebensdaten aus Geburtsdatum und Sterbetafel
- `src/main.js` – Webseite: Eingaben, Jahresraster, Tooltip, PDF-Button
- `src/layout.js` – A3-Layout in mm (misst Text mit den eingebetteten Schriften)
- `src/render-pdf.js`, `src/pdf.js` – PDF-Erzeugung mit jsPDF (wird erst beim Klick geladen)

## Entwicklung

```bash
npm install
npm run dev      # lokaler Server
npm test         # Tests (node:test)
npm run build    # Produktions-Build nach dist/
```

## Deployment auf Netlify

`netlify.toml` ist vorbereitet (Build `npm run build`, Ordner `dist`, Node 22).

- **Über Git:** Repository zu GitHub pushen, in Netlify „Add new site → Import an existing project“ wählen.
  Die Build-Einstellungen werden aus `netlify.toml` übernommen.
- **Per CLI:** `npx netlify-cli deploy --build --prod`

## Sterbetafel aktualisieren

Wenn Destatis eine neue Tafel veröffentlicht, die e(x)-Werte in `src/lifetable.js` ersetzen
und `LIFE_TABLE_META` anpassen. Danach `npm test` ausführen.
