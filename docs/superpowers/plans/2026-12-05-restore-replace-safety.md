# „Alles ersetzen“ absichern – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** „Alles ersetzen“ löscht Gerätedaten nur noch nach einer zweiten Bestätigung mit Verlustliste; „Zusammenführen“ wird der Hauptknopf.

**Architecture:** Reine Funktion `replaceLoss` (Domain) vergleicht Geräte- und Dateizeilen; `previewReplaceLoss` (Daten) liest Dexie und ruft sie auf; `BackupSection` zeigt bei Verlust > 0 einen zweiten Schritt im selben Dialog. `formatCount` liefert deutsche Ein-/Mehrzahl.

**Tech Stack:** React 19, TypeScript strict, Dexie 4, Vitest + Testing Library + fake-indexeddb, Playwright (iPhone-15-Viewport).

**Spec:** `docs/superpowers/specs/2026-12-05-restore-replace-safety-design.md`

## Global Constraints

- Datenzugriff nur über `src/data` – nie Dexie in Komponenten.
- Rechenlogik als reine Funktion in `src/domain`, vollständig getestet (`src/domain` ≥ 90 %).
- TypeScript strict, `noUncheckedIndexedAccess`, kein `any`.
- UI Deutsch, Zahlen `de-DE` (Tausenderpunkt).
- Vor jedem Commit grün: `npm run verify`; Conventional Commits; keine persönlichen Daten in Tests.
- Texte exakt: Titel „Wirklich alles ersetzen?“, Beschreibung „Diese Daten gibt es nur auf diesem
  Gerät. Beim Ersetzen gehen sie verloren:“, Knöpfe „Stattdessen zusammenführen“, „Trotzdem
  alles ersetzen“, „Abbrechen“; erster Schritt unverändert „Sicherung wiederherstellen?“.

## Review Focus

1. Abbrechen im zweiten Schritt, dann neue Datei wählen → Dialog beginnt wieder bei Schritt 1 (Task 4).
2. Sicherung ohne Fotos auf einem Gerät mit Fotos → Fotos erscheinen als Verlust (Task 3).
3. Gerät nur mit Demo-Daten → keine Rückfrage (Task 2).
4. Datei enthält dieselben Einträge gleich alt oder neuer → kein Verlust (Task 2).
5. Auf dem Gerät gelöschte Einträge, die in der Datei fehlen → kein Verlust (Task 2).

---

### Task 1: `formatCount` und Plural-Fix in der Übersicht

**Files:**
- Modify: `src/lib/format.ts` (neue Funktion am Ende)
- Modify: `src/features/overview/EnergyCard.tsx:196`
- Test: `src/lib/__tests__/format.test.ts`

**Interfaces:**
- Produces: `formatCount(count: number, singular: string, plural: string): string`

- [ ] **Step 1: Failing test** (neuer `it` in `format.test.ts`)

```ts
it('wählt Ein- oder Mehrzahl und formatiert die Zahl deutsch', () => {
  expect(formatCount(1, 'Tag', 'Tage')).toBe('1 Tag');
  expect(formatCount(0, 'Tag', 'Tage')).toBe('0 Tage');
  expect(formatCount(2, 'Ablesung', 'Ablesungen')).toBe('2 Ablesungen');
  expect(formatCount(1234, 'Ablesung', 'Ablesungen')).toBe('1.234 Ablesungen');
});
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/format.test.ts` → FAIL (`formatCount` fehlt).
- [ ] **Step 3:** `formatCount` implementieren: `formatNumber(count)` + Leerzeichen + (`count === 1` ? Einzahl : Mehrzahl).
- [ ] **Step 4:** EnergyCard: `davon {formatCount(month.estimatedDays, 'Tag', 'Tage')} geschätzt`.
- [ ] **Step 5:** Test erneut → PASS; `npm run typecheck` grün.
- [ ] **Step 6: Commit** `fix: singular for one estimated day and add formatCount helper`

