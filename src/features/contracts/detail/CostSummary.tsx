import { HowCalculated } from '@/components/common/HowCalculated';
import type { ContractForecast } from '@/domain/contractForecast';
import type { AnnualForecast } from '@/domain/forecast';
import type { Contract, ISODate } from '@/domain/types';
import { Notice, Section, Stat } from '@/features/contracts/detail/Section';
import {
  BONUS_KIND_LABEL,
  costsAfterBonus,
  currentInstallment,
  FORECAST_METHOD_LABEL,
} from '@/features/contracts/labels';
import { describeBalance, formatCt, formatDate, formatEur, formatKwh } from '@/lib/format';

/** Rat zum Abschlag nur, solange noch Abschläge offen sind. */
function balanceText({ balanceEur, remainingInstallments }: ContractForecast): string {
  const { label, amount } = describeBalance(balanceEur);
  if (label === 'Ausgeglichen') return 'Abschläge passen – voraussichtlich ausgeglichen.';
  const expected = `Voraussichtlich ${amount} ${label}`;
  if (remainingInstallments === 0) return `${expected} mit der Rechnung.`;
  return label === 'Guthaben'
    ? `${expected} – du könntest den Abschlag senken.`
    : `${expected} – ein höherer Abschlag vermeidet sie.`;
}

