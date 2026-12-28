# Entscheidungen

Kurzprotokoll der Entscheidungen innerhalb der Spezifikation (`docs/MASTER_PROMPT.md`).
Format: Datum · Entscheidung · Grund.

## Phase 0 – Fundament (25.11.2026)

1. **TypeScript 6.0 statt 7.0.** typescript-eslint (8.74) unterstützt nur `typescript < 6.1`.
   TS 7 (nativer Compiler) folgt, sobald typescript-eslint es offiziell unterstützt.
2. **shadcn/ui-Komponenten von Hand übernommen** (`src/components/ui`), nicht per CLI. Die
   Registry war aus der Build-Umgebung nicht erreichbar. Code und Stil entsprechen shadcn/ui
   (Radix über das Paket `radix-ui`, `cva`, `cn`). `components.json` liegt bei, damit die CLI
   später genutzt werden kann. cva-Varianten liegen in eigenen `*-variants.ts`-Dateien (React
   Fast Refresh verlangt reine Komponenten-Exporte).
3. **Theme-Speicher:** `localStorage` (`sgt-theme`) plus `public/theme-init.js`, das das Theme vor
   dem ersten Paint setzt (kein Aufblitzen; als Datei der eigenen Origin CSP-konform, kein
   Inline-Skript). Dark ist Standard und steht schon im ausgelieferten HTML. Ab Phase 1 spiegelt
   `Settings.theme` (Dexie) die Wahl; `localStorage` bleibt der Boot-Cache.
4. **Manifest-Shortcuts als Query** (`?ablesen=strom|gas`) statt Hash-URL: Fragmente in
   Shortcut-URLs kommen nicht auf allen Plattformen an. `applyLaunchAction` macht daraus vor dem
   Start des Hash-Routers `#/erfassen/strom|gas` und entfernt den Query-String.
5. **CSP nur im Build** (Vite-Plugin, `<meta>` direkt nach `charset`). `script-src 'self'`
   strikt; `style-src` erlaubt `'unsafe-inline'`, weil sonner/Radix zur Laufzeit `<style>`
   setzen. `connect-src` nur `'self'` und die drei Open-Meteo-Hosts.
6. **`motion` nicht im Phase-0-Bundle.** Der Seitenwechsel ist eine CSS-Animation
   (tw-animate-css); `motion` kostete rund 45 KB gzip. Ab Phase 1 nur gezielt (Bottom-Sheet,
   Gesten) über `LazyMotion`. `prefers-reduced-motion` schaltet Animationen global ab.
7. **Precache:** nur lateinische Schrift-Subsets (Deutsch braucht keine anderen). `webmanifest`
   steht nicht in `globPatterns`, weil das Plugin es selbst hinzufügt. Doppelte URLs mit
   abweichender Revision ließen Workbox das Precaching **still** abbrechen (SW aktiv, Cache
   leer, offline weiß). Ein E2E-Test prüft auf Duplikate.
8. **Playwright:** Projekt „iPhone 15“-Viewport mit Touch, gerendert in **Chromium** (Service
   Worker und Offline-Emulation zuverlässig). WebKit steht unter „Später“. Lokal kann ein
   vorinstalliertes Chromium per `PW_CHROMIUM_EXECUTABLE` genutzt werden.
9. **Barrierefreiheit per axe-core** (E2E, WCAG 2.1 AA, dunkel und hell) statt
   `eslint-plugin-jsx-a11y`, das ESLint 10 noch nicht unterstützt.
10. **npm audit:** 4 × „moderate“ in `workbox-build` → `glob`/`minimatch`. Nur Build-Zeit,
    nichts davon landet in der App. Bei neuer Workbox-Version erneut prüfen.
11. **Node:** `.nvmrc` = `lts/*` (CI nimmt die aktuelle LTS); `engines` ≥ 22.22 (Mindestversion
    von React Router 8).
12. **Bottom-Navigation:** Der zentrale (＋)-Button heißt barrierefrei „Zählerstand erfassen“ und
    hat einen festen Amber→Cyan-Verlauf (Strom → Gas), der in beiden Themes kontrastreich bleibt.
13. **Kein Lizenzfeld gesetzt.** Die Lizenzwahl für das öffentliche Repo trifft der
    Repo-Inhaber.
14. **Deploy-Workflow:** ein Workflow `ci.yml`. Job `verify` (Lint, Typecheck, Test, Build, E2E)
    läuft bei jedem Push/PR; Job `deploy` nur auf `main` (GitHub Pages über
    `actions/deploy-pages`).
