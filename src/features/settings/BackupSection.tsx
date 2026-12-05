import { DatabaseBackup, FileSpreadsheet, ShieldCheck, Upload } from 'lucide-react';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  backupFileName,
  exportBackup,
  exportReadingsCsv,
  importBackup,
  markBackedUp,
  parseBackup,
  previewReplaceLoss,
} from '@/data/backup/backup';
import type { Backup } from '@/data/backup/schema';
import { useBackupStatus } from '@/data/hooks';
import { todayISO } from '@/domain/dates';
import { LOSS_KINDS, totalLoss, type LossKind, type ReplaceLoss } from '@/domain/restoreLoss';
import { downloadFile } from '@/lib/download';
import { formatCount, formatDate } from '@/lib/format';

type PersistState = 'unsupported' | 'persisted' | 'not-persisted' | 'unknown';

/** Einzahl/Mehrzahl je Art – für die Zusammenfassung und die Verlustliste. */
const LABEL: Record<LossKind, readonly [string, string]> = {
  meters: ['Zähler', 'Zähler'],
  readings: ['Ablesung', 'Ablesungen'],
  contracts: ['Vertrag', 'Verträge'],
  pricePeriods: ['Preis', 'Preise'],
  bonuses: ['Bonus', 'Boni'],
  bills: ['Rechnung', 'Rechnungen'],
  transactions: ['Zahlung', 'Zahlungen'],
  offers: ['Angebot', 'Angebote'],
  photos: ['Foto', 'Fotos'],
};

function backupSummary(backup: Backup): string {
  const { data } = backup;
  const parts = [
    formatCount(data.meters.length, ...LABEL.meters),
    formatCount(data.readings.length, ...LABEL.readings),
    formatCount(data.contracts.length, ...LABEL.contracts),
    formatCount(data.offers.length, ...LABEL.offers),
    formatCount(data.photos?.length ?? 0, ...LABEL.photos),
  ];
  return `Sicherung vom ${formatDate(backup.exportedAt.slice(0, 10))}: ${parts.join(', ')}.`;
}

async function persistedState(): Promise<PersistState> {
  try {
    if (typeof navigator.storage.persisted !== 'function') return 'unsupported';
    return (await navigator.storage.persisted()) ? 'persisted' : 'not-persisted';
  } catch {
    return 'unsupported';
  }
}

async function requestPersist(): Promise<boolean> {
  try {
    return typeof navigator.storage.persist === 'function'
      ? await navigator.storage.persist()
      : false;
  } catch {
    return false;
  }
}

