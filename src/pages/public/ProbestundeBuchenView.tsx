import { useEffect, useRef, type ReactNode } from 'react';
import { IconArrowLeft, IconCalendarOff, IconClock, IconLoader2, IconMusic } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { tx } from '@/i18n';
import { formatDate } from '@/lib/formatters';
import { fieldText, type JourneyRecord } from '@/lib/journey';
import { useProbestundeBuchenPage } from '@/lib/journey/pages/ProbestundeBuchen';
import { ruleOf, labelOf, type EntityKey } from '@/lib/journey/rules';
import { Bound } from '@/components/blocks/Bound';
import { ChoiceGroup } from '@/components/blocks/ChoiceGroup';
import { Field } from '@/components/blocks/Field';
import { FieldErrorSummary } from '@/components/blocks/FieldErrorSummary';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessCard } from '@/components/blocks/SuccessStep';
import { PublicShell } from '@/components/PublicShell';
import { CustomSlot } from '@/components/public/CustomSlot';

const SLUG = 'probestunde-buchen';

export default function ProbestundeBuchenView() {
  const page = useProbestundeBuchenPage();
  const e = page.entry;
  const thanksRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (page.state === 'sent') thanksRef.current?.focus?.();
  }, [page.state]);

  if (page.state === 'loading') return <PublicShell loading />;
  if (page.state === 'unavailable') {
    return (
      <PublicShell>
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-sm">{tx('Die Seite konnte gerade nicht geladen werden.')}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Erneut versuchen')}</Button>
        </div>
      </PublicShell>
    );
  }
  if (page.state === 'missing-link') {
    return (
      <PublicShell>
        <p className="text-sm" role="alert" data-public-link-invalid="">
          {page.base.linkedId
            ? tx('Dieser Link ist nicht mehr gültig. Bitte den aktuellen Link oder QR-Code verwenden.')
            : tx('Dieser Link ist unvollständig. Bitte öffne den Link, den du bekommen hast.')}
        </p>
      </PublicShell>
    );
  }

  const S = e.spec.subject;
  const spec = e.spec;
  const titleOf = (r: JourneyRecord): string => (S && S.title ? fieldText(r, S.title) : '') || '—';

  const zeiten = page.lists.probestundenzeiten;
  const ferien = page.lists.schulferien_und_feiertage;

  const infoLists: ReactNode = (
    <div className="grid gap-3 sm:grid-cols-2" data-probe-info="">
      {zeiten && zeiten.records.length > 0 ? (
        <section className="flex flex-col gap-2 rounded-2xl bg-muted/50 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <IconClock size={18} stroke={1.5} className="shrink-0 text-primary" aria-hidden="true" />{tx('Feste Probestundenzeiten')}
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {zeiten.records.map(r => (
              <li key={r.id} className="flex flex-wrap justify-between gap-x-3">
                <span className="min-w-0">{zeiten.text(r, 'lehrkraft')}</span>
                <span className="text-[var(--text-subtle)]">{zeiten.text(r, 'wochentag')} · {zeiten.text(r, 'startzeit')}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {ferien && ferien.records.length > 0 ? (
        <section className="flex flex-col gap-2 rounded-2xl bg-muted/50 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <IconCalendarOff size={18} stroke={1.5} className="shrink-0 text-primary" aria-hidden="true" />{tx('Ferien und Feiertage')}
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {ferien.records.map(r => {
              const von = fieldText(r, 'startdatum');
              const bis = fieldText(r, 'enddatum');
              return (
                <li key={r.id} className="flex flex-wrap justify-between gap-x-3">
                  <span className="min-w-0">{ferien.text(r, 'bezeichnung')}</span>
                  <span className="text-[var(--text-subtle)]">
                    {formatDate(von) || von}{bis && bis !== von ? ` – ${formatDate(bis) || bis}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
  const hasInfo = Boolean((zeiten && zeiten.records.length > 0) || (ferien && ferien.records.length > 0));

  const displayBlocks = (place: 'before' | 'after'): ReactNode => {
    const list = e.displayBlocks.filter(b => b.place === place);
    return list.map(b => <CustomSlot key={b.contract.id} slot={`${SLUG}/${b.contract.id}`} contract={b.contract} fallback={null} />);
  };

  const pickLehrkraft = (): ReactNode => {
    if (!S || !e.needsPick) return null;
    const groupId = `${spec.entity}-${spec.shownRef ?? 'subject'}`;
    const open = e.tried && !e.subject;
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium" id={`${groupId}-label`}>{tx('Bei wem möchtest du die Probestunde?')}</p>
        <div
          role="radiogroup"
          id={groupId}
          aria-labelledby={`${groupId}-label`}
          aria-required="true"
          aria-invalid={open || undefined}
          className={`flex flex-wrap gap-2 ${open ? 'rounded-2xl ring-2 ring-destructive/40 ring-offset-2 ring-offset-background' : ''}`}
        >
          {e.subjects.map(r => {
            const on = e.picked === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => e.pick(r.id)}
                className={`min-h-11 min-w-11 rounded-2xl border px-4 py-2 text-left font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                  on ? 'border-primary bg-accent' : 'border-border bg-card hover:border-foreground/40'
                }`}
              >
                {titleOf(r)}
              </button>
            );
          })}
        </div>
        {open ? <p role="alert" className="text-sm text-destructive">{tx('Bitte wähle eine Lehrkraft aus.')}</p> : null}
      </div>
    );
  };

  const fieldGrid = (keys: string[]): ReactNode => (
    <div className="grid gap-3 sm:grid-cols-2" data-entry-fields="">
      {keys.map(k => {
        if (!e.fields.includes(k)) return null;
        const fb = e.fieldBlock(k);
        const pk = e.pickOf(k);
        const kind = e.form.rules[k]?.kind;
        const wide = kind === 'textarea' || kind === 'lookup' || kind === 'bool' || kind === 'datetime';
        const drawn: ReactNode = pk ? (
          <Field key={k} form={e.form} name={k} className="sm:col-span-2">
            <ChoiceGroup id={pk.id} value={pk.value} onChange={pk.onChange} invalid={pk.invalid} options={pk.options} required={pk.required ?? true} />
            {pk.note ? <p className="mt-1 text-sm text-[var(--text-subtle)]">{pk.note}</p> : null}
          </Field>
        ) : (
          <Bound
            key={k}
            form={e.form}
            name={k}
            label={k === 'einverstaendnis' ? tx('Ich bin als Erziehungsberechtigter mit der Probestunde einverstanden') : undefined}
            className={wide || fb ? 'sm:col-span-2' : undefined}
            rows={4}
          />
        );
        return fb ? <div key={k} className="sm:col-span-2"><CustomSlot slot={`${SLUG}/${fb.id}`} contract={{ ...fb, id: e.form.fieldId(k) }} fallback={drawn} /></div> : drawn;
      })}
    </div>
  );

  let body: ReactNode;
  if (e.uncertain && page.state !== 'sent') {
    body = (
      <div className="flex flex-col items-start gap-3" role="alert">
        <p className="text-sm">{e.uncertain}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Neu laden')}</Button>
      </div>
    );
  } else if (page.state === 'empty') {
    body = (
      <div className="flex flex-col items-start gap-3" data-entry-state="empty">
        <IconMusic size={40} stroke={1.5} className="text-muted-foreground" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{tx('Gerade gibt es keine freien Probestunden. Schau später noch einmal vorbei.')}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Neu laden')}</Button>
      </div>
    );
  } else if (page.state === 'sent') {
    body = (
      <SuccessCard focusRef={thanksRef} tabIndex={-1} className="outline-none" role="status"
        heading={e.waiting ? tx('Danke — du stehst auf der Warteliste.') : tx('Danke, die Probestunde ist gebucht.')}
        rows={e.sent.map(row => ({ key: row.key, label: row.label, value: row.value }))} rowsProps={{ 'data-entry-sent': '' }}
        actions={(
          <Button type="button" variant="outline" className="min-h-11" onClick={e.another} data-journey-again="">
            {tx('Weiteres Kind anmelden')}
          </Button>
        )} />
    );
  } else if (e.wizard) {
    const W = e.wizard;
    const stepTitles = [tx('Instrument und Termin'), tx('Zum Schüler'), tx('Kontakt')];
    body = (
      <div className="flex flex-col gap-6">
        <p className="text-base font-medium">{tx('Für wen buchst du die kostenlose Probestunde?')}</p>
        <IntentWizardShell currentStep={W.step} onStepChange={W.go} forms={[e.form]} draftKey={W.draftKey} back={false} surface="plain"
          answers={e.needsPick && e.subject ? [{ key: 'subject', label: tx('Lehrkraft'), value: titleOf(e.subject), step: W.pickStep }] : undefined}>
          {W.steps.map((keys, i) => {
            const n = i + 1;
            const last = n === W.steps.length && !W.review;
            const mainIndex = W.kinds.slice(0, i).filter(k => k === 'main').length;
            return (
              <WizardStep key={`step-${n}`} label={stepTitles[mainIndex] ?? tx('Schritt {n}').replace('{n}', String(n))}>
                <form
                  onSubmit={ev => {
                    if (last) { void e.send(ev); return; }
                    ev.preventDefault();
                    ev.currentTarget.querySelector<HTMLButtonElement>('[data-journey-next]')?.click();
                  }}
                  noValidate
                  className="flex flex-col gap-4"
                  data-entry-state="form"
                  data-entry-step={n}
                >
                  {n === 1 ? displayBlocks('before') : null}
                  {n === 1 && e.displayBlocks.length === 0 && hasInfo ? infoLists : null}
                  {n === W.pickStep ? pickLehrkraft() : null}
                  {fieldGrid(keys)}
                  {n === 1 ? displayBlocks('after') : null}
                  {last ? (
                    <>
                      {e.submit.error ? <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{e.submit.error.message}</p> : null}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        <Button type="button" variant="ghost" className="min-h-11 gap-1.5" onClick={() => W.go(n - 1)}>
                          <IconArrowLeft size={16} aria-hidden="true" />{tx('Zurück')}
                        </Button>
                        <Button type="submit" disabled={e.submit.submitting} className="min-h-11 w-full sm:w-auto" data-journey-confirm="">
                          {e.submit.submitting ? <IconLoader2 size={16} stroke={1.5} className="mr-2 animate-spin" aria-hidden="true" /> : null}
                          {tx('Probestunde buchen')}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <StepNav onNext={W.check} nextStepLabel={n === W.steps.length ? tx('Prüfen') : undefined} />
                  )}
                </form>
              </WizardStep>
            );
          })}
          {W.review ? (
            <WizardStep key="review" label={tx('Prüfen')}>
              <SummaryStep
                forms={[e.form]}
                submit={e.submit}
                confirmLabel={tx('Probestunde buchen')}
                variants={[{ id: 'send', label: tx('Probestunde buchen'), confirm: () => e.send() }]}
                items={e.subject ? [{ key: 'subject', label: tx('Lehrkraft'), value: titleOf(e.subject), ...(e.needsPick ? { step: W.pickStep } : {}) }] : []}
              />
            </WizardStep>
          ) : null}
        </IntentWizardShell>
      </div>
    );
  } else {
    body = (
      <form onSubmit={ev => { void e.send(ev); }} noValidate className="flex flex-col gap-4" data-entry-state="form">
        {displayBlocks('before')}
        {e.displayBlocks.length === 0 && hasInfo ? infoLists : null}
        {pickLehrkraft()}
        {e.tried ? <FieldErrorSummary forms={[e.form]} /> : null}
        {fieldGrid(e.fields)}
        {displayBlocks('after')}
        {e.submit.error ? <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{e.submit.error.message}</p> : null}
        <div>
          <Button type="submit" disabled={e.submit.submitting} className="min-h-11 w-full sm:w-auto" data-journey-confirm="">
            {e.submit.submitting ? tx('Wird gesendet …') : tx('Probestunde buchen')}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <PublicShell title={page.heading} description={page.lead || undefined}>
      {body}
    </PublicShell>
  );
}