### Task 2: Domain `replaceLoss`

**Files:**
- Create: `src/domain/restoreLoss.ts`
- Test: `src/domain/__tests__/restoreLoss.test.ts`

**Interfaces:**
- Produces:
  - `LOSS_KINDS = ['meters','readings','contracts','pricePeriods','bonuses','bills','transactions','offers','photos'] as const`
  - `type LossKind = (typeof LOSS_KINDS)[number]`
  - `type LossRow = Pick<BaseEntity, 'id' | 'updatedAt' | 'deletedAt' | 'isDemo'>`
  - `type RowsByKind = Record<LossKind, readonly LossRow[]>`
  - `type ReplaceLoss = Record<LossKind, number>`
  - `replaceLoss(device: RowsByKind, file: RowsByKind): ReplaceLoss`
  - `totalLoss(loss: ReplaceLoss): number`

- [ ] **Step 1: Failing tests** – Helfer `rows(partial: Partial<RowsByKind>): RowsByKind` (fehlende Arten = `[]`), Zeilen per `row(id, updatedAt, extra?)`.

```ts
it('zählt Einträge, die in der Datei fehlen oder auf dem Gerät neuer sind', () => {
  const device = rows({ readings: [row('a', T2), row('b', T2), row('c', T2)] });
  const file = rows({ readings: [row('b', T1), row('c', T2)] }); // a fehlt, b älter, c gleich
  expect(replaceLoss(device, file).readings).toBe(2);
});
it('ignoriert gelöschte und Demo-Einträge des Geräts', () => {
  const device = rows({ meters: [row('d', T2, { deletedAt: T2 }), row('e', T2, { isDemo: true })] });
  expect(totalLoss(replaceLoss(device, rows({})))).toBe(0);
});
it('akzeptiert in der Datei neuere Stände – auch Löschungen – als gewollt', () => {
  const device = rows({ offers: [row('o', T1)] });
  const file = rows({ offers: [row('o', T2, { deletedAt: T2 })] });
  expect(replaceLoss(device, file).offers).toBe(0);
});
it('zählt Fotos, die in der Datei fehlen, und summiert alles', () => {
  const device = rows({ photos: [row('p1', T1), row('p2', T1)], bills: [row('r', T1)] });
  const loss = replaceLoss(device, rows({ photos: [row('p1', T1)] }));
  expect(loss.photos).toBe(1);
  expect(totalLoss(loss)).toBe(2);
});
```

(`T1 = '2026-01-01T10:00:00.000Z'`, `T2 = '2026-02-01T10:00:00.000Z'`; ISO-Zeitstempel sind lexikografisch vergleichbar.)

- [ ] **Step 2:** `npx vitest run src/domain/__tests__/restoreLoss.test.ts` → FAIL (Modul fehlt).
- [ ] **Step 3:** Implementieren: je Art eine `Map(id → updatedAt)` der Datei; Gerätezeile zählt, wenn `!deletedAt && !isDemo` und (`!map.has(id)` oder `updatedAt > map.get(id)`).
- [ ] **Step 4:** Tests → PASS.
- [ ] **Step 5: Commit** `feat: compute what replacing all data would lose`

### Task 3: Daten `previewReplaceLoss`

**Files:**
- Modify: `src/data/backup/backup.ts` (nach `importBackup`)
- Test: `src/data/__tests__/backup.test.ts` (neues `describe`)

**Interfaces:**
- Consumes: `replaceLoss`, `RowsByKind`, `ReplaceLoss` (Task 2)
- Produces: `previewReplaceLoss(backup: Backup, database?: TrackerDB): Promise<ReplaceLoss>`

- [ ] **Step 1: Failing tests** (mit vorhandenem `seed()`)

