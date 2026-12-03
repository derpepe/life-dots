# life-dots – Lebenstage

Web-App, die ein A3-Poster erzeugt: ein Punkt für jeden Tag eines Lebens.
Schwarz gefüllt sind die gelebten Tage, weiß mit schwarzem Rand die Tage, die
statistisch noch kommen. Das Poster lässt sich als Vektor-PDF (A3 hoch) herunterladen.

Eingaben: **Name**, **Geburtsdatum** und die **Sterbetafel** (Männer/Frauen). Die amtliche
Sterbetafel wird nach Geschlecht getrennt geführt, deshalb ist diese Auswahl nötig. Alles
andere berechnet die App im Browser. Es werden keine Daten übertragen.

## Berechnung

- Grundlage: Allgemeine Sterbetafel 2022/2024 für Deutschland, Statistisches Bundesamt
  (fernere Lebenserwartung e(x) je vollendetem Alter 0–100, `src/lifetable.js`;
  Rohwerte mit lx und Tx zur Kontrolle in `data/raw.txt`).
- Statistischer Sterbetag = letzter Geburtstag + e(x) × 365,2425 Tage (gerundet).
  Der Wert bleibt bis zum nächsten Geburtstag stabil. Ab 100 Jahren gilt e(100).
- Gezählt werden alle Tage vom Geburtstag bis einschließlich Sterbetag; der heutige Tag gilt als gelebt.
- Layout: ein Block je Kalenderjahr, eine Zeile je Monat, 6 Blöcke pro Reihe. Die Punktgröße
  passt sich an, damit das ganze Leben auf die Seite passt.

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
