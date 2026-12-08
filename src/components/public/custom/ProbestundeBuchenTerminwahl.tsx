// block-brief: 74bd4ffc9b12
import type { FieldBlockContract } from '@/lib/journey/usePublicEntry';
import { IconCheck, IconBan } from '@tabler/icons-react';

const DATE_RE = /(\d{4})-(\d{2})-(\d{2})/;
const DE_DATE_RE = /(\d{1,2})\.(\d{1,2})\.(\d{2,4})?/;
const TIME_RE = /(\d{1,2})[:.](\d{2})(?!\d)/;

interface Slot {
  key: string;
  label: string;
  day: string;
  dayLabel: string;
  time: string;
}

function parseSlot(key: string, label: string): Slot {
  const src = `${key} ${label}`;
  let day = '';
  let dayLabel = '';
  const iso = DATE_RE.exec(src);
  if (iso) {
    day = `${iso[1]}-${iso[2]}-${iso[3]}`;
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    dayLabel = d.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  } else {
    const de = DE_DATE_RE.exec(label);
    if (de) {
      day = `${de[3] ?? ''}-${de[2].padStart(2, '0')}-${de[1].padStart(2, '0')}`;
      dayLabel = de[0];
    }
  }
  const t = TIME_RE.exec(iso ? src.replace(DATE_RE, '') : label.replace(DE_DATE_RE, ''));
  const time = t ? `${t[1].padStart(2, '0')}:${t[2]}` : label;
  return { key, label, day, dayLabel, time };
}

export default function ProbestundeBuchenTerminwahl(props: FieldBlockContract) {
  const { id, options, value, rejected, locked, onChange } = props;
  const rejectedValues = new Set(rejected.map((r) => r.value));
  const reasonOf = (k: string) => rejected.find((r) => r.value === k)?.reason;

  const slots = options.map((o) => parseSlot(o.key, o.label));
  const groups: Array<{ day: string; dayLabel: string; slots: Slot[] }> = [];
  for (const s of slots) {
    let g = groups.find((x) => x.day === s.day);
    if (!g) {
      g = { day: s.day, dayLabel: s.dayLabel, slots: [] };
      groups.push(g);
    }
    g.slots.push(s);
  }
  groups.sort((a, b) => a.day.localeCompare(b.day));
  for (const g of groups) g.slots.sort((a, b) => a.time.localeCompare(b.time));

  if (options.length === 0) {
    return (
      <div id={id} className="rounded-md border border-border bg-muted p-4 text-sm text-muted-foreground">
        Keine freien Termine in den nächsten Wochen. Bitte wählen Sie eine andere Lehrkraft.
      </div>
    );
  }

  return (
    <div id={id} className="w-full space-y-3" role="group" aria-label="Terminübersicht">
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm border border-border bg-background" /> frei
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm bg-primary" /> gewählt
        </span>
        <span className="inline-flex items-center gap-1">
          <IconBan size={12} /> nicht verfügbar (vergeben, Ferien oder außerhalb der Frist)
        </span>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-0 space-y-2">
          {groups.map((g) => (
            <div key={g.day || 'x'} className="flex flex-wrap items-center gap-2 border-b border-border pb-2">
              {g.dayLabel && <div className="w-44 shrink-0 text-sm font-medium">{g.dayLabel}</div>}
              <div className="flex flex-wrap gap-2">
                {g.slots.map((s) => {
                  const chosen = value === s.key;
                  const refused = rejectedValues.has(s.key);
                  const reason = reasonOf(s.key);
                  return (
                    <button
                      key={s.key}
                      type="button"
                      data-block-value={JSON.stringify(s.key)}
                      {...(chosen ? { 'data-block-chosen': '' } : {})}
                      {...(refused ? { 'data-block-rejected': '' } : {})}
                      aria-pressed={chosen}
                      aria-label={s.label}
                      title={reason}
                      disabled={locked}
                      onClick={() => onChange(s.key)}
                      className={[
                        'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-md border px-3 text-sm',
                        chosen
                          ? 'border-primary bg-primary text-primary-foreground'
                          : refused
                            ? 'border-dashed border-border bg-muted text-muted-foreground line-through'
                            : 'border-border bg-background hover:bg-muted',
                        locked ? 'cursor-not-allowed opacity-60' : '',
                      ].join(' ')}
                    >
                      {chosen && <IconCheck size={16} />}
                      {refused && !chosen && <IconBan size={14} />}
                      {s.time}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      {rejected.length > 0 && (
        <p className="text-sm text-muted-foreground" role="status">
          {rejected[rejected.length - 1].reason}
        </p>
      )}
    </div>
  );
}