/** Spec Phase 4 – Sicherung, Wiederherstellung, CSV-Export, Speicher-Schutz, Safari-Hinweis. */
export function BackupSection() {
  const status = useBackupStatus();
  const [includePhotos, setIncludePhotos] = useState(true);
  const [pending, setPending] = useState<Backup | null>(null);
  // gesetzt = zweiter Schritt: „Alles ersetzen“ würde diese Gerätedaten löschen
  const [loss, setLoss] = useState<ReplaceLoss | null>(null);
  const [busy, setBusy] = useState(false);
  const [persist, setPersist] = useState<PersistState>('unknown');
  const fileRef = useRef<HTMLInputElement>(null);
  const photosId = useId();

  useEffect(() => {
    let active = true;
    void persistedState().then((state) => {
      if (active) setPersist(state);
    });
    return () => {
      active = false;
    };
  }, []);

  const createBackup = async () => {
    const backup = await exportBackup({ includePhotos });
    downloadFile(JSON.stringify(backup), backupFileName(todayISO()), 'application/json');
    await markBackedUp();
    if (persist === 'not-persisted' && (await requestPersist())) setPersist('persisted');
    toast.success('Sicherung erstellt', {
      description: 'Am besten in iCloud Drive, Google Drive oder auf einem anderen Gerät ablegen.',
    });
  };

  const close = () => {
    setPending(null);
    setLoss(null);
  };

  const restore = async (mode: 'merge' | 'replace') => {
    if (!pending) return;
    setBusy(true);
    try {
      const summary = await importBackup(pending, mode);
      close();
      toast.success(mode === 'replace' ? 'Daten wiederhergestellt' : 'Sicherung zusammengeführt', {
        description: `${String(summary.added)} neu, ${String(summary.updated)} aktualisiert, ${formatCount(summary.photos, ...LABEL.photos)}.`,
      });
    } catch {
      toast.error('Wiederherstellen fehlgeschlagen – es wurde nichts geändert.');
    } finally {
      setBusy(false);
    }
  };

  /** Ersetzt sofort, wenn nichts verloren geht – sonst zweiter Schritt mit Verlustliste. */
  const askReplace = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const found = await previewReplaceLoss(pending);
      if (totalLoss(found) === 0) await restore('replace');
      else setLoss(found);
    } catch {
      toast.error('Wiederherstellen fehlgeschlagen – es wurde nichts geändert.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Sicherung</h2>
        </CardTitle>
        <CardDescription>
          Alle Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei – damit lässt
          sich alles auf einem anderen Gerät wiederherstellen.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm">
          {status?.lastBackupAt
            ? `Letzte Sicherung: ${formatDate(status.lastBackupAt.slice(0, 10))}`
            : 'Noch keine Sicherung erstellt.'}
        </p>
        <label htmlFor={photosId} className="flex items-center gap-3 text-sm">
          <input
            id={photosId}
            type="checkbox"
            className="size-5 accent-primary"
            checked={includePhotos}
            onChange={(e) => {
              setIncludePhotos(e.target.checked);
            }}
          />
          Fotos einschließen (Datei wird größer)
        </label>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void createBackup()}>
            <DatabaseBackup aria-hidden="true" />
            Sicherung erstellen
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              fileRef.current?.click();
            }}
          >
            <Upload aria-hidden="true" />
            Sicherung wiederherstellen
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Sicherungsdatei wählen"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              void file.text().then((text) => {
                const parsed = parseBackup(text);
                if (parsed.ok) setPending(parsed.backup);
                else toast.error(parsed.error);
              });
            }}
          />
          <Button
            variant="outline"
            onClick={() => {
              void exportReadingsCsv().then((csv) => {
                // BOM, damit Excel Umlaute richtig anzeigt
                downloadFile(
                  `\uFEFF${csv}`,
                  `ablesungen-${todayISO()}.csv`,
                  'text/csv;charset=utf-8',
                );
              });
            }}
          >
            <FileSpreadsheet aria-hidden="true" />
            Ablesungen als CSV
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2 text-sm">
          <ShieldCheck aria-hidden="true" className="size-4 text-muted-foreground" />
          <span className="flex-1">
            {persist === 'persisted'
              ? 'Speicher geschützt – der Browser löscht die Daten nicht von selbst.'
              : persist === 'unsupported'
                ? 'Dieser Browser kann den Speicher nicht dauerhaft schützen.'
                : 'Speicher nicht dauerhaft geschützt.'}
          </span>
          {persist === 'not-persisted' ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void requestPersist().then((ok) => {
                  setPersist(ok ? 'persisted' : 'not-persisted');
                  if (!ok)
                    toast.info(
                      'Der Browser hat den Schutz (noch) nicht erteilt – regelmäßig sichern.',
                    );
                });
              }}
            >
              Speicher schützen
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          Hinweis für iPhone/iPad: Safari kann Website-Daten nach längerer Nichtnutzung löschen.
          Lege die App auf den Home-Bildschirm und sichere regelmäßig.
        </p>
      </CardContent>

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent>
          {/* eigene Keys: Schritt 2 wird neu aufgebaut – sonst übernähme „Trotzdem alles ersetzen“
              den Fokus des eben getippten Knopfs, und autoFocus griffe nicht */}
          {loss ? (
            <Fragment key="confirm">
              <DialogHeader>
                <DialogTitle>Wirklich alles ersetzen?</DialogTitle>
                <DialogDescription>
                  Diese Daten gibt es nur auf diesem Gerät. Beim Ersetzen gehen sie verloren:
                </DialogDescription>
              </DialogHeader>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                {LOSS_KINDS.filter((kind) => loss[kind] > 0).map((kind) => (
                  <li key={kind}>{formatCount(loss[kind], ...LABEL[kind])}</li>
                ))}
              </ul>
              {/* Hauptknopf zuletzt: der Footer ist auf dem Handy umgekehrt, er steht dann oben */}
              <DialogFooter>
                <Button variant="ghost" disabled={busy} onClick={close}>
                  Abbrechen
                </Button>
                <Button
                  variant="outline"
                  className="text-danger"
                  disabled={busy}
                  onClick={() => void restore('replace')}
                >
                  Trotzdem alles ersetzen
                </Button>
                <Button autoFocus disabled={busy} onClick={() => void restore('merge')}>
                  Stattdessen zusammenführen
                </Button>
              </DialogFooter>
            </Fragment>
          ) : (
            <Fragment key="choose">
              <DialogHeader>
                <DialogTitle>Sicherung wiederherstellen?</DialogTitle>
                <DialogDescription>{pending ? backupSummary(pending) : ''}</DialogDescription>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                <strong className="text-foreground">Zusammenführen</strong> behält deine Daten und
                übernimmt Neues; bei Doppeltem gewinnt die neuere Änderung.{' '}
                <strong className="text-foreground">Alles ersetzen</strong> löscht die Daten auf
                diesem Gerät und stellt die Sicherung samt Einstellungen her.
              </p>
              <DialogFooter>
                <Button variant="ghost" disabled={busy} onClick={close}>
                  Abbrechen
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => void askReplace()}>
                  Alles ersetzen
                </Button>
                <Button disabled={busy} onClick={() => void restore('merge')}>
                  Zusammenführen
                </Button>
              </DialogFooter>
            </Fragment>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
