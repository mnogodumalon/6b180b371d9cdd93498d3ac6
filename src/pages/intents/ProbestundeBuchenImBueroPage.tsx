/**
 * Probestunde im Büro buchen — 4-Schritt-Wizard.
 * Steps: 1) Instrument wählen → 2) Lehrkraft wählen (aktiv, unterrichtet das Instrument) → 3) Freien Termin wählen → 4) Prüfen & buchen.
 * Reads: lehrkraefte, probestundenzeiten, schulferien_und_feiertage, probestunden_buchen. Writes: probestunden_buchen (lehrkraft, termin, stattgefunden=false, vertrag_abgeschlossen=false).
 * Composes: IntentWizardShell, EntitySelectStep, Field, StepNav, SummaryStep, SuccessStep.
 */
import { useMemo, useState } from 'react';
import { addDays, format, getDay } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Field } from '@/components/blocks/Field';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup, fieldLookups, fieldDate, fieldRef, optionsOf, refFilter, useLiveList } from '@/lib/journey';
import { useProbestundeBuchenImBueroFlow } from '@/lib/journey/flows/ProbestundeBuchenImBuero';
import { tx } from '@/i18n';
import { cn } from '@/lib/utils';

const WEEKDAY_KEYS = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
const WEEKS_AHEAD = 8;