15. **Bibliotheken für Daten, Formulare und Diagramme** (Dexie, dexie-react-hooks, zod,
    react-hook-form, date-fns, Recharts, fake-indexeddb) kommen mit ihrer ersten Nutzung in
    Phase 1/2 dazu, nicht schon in Phase 0 („nichts aus späteren Phasen vorziehen“, keine
    ungenutzten Abhängigkeiten).
16. **Messwerte Phase 0** (Lighthouse 12, mobil, lokaler Preview-Build): Performance 94,
    Accessibility 100, Best Practices 100, SEO 100. JS-Bundle ca. 137 KB gzip, Precache 15 Dateien.

## Phase 1 – Zähler und Verbrauch (25.11.2026)

17. **CSV-Import der Ablesungen aus Phase 4 vorgezogen** (Excel-DE, `;` oder Tab, Dezimalkomma). So
    kommen echte Altdaten privat auf das Gerät, nie ins öffentliche Repo. Fehlende Zähler legt der
    Import an; abweichende Stände am selben Tag werden nie überschrieben, sondern gemeldet.
18. **Gasfaktoren je Intervall:** Es gelten die Faktoren am Intervallbeginn (keine Aufteilung
    innerhalb eines Intervalls). Das Formular in Phase 1 ersetzt die Faktoren (gelten dann für alle
    Ablesungen); eine zeitabhängige Historie in der UI folgt in Phase 2.
19. **Überlauf:** Ein Rückgang gilt nur dann als Überlauf, wenn die Vorkommastellen des Zählers bekannt
    sind und Δ < Modulus/2 ist. Die Erfassung fragt nach („Bestätigen und speichern“).
20. **Ausreißer:** Median der letzten 5 Intervalle, ab 2 Intervallen. Gas wird über die
    Gradtag-Gewichte normiert, damit Winterwerte nicht als Tippfehler gelten.
21. **Ablesestatus:** fällig ab dem Ableseintervall, überfällig ab dem 1,5-fachen (14 → 21 Tage).
22. **Schnellerfassung als Route** `/erfassen[/strom|gas]` mit der Übersicht dahinter (Deep-Link,
    Manifest-Shortcut, Zurück-Taste schließt). Formularzustand per `key`-Remount statt `setState` in
    Effekten (React-Compiler-Regeln).
23. **Diagrammfarben:** eigene Tokens `--chart-electricity` / `--chart-gas`, mit dem
    dataviz-Validator für hell und dunkel geprüft (Lightness-Band, CVD, Kontrast). Das Vorjahr ist
    eine Vergleichsreihe (gestrichelt bzw. blasser Balken), keine eigene Kategorie.
24. **Bundle:** Nur Übersicht und Schnellerfassung laden sofort. Alle anderen Bereiche, die
    Auswertung (Recharts) und das Zählerformular (zod, react-hook-form) werden lazy geladen.
    Start-JS ca. 135 KB gzip. Lighthouse mobil (lokaler Preview-Build): Performance 90,
    Accessibility 100, Best Practices 100.
25. **Fotos** werden in Phase 1 unkomprimiert gespeichert; Komprimierung (≤ 1600 px) folgt in Phase 4.
26. **Ablesungen am selben Tag:** Ausbau vor Einbau sortiert (`sortReadings`), damit der Zählerwechsel
    ohne Sprung ausgewertet wird.
27. **Jahresprognose (kWh) aus Phase 2 vorgezogen** – der Nutzer braucht sie für den anstehenden
    Neuabschluss. Strom: letzte 365 Tage, sonst Ø 90 Tage × 365. Gas: Normaljahr über höchstens die
    letzten 365 Tage. Unter 3 Intervallen „unsicher“ mit ±20 % Spanne. Kosten in € folgen in Phase 2.

## Phase 2 – Verträge, Preise, Boni, Kosten (26.11.2026)

28. **Überlappungsprüfung je Energieart**, nicht je Zähler: Ein Haushalt hat je Energieart genau
    einen Liefervertrag; ein Zählerwechsel ändert den Vertrag nicht. Speichern wird mit deutscher
    Meldung abgelehnt.
29. **Vertragsstatus in der Anzeige** wird aus den Daten abgeleitet (`contractStatus`: Lieferende
    vorbei → beendet, Kündigung gesendet → gekündigt, Lieferbeginn in der Zukunft → geplant). Das
    gespeicherte Feld kann sonst veralten.
