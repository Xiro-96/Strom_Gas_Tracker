import {
  LOSS_KINDS,
  replaceLoss,
  totalLoss,
  type LossRow,
  type RowsByKind,
} from '@/domain/restoreLoss';

const T1 = '2026-01-01T10:00:00.000Z';
const T2 = '2026-02-01T10:00:00.000Z';

const row = (id: string, updatedAt: string, extra: Partial<LossRow> = {}): LossRow => ({
  id,
  updatedAt,
  ...extra,
});

function rows(partial: Partial<RowsByKind>): RowsByKind {
  const empty = Object.fromEntries(LOSS_KINDS.map((kind) => [kind, []])) as unknown as RowsByKind;
  return { ...empty, ...partial };
}

describe('replaceLoss – was „Alles ersetzen“ auf dem Gerät löschen würde', () => {
  it('zählt Einträge, die in der Datei fehlen oder auf dem Gerät neuer sind', () => {
    const device = rows({ readings: [row('a', T2), row('b', T2), row('c', T2)] });
    // a fehlt, b ist in der Datei älter, c gleich alt, z gibt es nur in der Datei
    const file = rows({ readings: [row('b', T1), row('c', T2), row('z', T1)] });
    expect(replaceLoss(device, file).readings).toBe(2);
  });

  it('ignoriert gelöschte und Demo-Einträge des Geräts', () => {
    const device = rows({
      meters: [row('d', T2, { deletedAt: T2 }), row('e', T2, { isDemo: true })],
    });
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
    expect(loss.bills).toBe(1);
    expect(totalLoss(loss)).toBe(2);
  });
});
