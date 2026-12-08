import type { Probestundenzeiten, Lehrkraefte } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface ProbestundenzeitenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Probestundenzeiten;
  /** N:1-Ziel „Lehrkraefte": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  lehrkraefteList: Lehrkraefte[];
  /** Klick auf die Lehrkraefte-Relation → overlay.push auf dessen Detail. */
  onOpenLehrkraefte?: (record: Lehrkraefte) => void;
}

export function ProbestundenzeitenDetails({
  record,
  lehrkraefteList,
  onOpenLehrkraefte,
}: ProbestundenzeitenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const lehrkraftTarget = lehrkraefteList.find(r => r.record_id === extractRecordId(record.fields.lehrkraft));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('probestundenzeiten', 'wochentag')} value={record.fields.wochentag} format="pill" />
        <RecordField label={fieldLabel('probestundenzeiten', 'startzeit')} value={record.fields.startzeit} format="text" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('probestundenzeiten', 'lehrkraft')}
          name={lehrkraftTarget ? (displayNameOf('lehrkraefte', lehrkraftTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[lehrkraftTarget?.fields.email].filter(Boolean).join(' · ') || undefined}
          onClick={lehrkraftTarget && onOpenLehrkraefte ? () => onOpenLehrkraefte!(lehrkraftTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.PROBESTUNDENZEITEN} recordId={record.record_id} readOnly={!perms.canWrite('probestundenzeiten')} />
    </>
  );
}