30. **Abrechnungszeitraum** = bis Lieferende, sonst laufendes Vertragsjahr ab Lieferbeginn. Darauf
    beziehen sich Saldo, empfohlener Abschlag, Diagramm 5 und der Zeitraum „Vertrag“.
31. **Boni im Saldo:** gezählt werden zugesagt, fällig, erhalten, verrechnet. Boni mit nicht
    erreichter Mindestbelieferung fallen heraus und werden rot gewarnt (lieber zu vorsichtig).
    Nur „mit Rechnung verrechnet“ mindert den Saldo; überwiesene Boni zählen im Effektivpreis.
32. **Transaktionen:** Nur „Abschlag (Abweichung)“ und „Sonstiges“ verändern den Abschlags-Saldo.
    Bonus-Auszahlung, Erstattung und Rechnungsausgleich sind Geldflüsse nach der Abrechnung.
33. **Übersicht:** „Kosten diesen Monat“ = Ist bis zur letzten Ablesung, danach mit der
    Jahresprognose geschätzt (Zahl der geschätzten Tage steht dabei). Jahreskosten =
    Prognose-kWh × heutiger Arbeitspreis + Grundpreis, ohne Boni.
34. **Formulare:** Der Assistent nutzt react-hook-form + zod mit Validierung je Schritt. Die
    Detailseite nutzt kurze Inline-Formulare mit einem kleinen `useDraft`-Hook und Validierung von
    Hand. Der Assistent ist nur zum Anlegen da; Änderungen laufen über die Abschnitte der Detailseite.
35. **Kündigung:** „Gesendet am“ setzt den Status „gekündigt“. Das bestätigte Lieferende wird als
    Lieferende übernommen, damit Prognose, Saldo und Bonus-Check sofort damit rechnen.
36. **Gasfaktoren-Historie:** gleiches „gültig ab“ = Korrektur, neues Datum = neuer Abschnitt
    (`upsertGasFactors`). Beim Anlegen gelten die Faktoren ab dem Startdatum.
37. **Diagrammfarben Phase 2:** Grundpreis als zweiter Ton derselben Energiefarbe, Boni
    `--chart-bonus` (grün), Abschlag als Referenzlinie in Textfarbe (keine Kategorienfarbe).
    Stapel [Boni | Grundpreis | Arbeitspreis] mit dem dataviz-Validator geprüft (hell und dunkel:
    CVD ΔE ≥ 12, Normalsicht ΔE ≥ 16). Die Kontrast-Warnung des hellen Grundpreis-Tons
    (< 3:1) ist durch Legende, Tooltip und Tabellenansicht abgedeckt. Prognosen sind gestrichelt.
38. **Kontrast im hellen Design:** Die Text-Tokens für Strom, Gas, Ersparnis, Warnung und Gefahr
    sind leicht abgedunkelt (≥ 4,8:1 auch auf den 15-%-Badge-Flächen; axe hatte 3,8–4,4:1 gemeldet).
    Die Diagrammfarben sind eigene Tokens und bleiben unverändert.
39. **Anzeige:** Preise mit 2–4 Nachkommastellen, Effektivpreise mit 2. Nach einer erfassten
    Rechnung mit Saldo zeigt die Vertragsliste den Rechnungssaldo statt der Prognose.
40. **ESLint:** `no-unused-vars` mit `ignoreRestSiblings` (Muster `const { a: _a, ...rest } = obj`).
    E2E: Die axe-Hilfe liegt in `tests/e2e/axe.ts` und nimmt Toasts aus (sie wurden zufällig mitten
    in der Ausblend-Animation gemessen).
41. **Messwerte Phase 2** (Lighthouse 12, mobil, lokaler Preview-Build, 3 Läufe): Performance 91–92,
    Accessibility 100, Best Practices 100. Start-JS 203 KB gzip (Phase 1: 197 KB; +5 KB für die
    Kosten in der Übersicht). Verträge, Detailseite und Diagramme werden lazy geladen.

## Phase 3 – Wechsel-Cockpit und Erinnerungen (26.11.2026)

