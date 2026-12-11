import { Button } from "@repo/design-system/components/ui/button";
import { LoadingRegion } from "@/app/(app)/dashboard/_components/loading-skeletons";
import { SettingsTag } from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { SettingsHeader } from "@/app/(app)/settings/components/settings-header";
import { AuditLogView } from "@/ee/audit-log/audit-log-view";
import {
  AUDIT_EXPORT_MAX_ROWS,
  AUDIT_RETENTION_DAYS,
} from "@/ee/audit-log/limits";
import { sampleAuditEvents } from "@/ee/audit-log/samples";
import { PLAN_NAMES } from "@/lib/pricing";
import { SAMPLE_PEOPLE } from "../_components/loading-samples";

/**
 * The audit log's skeleton: the page's own parts
 * (ee/audit-log/settings-page.tsx) as an owner on Business sees them,
 * drawn as bars: the header, the filters and ten everyday events. No more
 * to load, so the sample's list never asks for a next page.
 */
export default function AuditLogLoading() {
  return (
    <LoadingRegion className="space-y-0">
      <SettingsHeader
        description="Who changed what in this workspace, and when."
        title="Audit log"
      >
        <SettingsTag tone="blue">{PLAN_NAMES.business}</SettingsTag>
        <Button className="max-sm:h-10" size="sm" variant="outline">
          Docs
        </Button>
      </SettingsHeader>
      <AuditLogView
        actors={SAMPLE_PEOPLE.map(({ id, name }) => ({ id, label: name }))}
        basePath="/dashboard/sample/settings/audit-log"
        exportHref="/dashboard/sample/settings/audit-log/export"
        exportLimit={AUDIT_EXPORT_MAX_ROWS}
        filter={{ actor: null, category: null, from: null, to: null }}
        initial={{ events: sampleAuditEvents(), nextCursor: null }}
        retentionDays={AUDIT_RETENTION_DAYS}
      />
    </LoadingRegion>
  );
}
