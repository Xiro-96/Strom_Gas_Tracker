import { cancellationErrors } from '@/domain/cancellation';

const today = '2026-06-15';
const start = '2026-01-01';

describe('cancellationErrors', () => {
  it('hat bei plausiblen oder leeren Angaben nichts zu melden', () => {
    expect(cancellationErrors({}, start, today)).toEqual({});
    expect(
      cancellationErrors(
        { sentAt: '2026-06-01', confirmedAt: '2026-06-15', confirmedEnd: '2027-03-31' },
        start,
        today,
      ),
    ).toEqual({});
  });

  it('erlaubt Absenden und Bestätigung am selben Tag, auch heute', () => {
    expect(cancellationErrors({ sentAt: today, confirmedAt: today }, start, today)).toEqual({});
  });

  it('lehnt ein Absendedatum in der Zukunft ab (z. B. Lieferende im falschen Feld)', () => {
    const errors = cancellationErrors(
      { sentAt: '2027-03-31', confirmedAt: '2026-06-10', confirmedEnd: '2027-03-31' },
      start,
      today,
    );
    expect(errors.sentAt).toMatch(/in der Zukunft/);
    // Kein Folgefehler: Das Bestätigungsdatum ist in Ordnung, nur das Absenden ist falsch.
    expect(errors.confirmedAt).toBeUndefined();
    expect(errors.confirmedEnd).toBeUndefined();
  });

  it('lehnt eine Bestätigung in der Zukunft und eine vor dem Absenden ab', () => {
    expect(cancellationErrors({ confirmedAt: '2026-06-16' }, start, today).confirmedAt).toMatch(
      /in der Zukunft/,
    );
    expect(
      cancellationErrors({ sentAt: '2026-06-01', confirmedAt: '2026-05-31' }, start, today)
        .confirmedAt,
    ).toMatch(/vor dem Absenden/);
  });

  it('lehnt ein Lieferende vor dem Lieferbeginn ab', () => {
    expect(cancellationErrors({ confirmedEnd: '2025-12-31' }, start, today).confirmedEnd).toMatch(
      /vor dem Lieferbeginn/,
    );
    expect(cancellationErrors({ confirmedEnd: start }, start, today)).toEqual({});
  });
});