42. **Kündigungsfrist nur für feste Enden:** Erstlaufzeit, feste Verlängerung oder ein geplantes
    Lieferende. Nach der Erstlaufzeit mit monatlicher Verlängerung gibt es keine „wandernde“ Frist
    (sie läge jeden Tag auf heute); das Cockpit zeigt dann „frühestmögliches Lieferende bei
    Kündigung heute“. Ist die Kündigung gesendet, entfällt die Frist.
43. **Zustände einer Frist:** erledigt, überfällig, verstrichen, bald (≤ 14 Tage), geplant.
    Kündigung, Sonderkündigung, Preisgarantie-Ende und Wechseltag-Ablesung **verstreichen** nach
    ihrem Datum (nachholen geht nicht); Bonus-Prüfung, Schlussrechnung, Guthaben und Ablesung
    werden **überfällig** (Spec 4.6: Überschreitungen markieren).
44. **Wechseltag** = Lieferende + 1 Tag; eine Ablesung ±1 Tag gilt als Wechseltag-Ablesung.
    Neukundenbonus prüfen = Rechnungsdatum der Schlussrechnung, sonst Lieferende + 6 Wochen.
45. **Fristen-Leiste** zeigt die dringendste offene Frist (überfällig zuerst, dann nach Datum),
    ohne „nächste Ablesung“ – die zeigen die Energiekarten. **Hinweise beim Start**: Fristen
    überfällig oder in ≤ 7 Tagen als ein Toast, höchstens einmal pro Tag (`localStorage`
    `sgt-hints-shown`, Gerätekomfort). Die Hinweise lesen die Daten einmalig, nicht live.
46. **Checkliste:** Schritte, die sich aus den Daten ergeben (Kündigung, Bestätigung, Nachfolger
    mit Lieferbeginn = Wechseltag, Wechseltag-Ablesung, Schlussrechnung, Boni erledigt,
    Guthaben), werden automatisch abgehakt; die übrigen speichert `Contract.switchChecklist`
    (optionales Feld, keine Schema-Migration nötig). Das Cockpit zeigt laufende Verträge und
    beendete bis 180 Tage nach Lieferende (Nachlauf).
47. **Texte:** Name und Anschrift bleiben Platzhalter in eckigen Klammern und werden nie
    gespeichert. Lieferende im Kündigungstext = geplantes Lieferende, sonst der Vorschlag
    (das spätere aus frühestmöglichem Ende und Bonus-Mindestbelieferung). Kopieren, Teilen
    (`navigator.share`, falls vorhanden) und E-Mail (`mailto:`).
48. **Kalender (.ics):** Einmal-Export (kein Abo ohne Server). Ganztägige Termine, Erinnerung am
    Vortag 9 Uhr und am empfohlenen Kündigungstag; verstrichene und erledigte Fristen fehlen.
    Ablese-Erinnerung als **eine** wiederkehrende Serie (`RRULE:FREQ=DAILY;INTERVAL=n`) ab der
    nächsten fälligen Ablesung. Stabile UIDs, damit ein erneuter Import aktualisiert statt
    verdoppelt (je nach Kalender-App). Geprüft per `ical.js` (nur Test-Abhängigkeit).
49. **Anbieter-Zeitstrahl:** eigenes SVG statt Recharts (Bänder mit echten Datumsgrenzen und
    Marker sind so einfacher und leichter). Farbe je Anbieter in fester Reihenfolge des ersten
    Auftretens aus der dataviz-Standardpalette (validiert hell/dunkel, CVD ΔE ≥ 10); ab dem 9. Anbieter neutral statt zyklisch. Marker unterscheiden sich in der Form (●, ◆, ▼). Bänder
    sind Buttons in einer `group` (axe: keine bedienbaren Elemente in `role="img"`).
50. **Messwerte Phase 3** (Lighthouse 12, mobil, 3 Läufe): Performance 91–92, Accessibility 100,
    Best Practices 100. Start-JS 205 KB gzip (+2 KB für Fristen-Leiste und Start-Hinweise).

## Phase 4 – Analyse, Vergleich, Datensicherheit (26.11.2026)

51. **Angebote:** Erfassung mit Neukunden- und Sofortbonus (häufigster Fall bei Portalen); die
    Verbrauchsbasis ist die Prognose und lässt sich je Energieart überschreiben (z. B. für den
    Portal-Vergleichswert). Break-even zwischen den beiden besten Angeboten nach Jahr 1.
    „Als neuen Vertrag anlegen“ befüllt den Assistenten (Lieferbeginn = Tag nach dem Lieferende
    des laufenden Vertrags). Links nur mit `http(s)`, geöffnet mit `noopener noreferrer`.
