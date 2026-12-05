# „Alles ersetzen“ absichern – Entwurf (kleine Änderung)

Stand: 05.12.2026 · vom Nutzer freigegeben („Ja bau das ein“)

## Anlass und Ziel

Beim Wiederherstellen einer Sicherung wurde auf dem Handy versehentlich „Alles ersetzen“ statt
„Zusammenführen“ getippt. Diesmal ging nichts verloren, aber nur, weil die Datei zufällig
vollständig war. Zwei Ursachen im Code:

- **Keine Rückfrage:** „Alles ersetzen“ löscht sofort.
- **Der rote Knopf steht oben:** `DialogFooter` ist auf dem Handy `flex-col-reverse`, der letzte
  Knopf im DOM („Alles ersetzen“, `destructive`) erscheint ganz oben und wirkt wie der Hauptknopf.

**Ziel:** Daten, die es nur auf diesem Gerät gibt, gehen nur nach einer bewussten zweiten
Bestätigung verloren. „Zusammenführen“ ist der Hauptweg.

**Nicht-Ziele:** Rückgängig-Knopf (bräuchte vor jedem Ersetzen eine Vollkopie samt Fotos auf dem
Gerät); Änderungen an der Logik von Ersetzen und Zusammenführen; Geräte-Sync.

**Anti-Ziele:** Eine Warnung bei jedem Ersetzen, auch wenn nichts verloren geht. Sie würde zur
Gewohnheit und weggetippt. Ebenso Fehlalarme durch Demo-Daten.

## Ansätze

1. **Zweiter Schritt mit konkreter Verlustliste, nur bei echtem Verlust** – gewählt. Er warnt
   genau dann, wenn es nötig ist, und nennt, was verloren ginge.
2. Allgemeiner Warntext: Den gibt es schon („löscht die Daten auf diesem Gerät …“). Er hat das
   Versehen nicht verhindert.
3. Rückgängig per Sicherheitskopie: Speicher (Fotos!) und Aufwand stehen in keinem Verhältnis.

## Entwurf

- **Reihenfolge im Dialog:** Im DOM stehen Abbrechen (`ghost`) · Alles ersetzen (`outline`) ·
  Zusammenführen (Hauptknopf). Auf dem Handy steht „Zusammenführen“ damit oben, am Desktop rechts.
- **Verlust** = aktive (nicht gelöschte), eigene (nicht Demo-)Einträge des Geräts je Tabelle, die
  in der Datei fehlen (gleiche ID) oder auf dem Gerät neuer sind (`updatedAt` größer). Fotos
  zählen, wenn ihre ID in der Datei fehlt, etwa bei einer Sicherung ohne Fotos. Ist die Datei bei
  einem Eintrag neuer, auch weil er dort gelöscht wurde, ist das gewollt und kein Verlust.
- **Ablauf:** „Alles ersetzen“ berechnet den Verlust. Ist er 0 (z. B. neues, leeres Gerät), wird
  sofort ersetzt wie bisher. Sonst wechselt der Dialog zu:

  ```
  Wirklich alles ersetzen?
  Diese Daten gibt es nur auf diesem Gerät. Beim Ersetzen gehen sie verloren:
    • 2 Ablesungen
    • 1 Foto
  [ Stattdessen zusammenführen ]   ← Hauptknopf, oben, erhält den Fokus
  [ Trotzdem alles ersetzen ]
  [ Abbrechen ]
  ```

- **Aufteilung:** reine Funktion `replaceLoss` in `src/domain/restoreLoss.ts` (getestet);
  `previewReplaceLoss(backup)` in `src/data/backup/backup.ts` liest das Gerät und ruft sie auf;
  `formatCount(n, Einzahl, Mehrzahl)` in `src/lib/format.ts`; UI in `BackupSection.tsx`.
- **Nebenbei:** „davon 1 Tag geschätzt“ statt „davon 1 Tage geschätzt“ (Übersicht).

## Entscheidungen beim Bauen (meine Wahl, im Sinne des Entwurfs)

- **Einstellungen zählen nicht als Verlust:** Sie haben keinen Änderungszeitpunkt. Der erste
  Schritt sagt bereits, dass „Alles ersetzen“ die Einstellungen aus der Sicherung übernimmt.
- **Fotos** folgen derselben Regel wie alle Einträge. Fotos werden nie geändert, also zählt
  praktisch nur „fehlt in der Datei“.
- **Mehrzahl auch im selben Dialog:** In der Zusammenfassung „1 Zähler, 1 Ablesung, 1 Vertrag …“
  und im Toast „1 Foto“. Weitere Stellen mit demselben Fehler stehen in der Roadmap unter „Später“.
- **Robustheit:** Während des Prüfens und Importierens sind die Knöpfe gesperrt, damit ein
  Doppeltipp nicht zweimal importiert. Schlägt der Import fehl, erscheint eine Fehlermeldung;
  die Datenbank-Transaktion lässt die Daten dann unverändert.
- **„Trotzdem alles ersetzen“** ist ein Umriss-Knopf in Gefahrenfarbe, kein roter Vollknopf.
  So zieht er den Blick nicht vom Hauptknopf ab.

## Tests

- Domain: `replaceLoss` (fehlend, neuer, gleich/älter, gelöscht, Demo, in der Datei gelöscht,
  Fotos ohne Fotosicherung, Summe).
- Daten: `previewReplaceLoss` mit fake-indexeddb (Sicherung ohne Fotos + neue Ablesung).
- Komponente: Rückfrage → „Stattdessen zusammenführen“ behält Daten; „Trotzdem alles ersetzen“
  ersetzt; leeres Gerät ersetzt ohne Rückfrage.
- E2E (iPhone-Viewport): „Zusammenführen“ steht über „Alles ersetzen“; zweites Gerät mit eigenen
  Daten bekommt die Rückfrage und behält beim Zusammenführen beides.