```ts
it('meldet neue Ablesung und Fotos, die in einer Sicherung ohne Fotos fehlen', async () => {
  await seed();
  const backup = await exportBackup({ includePhotos: false });
  const [meter] = await db.meters.toArray();
  if (!meter) throw new Error('Testdaten');
  await addReading({ meterId: meter.id, date: '2026-03-01', value: 200, kind: 'regular' });
  const loss = await previewReplaceLoss(backup);
  expect(loss).toMatchObject({ readings: 1, photos: 1, meters: 0, contracts: 0, offers: 0 });
});
it('meldet nichts, wenn die Sicherung alles enthält', async () => {
  await seed();
  const backup = await exportBackup({ includePhotos: true });
  expect(totalLoss(await previewReplaceLoss(backup))).toBe(0);
});
```

- [ ] **Step 2:** `npx vitest run src/data/__tests__/backup.test.ts` → FAIL.
- [ ] **Step 3:** Implementieren: alle `ENTITY_TABLES` und `photos` des Geräts per `toArray()` lesen; Datei-Seite aus `backup.data[name]` und `backup.data.photos ?? []`; `replaceLoss(device, file)` zurückgeben.
- [ ] **Step 4:** Tests → PASS.
- [ ] **Step 5: Commit** `feat: preview data loss before replacing from a backup`

### Task 4: Dialog in `BackupSection`

**Files:**
- Modify: `src/features/settings/BackupSection.tsx`
- Test: `src/features/__tests__/backup.test.tsx`

**Interfaces:**
- Consumes: `previewReplaceLoss` (Task 3), `totalLoss`, `LOSS_KINDS`, `ReplaceLoss` (Task 2), `formatCount` (Task 1)

- [ ] **Step 1: Failing tests** – Helfer `restoreDialog(text)` lädt die Datei hoch und liefert den Dialog. Vorhandene Erwartung `'1 Zähler, 1 Ablesungen'` → `'1 Zähler, 1 Ablesung'`. Neue Tests (Gerät mit `ownData()`, Sicherung exportiert, danach eine zweite Ablesung angelegt):

```ts
it('fragt vor dem Ersetzen nach und führt auf Wunsch stattdessen zusammen', async () => {
  // … Datei hochladen
  const buttons = within(dialog).getAllByRole('button').map((b) => b.textContent);
  expect(buttons.slice(-2)).toEqual(['Alles ersetzen', 'Zusammenführen']); // Hauptknopf zuletzt im DOM = oben auf dem Handy
  await user.click(within(dialog).getByRole('button', { name: 'Alles ersetzen' }));
  const confirm = await screen.findByRole('dialog', { name: 'Wirklich alles ersetzen?' });
  expect(within(confirm).getByRole('listitem')).toHaveTextContent('1 Ablesung');
  expect(within(confirm).getByRole('button', { name: 'Stattdessen zusammenführen' })).toHaveFocus();
  await user.click(within(confirm).getByRole('button', { name: 'Stattdessen zusammenführen' }));
  await waitFor(async () => { expect(await listReadings()).toHaveLength(2); });
});
it('ersetzt nach der zweiten Bestätigung', async () => {
  // … wie oben, dann „Trotzdem alles ersetzen“
  await waitFor(async () => { expect(await listReadings()).toHaveLength(1); });
});
it('ersetzt ein leeres Gerät ohne Rückfrage', async () => {
  // Datei exportieren, db leeren, hochladen, „Alles ersetzen“
  await waitFor(async () => { expect(await listReadings()).toHaveLength(1); });
  expect(screen.queryByRole('dialog', { name: 'Wirklich alles ersetzen?' })).not.toBeInTheDocument();
});
it('beginnt nach Abbrechen im zweiten Schritt wieder bei Schritt 1', async () => {
  // Rückfrage öffnen, „Abbrechen“, dieselbe Datei erneut hochladen
  expect(await screen.findByRole('dialog', { name: 'Sicherung wiederherstellen?' })).toBeInTheDocument();
});
```