52. **Backup-Format:** `{format:'strom-gas-tracker', version:1, exportedAt, data}` mit allen
    Tabellen (inkl. gelöschter Einträge für sauberes Zusammenführen), Einstellungen und optional
    Fotos als Data-URL (nur Bildtypen). Jedes zod-Schema ist per `z.ZodType<Typ>` an das
    Datenmodell gebunden – ändert sich ein Typ, schlägt der Typecheck fehl. Unbekannte Felder
    entfallen. **Zusammenführen:** gleiche ID → neuere `updatedAt` gewinnt, Einstellungen des
    Geräts bleiben. **Ersetzen:** alles inkl. Einstellungen aus der Sicherung.
53. **Backup-Erinnerung:** 30 Tage nach den ersten eigenen Ablesungen bzw. der letzten Sicherung
    (Banner in der Übersicht). `navigator.storage.persist()` wird beim Sichern und per Knopf
    angefragt; der Status steht unter „Mehr“. CSV-Export mit UTF-8-BOM für Excel.
54. **Fotos:** vor dem Speichern per Canvas auf ≤ 1600 px (JPEG 0,82); ohne Bild-API, bei
    Lesefehlern oder größerem Ergebnis bleibt das Original. „Galerie je Ablesung“ als Fotogalerie
    im Verlauf (ein Foto je Ablesung, wie im Datenmodell).
55. **Wechsel-Bilanz** nur mit Referenztarif (unter „Mehr“); Boni zählen erst erhalten/verrechnet.
    **Jahresbericht** unter `/bericht`: Drucken schaltet für den Druck aufs helle Design,
    Navigation und Toasts sind im Druck ausgeblendet.
56. **Wetter:** Dexie-Version 2 mit `weather`-Cache (je Ort, Tagesmittel als lückenlose Reihe).
    Anfragen nur nach Opt-in (Ortssuche, Archiv), Antworten per zod geprüft; beim Start
    aktualisiert, wenn älter als 3 Tage oder der Zeitraum nicht reicht; offline still zurück
    auf Promille. Opt-out löscht den Cache. Quellenangabe „Open-Meteo.com (CC BY 4.0)“.
57. **CSP und zod:** zod 4 prüft per `new Function`, ob `eval` erlaubt ist – unsere CSP blockt
    das (gewollt), der Browser meldete einen Verstoß (seit Phase 1 auf Seiten mit Formularen,
    unbemerkt, weil kein Konsolenfehler entsteht). Fix: `z.config({ jitless: true })` in
    `src/lib/zod.ts`; ESLint verbietet direkte zod-Importe. E2E lauscht auf
    `securitypolicyviolation` (Gegenprobe: ohne Fix rot).
58. **Start-Performance:** Wetter blockiert den ersten Inhalt nicht; der Netz-Teil (mit zod)
    wird nur nach Opt-in nachgeladen. Messwerte Phase 4 (Lighthouse 12, mobil, 4 Läufe):
    Performance 89–92, Accessibility 100, Best Practices 100; Start-JS 210 KB gzip.

## Pflege nach Phase 4 (05.12.2026)

59. **„Alles ersetzen“ mit Rückfrage** (nach einem Fehlgriff auf dem Handy): „Zusammenführen“ ist
    der Hauptknopf. `DialogFooter` ist mobil `flex-col-reverse`, der letzte Knopf im DOM steht
    also oben – vorher war das der rote „Alles ersetzen“. Vor dem Ersetzen berechnet
    `replaceLoss` (Domain) den Verlust: aktive, eigene Einträge des Geräts, die in der Datei
    fehlen oder dort älter sind, und Fotos, deren ID fehlt (z. B. Sicherung ohne Fotos).
    Demo-Daten, Gelöschtes und in der Datei neuere Stände (auch Löschungen) zählen nicht,
    Einstellungen auch nicht (kein Änderungszeitpunkt; der Dialog nennt sie bereits). Verlust 0 →
    sofort ersetzen (neues Gerät), sonst zweiter Schritt mit Liste und „Stattdessen
    zusammenführen“ als Hauptknopf mit Fokus. Beide Schritte haben eigene Keys – sonst übernimmt
    React die Knöpfe des ersten Schritts samt Fokus, der dann auf „Trotzdem alles ersetzen“
    stünde. `formatCount` liefert deutsche Ein-/Mehrzahl.