export default function ProbestundeBuchenImBueroPage() {
  const [step, setStep] = useState(1);
  const [instrument, setInstrument] = useState<string | null>(null);

  const flow = useProbestundeBuchenImBueroFlow({
    steps: { lehrkraft: 2, termin: 3 },
    items: {
      lehrkraft: r => ({
        id: r.id,
        title: `${fieldText(r, 'vorname')} ${fieldText(r, 'nachname')}`.trim(),
        subtitle: fieldLookups(r, 'instrumente').map(i => i.label).join(', '),
      }),
    },
    where: {
      lehrkraft: r =>
        r.fields.aktiv === true &&
        (!instrument || fieldLookups(r, 'instrumente').some(i => i.key === instrument)),
    },
    check: async ctx => {
      const termin = String(form.get('termin') ?? '').slice(0, 16);
      if (!termin) return null;
      const all = await ctx.port.list('probestunden_buchen', {});
      if (all.some(b => String(b.fields.termin ?? '').slice(0, 16) === termin)) {
        return tx('Dieser Termin ist schon vergeben.');
      }
      return null;
    },
  });
  const form = flow.forms.probestunden_buchen;
  const lehrkraftId = (form.get('lehrkraft') as string | null) ?? null;

  const zeiten = useLiveList(flow.port, 'probestundenzeiten', {
    intervalMs: 0,
    enabled: Boolean(lehrkraftId),
    list: lehrkraftId ? { filter: refFilter('lehrkraft', lehrkraftId) } : undefined,
  });
  const buchungen = useLiveList(flow.port, 'probestunden_buchen', { intervalMs: 0 });
  const ferien = useLiveList(flow.port, 'schulferien_und_feiertage', { intervalMs: 0 });

  const termin = (form.get('termin') as string | null) ?? null;

  const slots = useMemo(() => {
    if (!lehrkraftId) return [];
    const taken = new Set(buchungen.records.map(b => String(b.fields.termin ?? '').slice(0, 16)));
    const blocks = ferien.records.map(f => ({
      name: fieldText(f, 'bezeichnung'),
      from: fieldDate(f, 'startdatum') ?? '',
      to: fieldDate(f, 'enddatum') ?? '',
    }));
    const mine = zeiten.records.filter(z => fieldRef(z, 'lehrkraft') === lehrkraftId);
    const now = new Date();
    const out: { iso: string; day: string; time: string; label: string }[] = [];
    for (let i = 0; i < WEEKS_AHEAD * 7; i++) {
      const d = addDays(now, i);
      const dayKey = format(d, 'yyyy-MM-dd');
      if (blocks.some(b => b.from && dayKey >= b.from && dayKey <= (b.to || b.from))) continue;
      for (const z of mine) {
        if (fieldLookup(z, 'wochentag')?.key !== WEEKDAY_KEYS[getDay(d)]) continue;
        const m = /(\d{1,2})[:.](\d{2})/.exec(fieldText(z, 'startzeit'));
        if (!m) continue;
        const time = `${m[1].padStart(2, '0')}:${m[2]}`;
        const iso = `${dayKey}T${time}`;
        if (iso <= format(now, "yyyy-MM-dd'T'HH:mm") || taken.has(iso)) continue;
        out.push({ iso, day: dayKey, time, label: format(d, 'dd.MM.yyyy') });
      }
    }
    return out.sort((a, b) => a.iso.localeCompare(b.iso));
  }, [lehrkraftId, zeiten.records, buchungen.records, ferien.records]);

  const instrumentOptions = optionsOf('probestunden_buchen', 'instrument');
  const instrumentLabel = instrumentOptions.find(o => o.key === instrument)?.label ?? '';
  const lehrkraftName = lehrkraftId ? flow.picks.lehrkraft.labelOf(lehrkraftId) ?? '' : '';

  return (
    <IntentWizardShell
      title={tx('Probestunde buchen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Probestunde für Interessierte im Büro eintragen.'),
        needs: [tx('Wunschinstrument'), tx('Wunschtermin')],
      }}
    >
      <WizardStep label={tx('Instrument')} description={tx('Welches Instrument möchte die Person ausprobieren?')}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {instrumentOptions.map(o => (
            <button
              key={o.key}
              type="button"
              onClick={() => setInstrument(o.key)}
              className={cn(
                'rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors',
                instrument === o.key
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:bg-muted',
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        <StepNav
          hideBack
          onNext={() => (instrument ? true : tx('Bitte ein Instrument wählen.'))}
          nextStepLabel={tx('Lehrkraft')}
        />
      </WizardStep>

      <WizardStep label={tx('Lehrkraft')} description={tx('Aktive Lehrkräfte, die dieses Instrument unterrichten.')}>
        <EntitySelectStep
          {...flow.picks.lehrkraft.select}
          {...flow.pick('lehrkraft')}
          searchPlaceholder={tx('Name suchen …')}
          emptyText={tx('Keine aktive Lehrkraft unterrichtet dieses Instrument.')}
        />
      </WizardStep>

      <WizardStep label={tx('Termin')} needs={['lehrkraft']} description={tx('Freie Termine innerhalb der Probestundenzeiten der Lehrkraft.')}>
        <Field form={form} name="termin">
          {zeiten.loading || buchungen.loading ? (
            <p className="text-sm text-muted-foreground">{tx('Termine werden geladen …')}</p>
          ) : slots.length === 0 ? (
            <p className="rounded-xl border border-border bg-muted p-4 text-sm text-muted-foreground">
              {tx('In den nächsten Wochen ist kein freier Termin bei dieser Lehrkraft verfügbar.')}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {slots.map(s => (
                <button
                  key={s.iso}
                  type="button"
                  onClick={() => form.set('termin', s.iso)}
                  className={cn(
                    'rounded-xl border px-4 py-3 text-left text-sm transition-colors',
                    termin === s.iso
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:bg-muted',
                  )}
                >
                  <span className="block font-medium">{s.label}</span>
                  <span className="block opacity-80">{tx`${s.time} Uhr`}</span>
                </button>
              ))}
            </div>
          )}
        </Field>
        <StepNav onBack={() => setStep(2)} onNext={() => flow.validateStep(3)} nextStepLabel={tx('Prüfen')} />
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[
              { key: 'instrument-info', label: tx('Instrument'), value: instrumentLabel || '—' },
              { key: 'lehrkraft-info', label: tx('Lehrkraft'), value: lehrkraftName || '—' },
            ]}
            whatHappensNext={tx('Die Probestunde wird im Plan der Lehrkraft eingetragen.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[{ label: tx('Zum Dashboard'), href: '#/' }]}
        />
      )}
    </IntentWizardShell>
  );
}
