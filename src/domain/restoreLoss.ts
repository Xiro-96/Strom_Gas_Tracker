import type { BaseEntity } from '@/domain/types';

/** Alle Arten von Einträgen, die „Alles ersetzen“ auf dem Gerät löscht – in Anzeige-Reihenfolge. */
export const LOSS_KINDS = [
  'meters',
  'readings',
  'contracts',
  'pricePeriods',
  'bonuses',
  'bills',
  'transactions',
  'offers',
  'photos',
] as const;

export type LossKind = (typeof LOSS_KINDS)[number];
export type LossRow = Pick<BaseEntity, 'id' | 'updatedAt' | 'deletedAt' | 'isDemo'>;
export type RowsByKind = Record<LossKind, readonly LossRow[]>;
export type ReplaceLoss = Record<LossKind, number>;

/**
 * Was „Alles ersetzen“ unwiederbringlich löschen würde: aktive, eigene (nicht Demo-)Einträge des
 * Geräts, die in der Sicherung fehlen oder auf dem Gerät neuer sind. Ist die Sicherung neuer –
 * auch weil der Eintrag dort gelöscht wurde –, ist das gewollt und kein Verlust.
 */
export function replaceLoss(device: RowsByKind, file: RowsByKind): ReplaceLoss {
  const count = (kind: LossKind): number => {
    const inFile = new Map(file[kind].map((r) => [r.id, r.updatedAt]));
    return device[kind].filter((r) => {
      if (r.deletedAt || r.isDemo) return false;
      const fileUpdatedAt = inFile.get(r.id);
      return fileUpdatedAt === undefined || r.updatedAt > fileUpdatedAt;
    }).length;
  };
  return Object.fromEntries(LOSS_KINDS.map((kind) => [kind, count(kind)])) as ReplaceLoss;
}

export function totalLoss(loss: ReplaceLoss): number {
  return LOSS_KINDS.reduce((sum, kind) => sum + loss[kind], 0);
}
