import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/design-system/components/ui/table";
import Link from "next/link";
import { PageHeader } from "@/components/app-shell/page-header";
import { PageSection } from "@/components/app-shell/page-section";
import { DailyChart } from "../_components/daily-chart";
import { LIST_TABLE, LIST_WRAP, Quiet } from "../_components/list";
import { formatNumber } from "../_lib/format";
import { requireAdmin } from "../_lib/guard";
import { adminMetadata } from "../_lib/metadata";
import { getAiUsageStats } from "../_lib/queries";

export const generateMetadata = adminMetadata("Admin · AI Usage");

export default async function AdminAiUsagePage() {
  await requireAdmin();
  const { series, topUsers, byModel } = await getAiUsageStats();
  const total = series.reduce((sum, point) => sum + point.count, 0);

  return (
    <div>
      <PageHeader
        title="AI Usage"
        description={`${formatNumber(total)} generations in the last 30 days (UTC).`}
      />

      <div className="grid gap-10 lg:grid-cols-2">
        <PageSection title="Top users" description="Last 30 days">
          {topUsers.length === 0 ? (
            <Quiet>No usage</Quiet>
          ) : (
            <div className={LIST_WRAP}>
              <Table className={LIST_TABLE}>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead className="text-end">Generations</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topUsers.map((row) => (
                    <TableRow key={row.userId}>
                      <TableCell data-primary="">
                        <Link
                          className="hover:underline"
                          href={`/admin/users/${encodeURIComponent(row.userId)}`}
                        >
                          {row.email}
                        </Link>
                      </TableCell>
                      <TableCell
                        className="text-end tabular-nums"
                        data-label="Generations"
                      >
                        {formatNumber(row.total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </PageSection>

        <PageSection title="By model" description="Last 30 days">
          {byModel.length === 0 ? (
            <Quiet>No usage</Quiet>
          ) : (
            <div className={LIST_WRAP}>
              <Table className={LIST_TABLE}>
                <TableHeader>
                  <TableRow>
                    <TableHead>Model</TableHead>
                    <TableHead className="text-end">Requests</TableHead>
                    <TableHead className="text-end">Prompt tokens</TableHead>
                    <TableHead className="text-end">
                      Completion tokens
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byModel.map((row) => (
                    <TableRow key={row.modelId}>
                      <TableCell data-primary="">{row.modelId}</TableCell>
                      <TableCell
                        className="text-end tabular-nums"
                        data-label="Requests"
                      >
                        {formatNumber(row.total)}
                      </TableCell>
                      <TableCell
                        className="text-end tabular-nums"
                        data-label="Prompt tokens"
                      >
                        {formatNumber(row.promptTokens)}
                      </TableCell>
                      <TableCell
                        className="text-end tabular-nums"
                        data-label="Completion tokens"
                      >
                        {formatNumber(row.completionTokens)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </PageSection>
      </div>

      <div className="qd-chart mt-10">
        <PageSection title="Generations per day">
          <DailyChart data={series} label="Generations" />
        </PageSection>
      </div>
    </div>
  );
}