60. **Zählerstand aus dem Foto (OCR): Spike, vorerst nicht eingebaut** (10.12.2026, auf
    Nutzerwunsch geprüft; Spec Phase 5 „nur nach Rücksprache“). Tesseract.js liest
    Rollenzählwerke nicht (Schräglage, rote Nachkommastellen). PaddleOCR PP-OCRv4 (ONNX über
    `onnxruntime-web`, WASM, ein Thread) traf auf zwei etwa 30° schräg aufgenommenen Gasfotos
    den Stand bis auf die letzte, gerade rollende Stelle – mit diesem Ablauf: Schräglage aus
    den gefundenen Textboxen schätzen, Foto gerade drehen, erneut suchen (640 px), Ziffern aus
    dem Originalfoto lesen, Ausgabe auf Ziffern begrenzen, Kandidaten per Plausibilität wählen
    (letzter Stand, Nachkommastellen, fehlende führende Ziffern ergänzen), nur eindeutige Werte
    vorschlagen, nie selbst speichern. Je nach Suchgröße blieb ein Foto leer (nie falsch) →
    mehrere Durchgänge. Kosten: rund 30 MB einmalig (WASM 14,8 MB, Modelle 4,7 + 10,8 MB;
    Laufzeit-Cache statt Precache), CSP `'wasm-unsafe-eval'`, Web Worker; geschätzt 5–10 s je
    Foto auf dem Handy (Chromium 4× gedrosselt: Laden 4 s, Suche 640 px 1,2 s, je Zeile
    0,4–1,2 s). Eine eigene Kamera-Ansicht mit Rahmen trifft nur bei genau ausgerichtetem
    Rahmen. Stromzähler ungetestet. Nutzer: vorerst nicht einbauen, Ablesen per Hand bleibt.
61. **Kündigungsformular: Fehler sichtbar machen** (23.12.2026, aus zwei echten Fehleingaben).
    (a) Das Lieferende stand im Feld „Gesendet am“, die App nahm das Datum in der Zukunft an –
    der Vertrag galt damit als gekündigt und die Kündigungsfrist wäre verstummt.
    `cancellationErrors` (Domain) lehnt jetzt Absenden/Bestätigung in der Zukunft, Bestätigung
    vor dem Absenden und Lieferende vor dem Lieferbeginn ab, Meldung direkt am Feld. „Heute“
    kommt aus `todayISO()` im Formular, nicht aus `useCostData` (dort bei über Nacht offener App
    veraltet – das heutige Datum würde abgelehnt). (b) Ein Speichern wurde wegen Überlappung mit
    dem Folgevertrag abgelehnt, der Grund stand nur wenige Sekunden im Toast und das Formular
    zeigte weiter die getippten Werte. Jetzt bleibt „Nicht gespeichert: …“ bis zur nächsten
    Eingabe stehen und nennt den Zeitraum des anderen Vertrags; bei Änderungen erscheint „Noch
    nicht gespeichert“ mit gefülltem Knopf. Nur dieses Formular ist dauerhaft offen, die übrigen
    schließen sich beim Speichern.
62. **Kein Saldo ohne Abschlag** (23.12.2026): Ein geplanter Vertrag ohne eingetragenen Abschlag
    zeigte die ganze Jahresrechnung als „Nachzahlung“ samt Rat zu einem höheren Abschlag.
    `hasInstallments`/`monthlyEur` in der Vertragsprognose: Liste, Detailseite, Übersicht und
    Auswertung nennen dann die Kosten nach Boni und einen Richtwert pro Monat (nur mit
    Verbrauchsprognose). Sind keine Abschläge mehr offen, entfällt der Rat zum Abschlag.
63. **Bonus mit der nächsten Rechnung prüfen** (23.12.2026, ersetzt den Bonus-Termin aus Nr. 44):
    Läuft die Lieferung nach der Fälligkeit eines Neukunden- oder Treuebonus weiter, kommt er mit
    der Jahresrechnung. Die Frist hing aber am Lieferende und lag bei langen Verträgen Monate zu
    spät; ohne Lieferende lag sie auf dem Fälligkeitstag, bevor eine Rechnung da sein kann. Jetzt:
    Rechnungsdatum der Schlussrechnung, sonst Fälligkeit + 6 Wochen (§ 40c EnWG); endet die
    Lieferung vorher, Lieferende + 6 Wochen.