export function CostSummary({
  contract,
  forecast,
  annual,
  today,
}: {
  contract: Contract;
  forecast: ContractForecast;
  annual: AnnualForecast | null;
  today: ISODate;
}) {
  const { actual, total } = forecast;
  const balance = describeBalance(forecast.balanceEur);
  const installment = currentInstallment(contract, today);
  const recommended = forecast.recommendedEur;
  const costs = costsAfterBonus(forecast);
  const lastActual = actual.coveredDays > 0 ? actual.to : null;

  return (
    <Section
      title="Kosten und Saldo"
      description={`Abrechnungszeitraum ${formatDate(forecast.periodFrom)} – ${formatDate(forecast.periodTo)}`}
      action={
        <HowCalculated>
          <p className="font-medium">
            Kosten je Tag = kWh × Arbeitspreis ÷ 100 + Grundpreis ÷ Tage im Jahr
          </p>
          <p>
            Verbrauch: {formatKwh(actual.kwh)} gemessen
            {forecast.projectedKwh > 0
              ? ` + ${formatKwh(forecast.projectedKwh)} Prognose (${annual ? FORECAST_METHOD_LABEL[annual.method] : '–'})`
              : ''}{' '}
            = {formatKwh(total.kwh)} an {total.days} Liefertagen.
          </p>
          <p>
            Arbeitskosten {formatEur(total.energyEur)} + Grundkosten {formatEur(total.baseEur)} ={' '}
            {formatEur(total.totalEur)}
          </p>
          <p>
            Saldo = Kosten − verrechnete Boni − Abschläge = {formatEur(total.totalEur)} −{' '}
            {formatEur(forecast.offsetBonusEur)} − {formatEur(forecast.installmentsEur)} ={' '}
            {formatEur(forecast.balanceEur)} (+ Nachzahlung, − Guthaben)
          </p>
          {forecast.hasInstallments ? (
            <p>
              Empfohlener Abschlag = (Kosten − verrechnete Boni − bereits gezahlt) ÷ offene
              Abschläge
              {forecast.remainingInstallments > 0
                ? ` = (${formatEur(total.totalEur)} − ${formatEur(forecast.offsetBonusEur)} − ${formatEur(forecast.paidEur)}) ÷ ${forecast.remainingInstallments}`
                : ''}
            </p>
          ) : (
            <p>Richtwert pro Monat = (Kosten − verrechnete Boni) ÷ Liefertage × 365 ÷ 12</p>
          )}
          <p>Effektivpreis = (Arbeits- + Grundkosten − Boni) ÷ kWh × 100</p>
          <p className="text-muted-foreground">Gerundet wird nur in der Anzeige.</p>
        </HowCalculated>
      }
    >
      <dl className="grid grid-cols-2 gap-4">
        <Stat
          label="Kosten bisher"
          value={formatEur(actual.totalEur)}
          hint={
            lastActual
              ? `${formatKwh(actual.kwh)} bis ${formatDate(lastActual)}`
              : 'noch keine Messwerte'
          }
        />
        <Stat
          label="Kosten Prognose"
          value={formatEur(total.totalEur)}
          hint={formatKwh(total.kwh)}
        />
        {forecast.hasInstallments ? (
          <Stat
            label="Abschläge"
            value={formatEur(forecast.installmentsEur)}
            hint={`davon gezahlt ${formatEur(forecast.paidEur)}`}
          />
        ) : (
          <Stat label="Abschläge" value="–" hint="nicht eingetragen" />
        )}
        <Stat
          label="Boni"
          value={formatEur(forecast.bonusEur)}
          hint={`verrechnet ${formatEur(forecast.offsetBonusEur)}`}
        />
        {forecast.hasInstallments ? (
          <Stat
            label="Empfohlener Abschlag"
            value={Number.isFinite(recommended) ? formatEur(Math.max(0, recommended)) : '–'}
            hint={
              Number.isFinite(recommended)
                ? `pro Monat · aktuell ${installment ? formatEur(installment.amountEur) : '–'}`
                : 'keine offenen Abschläge'
            }
          />
        ) : (
          <Stat
            label="Richtwert pro Monat"
            value={annual ? `≈ ${costs.monthly}` : '–'}
            hint="Kosten nach verrechneten Boni"
          />
        )}
        <Stat
          label="Effektivpreis"
          value={
            Number.isFinite(forecast.effective.withBonusCt)
              ? formatCt(forecast.effective.withBonusCt, 2)
              : '–'
          }
          hint={
            Number.isFinite(forecast.effective.withoutBonusCt)
              ? `ohne Bonus ${formatCt(forecast.effective.withoutBonusCt, 2)}`
              : undefined
          }
        />
      </dl>
      {forecast.hasInstallments ? (
        <Notice
          tone={
            balance.label === 'Nachzahlung'
              ? 'warning'
              : balance.label === 'Guthaben'
                ? 'savings'
                : 'muted'
          }
        >
          <p className="font-medium">
            Saldo: {balance.label}
            {balance.label === 'Ausgeglichen' ? '' : ` ${balance.amount}`}
          </p>
          <p>{balanceText(forecast)}</p>
        </Notice>
      ) : (
        <Notice tone="muted">
          <p className="font-medium text-foreground">Noch kein Abschlag eingetragen</p>
          <p>
            {annual
              ? `Nach Boni kostet der Vertrag voraussichtlich ${costs.total}, also rund ${costs.monthly} im Monat. `
              : ''}
            Trag deinen Abschlag unter „Abschläge“ ein, dann siehst du hier, ob er passt.
          </p>
        </Notice>
      )}
      {forecast.bonusWarnings.map((warning) => (
        <Notice key={`${warning.kind}-${warning.amountEur}`} tone="danger">
          {BONUS_KIND_LABEL[warning.kind]} {formatEur(warning.amountEur)} in Gefahr: Lieferung bis
          mindestens {formatDate(warning.requiredEnd)} nötig. Er ist nicht im Saldo enthalten.
        </Notice>
      ))}
      {annual === null && total.missingDays > 0 ? (
        <Notice tone="muted">
          Noch keine Prognose möglich – {total.missingDays} Liefertage ohne Verbrauchswert sind
          nicht bewertet. Mit weiteren Ablesungen wird die Rechnung vollständig.
        </Notice>
      ) : annual?.uncertain ? (
        <Notice tone="muted">Prognose unsicher – noch wenige Ablesungen (±20 %).</Notice>
      ) : null}
    </Section>
  );
}
