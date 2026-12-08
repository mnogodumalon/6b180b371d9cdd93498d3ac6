import { useMemo, useState } from 'react';
import { addMinutes, endOfWeek, format, isSameDay, parseISO, startOfWeek } from 'date-fns';
import { IconAlertTriangle, IconCalendarPlus, IconCheck, IconMusic, IconPlus, IconUsers, IconBeach } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud, type OverlayItem } from '@/components/EntityCrud';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { CalendarWidget, type CalendarEvent, type CalendarView } from '@/components/widgets/CalendarWidget';
import type { EnrichedProbestundenBuchen } from '@/types/enriched';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate, formatDateTime, lookupKey } from '@/lib/formatters';
import { gruss, namen, undoToast, useClock } from '@/lib/polish';
import { countOf } from '@/config/plan';
import { appLabel, dateFnsLocale, tx } from '@/i18n';

const FLOW_HREF = '#/intents/probestunde-buchen-im-buero';
const DAY = 'yyyy-MM-dd';
const MIN = "yyyy-MM-dd'T'HH:mm";

type Filter = 'all' | 'mark' | 'contract';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const {
    lehrkraefte, probestundenzeiten, schulferienUndFeiertage, probestundenBuchen,
    lehrkraefteMap, setProbestundenBuchen, fetchAll,
  } = data;
  const clock = useClock();
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [view, setView] = useState<CalendarView>('week');
  const [cursor, setCursor] = useState<Date>(() => new Date());

  // ONE write path for the next workflow step (hero-free page: list rows + overlay footer)
  const advance = (r: EnrichedProbestundenBuchen): string | void => {
    const f = r.fields;
    const termin = f.termin ? parseISO(f.termin) : null;
    let patch: { stattgefunden?: boolean; vertrag_abgeschlossen?: boolean };
    let msg: string;
    if (!f.stattgefunden) {
      if (termin && termin.getTime() > Date.now()) return tx('Die Probestunde liegt noch in der Zukunft — sie kann erst danach markiert werden.');
      patch = { stattgefunden: true };
      msg = tx`${f.schueler_vorname ?? ''} ${f.schueler_nachname ?? ''} — Probestunde als stattgefunden markiert`;
    } else if (!f.vertrag_abgeschlossen) {
      patch = { vertrag_abgeschlossen: true };
      msg = tx`${f.schueler_vorname ?? ''} ${f.schueler_nachname ?? ''} — Vertrag abgeschlossen`;
    } else {
      return tx('Diese Probestunde ist bereits vollständig markiert.');
    }
    const before = { stattgefunden: f.stattgefunden, vertrag_abgeschlossen: f.vertrag_abgeschlossen };
    setProbestundenBuchen(prev => prev.map(x => x.record_id === r.record_id ? { ...x, fields: { ...x.fields, ...patch } } : x));
    LivingAppsService.updateProbestundenBuchenEntry(r.record_id, patch).catch(() => { void fetchAll(); });
    undoToast(msg, () => {
      setProbestundenBuchen(prev => prev.map(x => x.record_id === r.record_id ? { ...x, fields: { ...x.fields, ...before } } : x));
      LivingAppsService.updateProbestundenBuchenEntry(r.record_id, { stattgefunden: before.stattgefunden ?? false, vertrag_abgeschlossen: before.vertrag_abgeschlossen ?? false }).catch(() => { void fetchAll(); });
    });
  };

  const crud = useEntityCrud(data, {
    footer: (top: OverlayItem) => {
      if (top.type !== 'probestundenBuchen') return undefined;
      const f = top.record.fields;
      if (f.stattgefunden && f.vertrag_abgeschlossen) return undefined;
      return {
        label: f.stattgefunden ? tx('Vertrag abgeschlossen') : tx('Hat stattgefunden'),
        onClick: () => advance(top.record),
      };
    },
  });
  const enriched = crud.enriched.probestundenBuchen;

  const nameOf = (r: EnrichedProbestundenBuchen) =>
    `${r.fields.schueler_vorname ?? ''} ${r.fields.schueler_nachname ?? ''}`.trim() || '—';
  const instrOf = (r: EnrichedProbestundenBuchen) => r.fields.instrument?.label ?? '';
  const terminOf = (r: EnrichedProbestundenBuchen) => (r.fields.termin ? parseISO(r.fields.termin) : null);
  const byTermin = (a: EnrichedProbestundenBuchen, b: EnrichedProbestundenBuchen) =>
    (a.fields.termin ?? '').localeCompare(b.fields.termin ?? '');

  const scoped = useMemo(
    () => enriched.filter(r => !teacherId || (r.fields.lehrkraft ?? '').endsWith(teacherId)),
    [enriched, teacherId],
  );

  const nowKey = format(clock, MIN);
  const todayKey = format(clock, DAY);
  const weekFrom = startOfWeek(clock, { weekStartsOn: 1 });
  const weekTo = endOfWeek(clock, { weekStartsOn: 1 });

  const todays = enriched.filter(r => (r.fields.termin ?? '').slice(0, 10) === todayKey).sort(byTermin);
  const thisWeek = enriched.filter(r => {
    const d = terminOf(r);
    return d && d >= weekFrom && d <= weekTo;
  });
  const toMark = enriched.filter(r => r.fields.termin && r.fields.termin < nowKey && !r.fields.stattgefunden).sort(byTermin);
  const noContract = enriched.filter(r => r.fields.stattgefunden && !r.fields.vertrag_abgeschlossen).sort(byTermin).reverse();
  const held = enriched.filter(r => r.fields.stattgefunden);
  const contracts = held.filter(r => r.fields.vertrag_abgeschlossen);
  const quote = held.length ? Math.round((contracts.length / held.length) * 100) : 0;

  const upcomingHolidays = schulferienUndFeiertage
    .filter(h => (h.fields.enddatum ?? h.fields.startdatum ?? '') >= todayKey)
    .sort((a, b) => (a.fields.startdatum ?? '').localeCompare(b.fields.startdatum ?? ''));

  const teachersWithLessons = lehrkraefte
    .filter(l => enriched.some(r => (r.fields.lehrkraft ?? '').endsWith(l.record_id)))
    .sort((a, b) => (a.fields.nachname ?? '').localeCompare(b.fields.nachname ?? ''));

  const events: CalendarEvent[] = scoped.flatMap(r => {
    const start = r.fields.termin?.slice(0, 16);
    if (!start) return [];
    const tone: CalendarEvent['tone'] = r.fields.vertrag_abgeschlossen
      ? 'success'
      : r.fields.stattgefunden ? 'default'
      : start < nowKey ? 'warning' : 'primary';
    return [{
      id: r.record_id,
      start,
      end: format(addMinutes(parseISO(start), 30), MIN),
      title: nameOf(r),
      subtitle: [r.lehrkraftName, instrOf(r)].filter(Boolean).join(' · '),
      tone,
    }];
  });

  // Context line — always names people/things
  let context: string;
  if (todays.length > 0) {
    const open = todays.filter(r => !r.fields.stattgefunden);
    context = tx`Heute: ${namen(todays.map(r => r.fields.schueler_vorname ?? ''), 3)} — erste Probestunde um ${(todays[0].fields.termin ?? '').slice(11, 16)} Uhr bei ${todays[0].lehrkraftName}.`;
    if (open.length === 0) context = tx`Heute ${namen(todays.map(r => r.fields.schueler_vorname ?? ''), 3)} — alles abgehakt.`;
  } else if (toMark.length > 0) {
    context = tx`Heute keine Probestunden — bei ${namen(toMark.map(r => r.fields.schueler_vorname ?? ''), 3)} fehlt noch die Rückmeldung, ob die Stunde stattgefunden hat.`;
  } else {
    const next = enriched.filter(r => (r.fields.termin ?? '') >= nowKey).sort(byTermin)[0];
    context = next
      ? tx`Nächste Probestunde: ${nameOf(next)} bei ${next.lehrkraftName}, ${formatDateTime(next.fields.termin)}.`
      : tx`Noch keine Probestunde gebucht — ${countOf('lehrkraefte', lehrkraefte.length, appLabel('lehrkraefte'))} sind im System.`;
  }

  const openRecord = (id: string) => {
    const r = enriched.find(x => x.record_id === id);
    if (r) crud.probestundenBuchen.openDetail(r);
  };
  const secondOf = (r: EnrichedProbestundenBuchen, word: string, tone: string) => (
    <>
      <span className={`font-medium ${tone}`}>{word}</span>
      <span className="text-muted-foreground"> · {formatDateTime(r.fields.termin)} · {r.lehrkraftName} · {instrOf(r)}</span>
    </>
  );

  const showHero = crud.schulferienUndFeiertage.canWrite && upcomingHolidays.length === 0;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{context}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <a href={FLOW_HREF}><IconCalendarPlus size={16} className="shrink-0" />{tx('Probestunde buchen')}</a>
            </Button>
            {crud.lehrkraefte.canWrite && (
              <Button variant="outline" onClick={() => crud.lehrkraefte.openCreate({})}>
                <IconPlus size={16} className="shrink-0" />{tx('Lehrkraft')}
              </Button>
            )}
            {crud.probestundenzeiten.canWrite && (
              <Button variant="outline" onClick={() => crud.probestundenzeiten.openCreate({})}>
                <IconPlus size={16} className="shrink-0" />{tx('Probestundenzeit')}
              </Button>
            )}
            {crud.schulferienUndFeiertage.canWrite && (
              <Button variant="outline" onClick={() => crud.schulferienUndFeiertage.openCreate({})}>
                <IconPlus size={16} className="shrink-0" />{tx('Ferien / Feiertag')}
              </Button>
            )}
          </div>
        </div>
        {teachersWithLessons.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tx('Lehrkraft')}</span>
            <button
              type="button"
              onClick={() => setTeacherId(null)}
              className={`min-h-9 rounded-full border px-3 text-sm transition-colors ${teacherId === null ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted'}`}
            >
              {tx('Alle')}
            </button>
            {teachersWithLessons.map(l => (
              <button
                key={l.record_id}
                type="button"
                onClick={() => setTeacherId(t => (t === l.record_id ? null : l.record_id))}
                className={`min-h-9 rounded-full border px-3 text-sm transition-colors ${teacherId === l.record_id ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted'}`}
              >
                {`${l.fields.vorname ?? ''} ${l.fields.nachname ?? ''}`.trim()}
              </button>
            ))}
          </div>
        )}
      </div>

      <DashboardGrid
        variant="wide"
        hero={showHero ? (
          <HeroBanner
            tone="warning"
            icon={<IconAlertTriangle size={18} />}
            action={{ label: tx('Ferien eintragen'), onClick: () => crud.schulferienUndFeiertage.openCreate({}) }}
          >
            {tx('Es sind keine kommenden Ferien oder Feiertage eingetragen — ohne sie werden Termine an freien Tagen angeboten.')}
          </HeroBanner>
        ) : undefined}
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Heute')}
              value={todays.length}
              icon={<IconMusic size={16} />}
              onClick={() => { if (view === 'day' && isSameDay(cursor, clock)) { setView('week'); } else { setView('day'); setCursor(new Date(clock)); } }}
              active={view === 'day' && isSameDay(cursor, clock)}
            />
            <StatStripItem
              title={tx('Diese Woche')}
              value={thisWeek.length}
              icon={<IconUsers size={16} />}
              onClick={() => { setView('week'); setCursor(new Date(clock)); }}
              active={view === 'week' && isSameDay(startOfWeek(cursor, { weekStartsOn: 1 }), weekFrom)}
            />
            <StatStripItem
              title={tx('Vertragsquote')}
              value={held.length ? `${quote} %` : tx('noch offen')}
              icon={<IconCheck size={16} />}
              tone={held.length && quote >= 50 ? 'success' : 'default'}
            />
          </StatStrip>
        }
        primary={
          <CalendarWidget
            events={events}
            view={view}
            onViewChange={setView}
            referenceDate={cursor}
            onCursorChange={setCursor}
            locale={dateFnsLocale()}
            dayStartHour={8}
            dayEndHour={20}
            dragSnapMinutes={30}
            onEventClick={ev => openRecord(ev.id)}
            onEmptyClick={crud.probestundenBuchen.canWrite ? undefined : undefined}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Stattgefunden? Noch nicht markiert')}
              icon={<IconCheck size={14} />}
              items={toMark.map(r => ({
                id: r.record_id,
                title: nameOf(r),
                secondLine: secondOf(r, tx('Vergangen'), 'text-amber-600'),
                action: { label: tx('✓ Hat stattgefunden'), onClick: () => { advance(r); } },
              }))}
              onItemClick={openRecord}
              empty={{ text: tx('Alle vergangenen Probestunden sind markiert.') }}
            />
            <WorkList
              title={tx('Stattgefunden, aber ohne Vertrag')}
              icon={<IconUsers size={14} />}
              items={noContract.map(r => ({
                id: r.record_id,
                title: nameOf(r),
                secondLine: secondOf(r, tx('Kein Vertrag'), 'text-muted-foreground'),
                action: { label: tx('✓ Vertrag'), onClick: () => { advance(r); } },
              }))}
              onItemClick={openRecord}
              empty={{ text: tx('Zu jeder stattgefundenen Probestunde gibt es einen Vertrag oder noch keine.') }}
            />
            <WorkList
              title={appLabel('lehrkraefte')}
              icon={<IconMusic size={14} />}
              items={lehrkraefte.map(l => ({
                id: l.record_id,
                title: `${l.fields.vorname ?? ''} ${l.fields.nachname ?? ''}`.trim(),
                secondLine: (
                  <span className="text-muted-foreground">
                    {(l.fields.instrumente ?? []).map(i => i.label).join(', ') || '—'}
                    {' · '}
                    {countOf('probestundenzeiten', probestundenzeiten.filter(z => (z.fields.lehrkraft ?? '').endsWith(l.record_id)).length, appLabel('probestundenzeiten'))}
                    {l.fields.aktiv === false ? ` · ${tx('inaktiv')}` : ''}
                  </span>
                ),
              }))}
              onItemClick={id => { const l = lehrkraefteMap.get(id); if (l) crud.lehrkraefte.openDetail(l); }}
              empty={{ text: tx('Noch keine Lehrkraft angelegt.'), action: crud.lehrkraefte.canWrite ? { label: tx('Lehrkraft anlegen'), onClick: () => crud.lehrkraefte.openCreate({}) } : undefined }}
            />
            <WorkList
              title={appLabel('schulferien_und_feiertage')}
              icon={<IconBeach size={14} />}
              items={upcomingHolidays.map(h => ({
                id: h.record_id,
                title: h.fields.bezeichnung ?? '—',
                secondLine: (
                  <span className="text-muted-foreground">
                    {formatDate(h.fields.startdatum)}
                    {h.fields.enddatum && h.fields.enddatum !== h.fields.startdatum ? ` – ${formatDate(h.fields.enddatum)}` : ''}
                  </span>
                ),
              }))}
              onItemClick={id => { const h = schulferienUndFeiertage.find(x => x.record_id === id); if (h) crud.schulferienUndFeiertage.openDetail(h); }}
              empty={{ text: tx('Keine kommenden Ferien oder Feiertage eingetragen.'), action: crud.schulferienUndFeiertage.canWrite ? { label: tx('Ferien eintragen'), onClick: () => crud.schulferienUndFeiertage.openCreate({}) } : undefined }}
            />
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
