import type { ISODate } from '@/domain/types';

export interface CancellationDates {
  sentAt?: ISODate;
  confirmedAt?: ISODate;
  confirmedEnd?: ISODate;
}

/**
 * Datumsfehler einer Kündigung (leeres Objekt = in Ordnung). Ein Absendedatum in der Zukunft gälte
 * sofort als „gekündigt“ und würde die Erinnerung an die Kündigungsfrist abschalten.
 */
export function cancellationErrors(
  { sentAt, confirmedAt, confirmedEnd }: CancellationDates,
  deliveryStart: ISODate,
  today: ISODate,
): Partial<Record<keyof CancellationDates, string>> {
  const errors: Partial<Record<keyof CancellationDates, string>> = {};
  if (sentAt && sentAt > today) {
    errors.sentAt = 'Liegt in der Zukunft. Gemeint ist der Tag, an dem du gekündigt hast.';
  }
  if (confirmedAt && confirmedAt > today) {
    errors.confirmedAt = 'Liegt in der Zukunft.';
  } else if (confirmedAt && sentAt && !errors.sentAt && confirmedAt < sentAt) {
    errors.confirmedAt = 'Liegt vor dem Absenden der Kündigung.';
  }
  if (confirmedEnd && confirmedEnd < deliveryStart) {
    errors.confirmedEnd = 'Liegt vor dem Lieferbeginn.';
  }
  return errors;
}