- [ ] **Step 2:** `npx vitest run src/features/__tests__/backup.test.tsx` → FAIL.
- [ ] **Step 3:** Implementieren:
  - State `loss: ReplaceLoss | null` (Schritt 2, wenn gesetzt) und `busy: boolean`; `close()` setzt `pending` und `loss` zurück (auch in `onOpenChange`).
  - `askReplace()`: `previewReplaceLoss(pending)` → `totalLoss === 0` ? `restore('replace')` : `setLoss(...)`.
  - `restore(mode)`: alle Knöpfe `disabled={busy}`; `try/catch` mit `toast.error('Wiederherstellen fehlgeschlagen – es wurde nichts geändert.')`; Toast-Text mit `formatCount(summary.photos, 'Foto', 'Fotos')`.
  - Schritt 1: Knöpfe im DOM `Abbrechen` (ghost) · `Alles ersetzen` (outline, ohne Icon) · `Zusammenführen` (default). Zusammenfassung mit `formatCount` (Zähler/Zähler, Ablesung/Ablesungen, Vertrag/Verträge, Angebot/Angebote, Foto/Fotos).
  - Schritt 2: Titel und Beschreibung laut Global Constraints, `<ul>` nur mit Arten > 0 in `LOSS_KINDS`-Reihenfolge; Labels: Zähler/Zähler, Ablesung/Ablesungen, Vertrag/Verträge, Preis/Preise, Bonus/Boni, Rechnung/Rechnungen, Zahlung/Zahlungen, Angebot/Angebote, Foto/Fotos. Knöpfe im DOM `Abbrechen` (ghost) · `Trotzdem alles ersetzen` (outline + `text-danger`) · `Stattdessen zusammenführen` (default, `autoFocus`).
- [ ] **Step 4:** Tests → PASS; `npm run lint && npm run typecheck`.
- [ ] **Step 5: Commit** `feat: confirm replace when device-only data would be lost; merge is the primary action`

### Task 5: E2E, Doku, Gesamtprüfung

**Files:**
- Modify: `tests/e2e/phase4.spec.ts`
- Modify: `docs/DECISIONS.md` (neuer Abschnitt mit Eintrag 59), `docs/ROADMAP.md`

- [ ] **Step 1: E2E anpassen/ergänzen**
  - Bestehender Test: `'1 Zähler, 1 Ablesungen'` → `'1 Zähler, 1 Ablesung'`; vor dem Klick prüfen, dass „Zusammenführen“ auf dem Bildschirm über „Alles ersetzen“ steht (`boundingBox().y` kleiner).
  - Neuer Test „Ersetzen auf einem Gerät mit eigenen Daten fragt nach“: Gerät 1 legt Zähler an und sichert; Gerät 2 (neuer Kontext) legt eigenen Zähler an, spielt die Datei ein, „Alles ersetzen“ → Dialog „Wirklich alles ersetzen?“ enthält „1 Zähler“ und „1 Ablesung“ → „Stattdessen zusammenführen“ → im Verlauf stehen beide Startstände.
- [ ] **Step 2:** `npm run e2e` (lokal ggf. `PW_CHROMIUM_EXECUTABLE=…`) → alle grün.
- [ ] **Step 3: Doku** – DECISIONS 59: Verlustregel, Ausnahmen (Demo, gelöscht, Einstellungen), Knopf-Reihenfolge (`flex-col-reverse`). ROADMAP: Phase-4-Zeile um die Rückfrage ergänzen; unter Phase 5 „Geräte-Sync – vorerst zurückgestellt (05.12.2026, Nutzung nur am Handy)“ mit Kurzrecherche; unter „Später“: Foto aus der Galerie wählen (heute `capture="environment"`), restliche feste Mehrzahlen über `formatCount` (Verlauf, CSV-Import, Diagramm-Tooltips, Bericht).
- [ ] **Step 4:** `npm run verify` → grün; Diff auf persönliche Daten prüfen.
- [ ] **Step 5: Commit** `test: e2e for replace confirmation` und `docs: decisions and roadmap for replace safety`
