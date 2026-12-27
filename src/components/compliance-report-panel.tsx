import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  CircleAlertIcon,
  FileSearchIcon,
  FileTextIcon,
  InfoIcon,
  Loader2Icon,
  ScaleIcon,
  SendIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import {
  SectionEmptyCard,
  SectionHeader,
  SectionRefreshButton,
} from "@/components/circular-section";
import {
  ParameterProposalDialog,
  type ProposalDialogMode,
} from "@/components/parameter-proposal-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useApi } from "@/hooks/use-api";
import { useTeamRole } from "@/hooks/use-team-role";
import {
  type CircularStatus,
  type ObligationMapping,
  type ParameterProposal,
  isActiveCircularStatus,
} from "@/lib/validations/circular";

const SCOPE_LABELS: Record<string, string> = {
  db_only: "Database parameter",
  maker_checker_db: "Database parameter",
  code_and_db: "Code & database",
  code_only: "Code rule",
};

const REPORT_POLLABLE_POST_PROCESSING = new Set<CircularStatus>([
  "pr_open",
  "awaiting_review",
  "partially_merged",
]);

function isReportPendingStatus(status?: CircularStatus): boolean {
  return (
    status !== undefined &&
    (isActiveCircularStatus(status) || REPORT_POLLABLE_POST_PROCESSING.has(status))
  );
}

function ReportSkeleton() {
  return (
    <div className="grid gap-7">
      <div className="grid gap-2.5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40 rounded-md" />
          <Skeleton className="h-7 w-20 rounded-md" />
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <Skeleton className="h-4 w-full rounded-sm" />
          <Skeleton className="h-4 w-4/5 rounded-sm" />
          <div className="flex gap-1.5 pt-1">
            <Skeleton className="h-5 w-14 rounded-md" />
            <Skeleton className="h-5 w-14 rounded-md" />
          </div>
        </div>
      </div>

      <div className="grid gap-2.5">
        <Skeleton className="h-5 w-48 rounded-md" />
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="grid grid-cols-4 gap-4 border-b border-border px-4 py-2.5">
            <Skeleton className="h-3.5 w-14 rounded-sm" />
            <Skeleton className="h-3.5 w-32 rounded-sm" />
            <Skeleton className="h-3.5 w-28 rounded-sm" />
            <Skeleton className="h-3.5 w-28 rounded-sm" />
          </div>
          <div className="divide-y divide-border">
            {[0, 1].map((row) => (
              <div key={row} className="grid grid-cols-4 gap-4 px-4 py-3.5">
                <Skeleton className="h-4 w-10 rounded-sm" />
                <Skeleton className="h-4 w-40 rounded-sm" />
                <Skeleton className="h-4 w-44 rounded-sm" />
                <Skeleton className="h-4 w-44 rounded-sm" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ObligationMappingsSection({ mappings }: { mappings: ObligationMapping[] }) {
  return (
    <section aria-labelledby="obligation-mappings-heading" className="grid gap-2.5">
      <SectionHeader
        id="obligation-mappings-heading"
        icon={ScaleIcon}
        title="Obligation & policy mappings"
        badge={
          <Badge variant="outline" className="rounded-md text-[11px] tabular-nums">
            {mappings.length}
          </Badge>
        }
      />

      {mappings.length === 0 ? (
        <SectionEmptyCard
          icon={<ScaleIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
          title="No policy mappings recorded"
          description="No regulatory obligation-to-policy mappings were included in this report."
        />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Obligation mappings table"
          className="overflow-x-auto rounded-xl border border-border bg-card"
        >
          <Table>
            <TableCaption className="sr-only">
              Regulatory clauses mapped to bank policies and required changes
            </TableCaption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col" className="h-9 px-4 text-xs">
                  Clause
                </TableHead>
                <TableHead scope="col" className="h-9 px-4 text-xs">
                  Bank policy &amp; source
                </TableHead>
                <TableHead scope="col" className="h-9 px-4 text-xs">
                  Current baseline
                </TableHead>
                <TableHead scope="col" className="h-9 px-4 text-xs">
                  Required change
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mappings.map((mapping, idx) => (
                <TableRow key={`${mapping.clauseId}-${mapping.bankPolicyRef}-${idx}`}>
                  <TableCell className="px-4 py-3 align-top font-mono text-xs font-medium whitespace-nowrap">
                    {mapping.clauseId}
                  </TableCell>
                  <TableCell className="px-4 py-3 align-top text-xs">
                    <div className="font-medium text-foreground">{mapping.bankPolicyRef}</div>
                    {mapping.mcpSource ? (
                      <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {mapping.mcpSource}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="px-4 py-3 align-top text-xs leading-relaxed text-muted-foreground">
                    {mapping.currentRuleSummary}
                  </TableCell>
                  <TableCell className="px-4 py-3 align-top text-xs leading-relaxed text-foreground">
                    {mapping.requiredChange}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

export function ComplianceReportPanel({
  circularId,
  circularStatus,
}: {
  circularId: string;
  circularStatus?: CircularStatus;
}) {
  const api = useApi();
  const { canEditCirculars, canReviewProposals } = useTeamRole();
  const [dialogState, setDialogState] = useState<{
    proposal: ParameterProposal;
    mode: ProposalDialogMode;
  } | null>(null);

  const {
    data: report,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["circulars", "report", circularId],
    queryFn: () => api.getCircularReport(circularId),
    enabled: Boolean(circularId),
    refetchInterval: (query) => {
      if (query.state.data?.reportAvailable) {
        return false;
      }
      if (circularStatus && REPORT_POLLABLE_POST_PROCESSING.has(circularStatus)) {
        return 3_000;
      }
      return false;
    },
  });

  if (isLoading) {
    return <ReportSkeleton />;
  }

  if (isError || !report || !report.reportAvailable) {
    const waitingForReport = isReportPendingStatus(circularStatus);
    const isFailed = circularStatus === "failed";

    return (
      <section aria-labelledby="compliance-report-empty-heading" className="grid gap-2.5">
        <SectionHeader
          id="compliance-report-empty-heading"
          icon={FileTextIcon}
          title="Compliance report"
        />

        <SectionEmptyCard
          iconBoxClassName="size-10"
          contentClassName="gap-3 py-6"
          icon={
            waitingForReport ? (
              <Loader2Icon className="size-4 animate-spin text-primary" aria-hidden="true" />
            ) : isFailed ? (
              <CircleAlertIcon className="size-4 text-destructive" aria-hidden="true" />
            ) : (
              <FileSearchIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            )
          }
          title={
            waitingForReport
              ? "Processing"
              : isFailed
                ? "Compliance report unavailable"
                : "No compliance report yet"
          }
          description={
            waitingForReport
              ? "Compliance analysis, policy mappings, and DB parameter proposals will appear here once processing completes."
              : isFailed
                ? "Processing stopped before a compliance report was saved. Use Retry to run processing again."
                : "Compliance analysis, policy mappings, and DB parameter proposals will appear here once processing completes."
          }
        />
      </section>
    );
  }

  const hasSummarySection =
    Boolean(report.summary) || Boolean(report.impactAnalysis) || report.clauseReferences.length > 0;

  return (
    <>
      {hasSummarySection ? (
        <section aria-labelledby="compliance-summary-heading" className="grid gap-2.5">
          <SectionHeader
            id="compliance-summary-heading"
            icon={FileTextIcon}
            title="Compliance summary"
            badge={
              <Badge variant="outline" className="rounded-md text-[11px]">
                {SCOPE_LABELS[report.changeScope] ?? report.changeScope}
              </Badge>
            }
            action={
              <SectionRefreshButton isFetching={isFetching} onRefresh={() => void refetch()} />
            }
          />

          <Card size="sm" className="rounded-xl shadow-none">
            <CardContent className="grid gap-3.5">
              {report.summary ? (
                <p className="text-sm leading-relaxed text-foreground">{report.summary}</p>
              ) : null}

              {report.clauseReferences.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
                    Clauses
                  </span>
                  {report.clauseReferences.map((clauseId) => (
                    <Badge
                      key={clauseId}
                      variant="secondary"
                      className="rounded-md font-mono text-[11px]"
                    >
                      {clauseId}
                    </Badge>
                  ))}
                </div>
              ) : null}

              {report.impactAnalysis ? (
                <div className="space-y-1.5 border-t border-border pt-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
                    Impact assessment
                  </p>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                    {report.impactAnalysis}
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </section>
      ) : null}

      <ObligationMappingsSection mappings={report.obligationMappings} />

      <section aria-labelledby="parameter-proposals-heading" className="grid gap-2.5">
        <SectionHeader
          id="parameter-proposals-heading"
          icon={SlidersHorizontalIcon}
          title="DB parameter proposals"
          badge={
            <Badge variant="outline" className="rounded-md text-[11px] tabular-nums">
              {report.parameterProposals.length}
            </Badge>
          }
          subtitle="Submitted by analysts and approved by reviewers for authorized banking database updates."
        />

        {report.parameterProposals.length === 0 ? (
          <SectionEmptyCard
            icon={<CheckCircle2Icon className="size-4 text-muted-foreground" aria-hidden="true" />}
            title="No database parameter changes required"
            description={
              report.changeScope === "code_only"
                ? "All obligations for this circular are addressed in repository code pull requests."
                : "No configurable database parameters were flagged during policy mapping."
            }
          />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Parameter proposals table"
            className="overflow-x-auto rounded-xl border border-border bg-card"
          >
            <Table>
              <TableCaption className="sr-only">DB parameter change proposals</TableCaption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className="h-9 px-4 text-xs">
                    Policy and key
                  </TableHead>
                  <TableHead scope="col" className="h-9 px-4 text-xs">
                    System or table
                  </TableHead>
                  <TableHead scope="col" className="h-9 px-4 text-xs">
                    Value change
                  </TableHead>
                  <TableHead scope="col" className="h-9 px-4 text-xs">
                    Status
                  </TableHead>
                  <TableHead scope="col" className="h-9 px-4 text-right text-xs">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.parameterProposals.map((proposal) => {
                  const unitSuffix = proposal.unit ? ` ${proposal.unit}` : "";
                  const provenance = [
                    proposal.clauseId ? `Clause ${proposal.clauseId}` : "",
                    proposal.bankPolicyRef || proposal.policyId,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <TableRow key={proposal.proposalId}>
                      <TableCell className="px-4 py-3 align-top">
                        <div className="font-mono text-xs font-medium text-foreground">
                          {proposal.parameterKey}
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground">{provenance}</div>
                      </TableCell>
                      <TableCell className="px-4 py-3 align-top font-mono text-[11px] text-muted-foreground">
                        {proposal.serviceOrTable || "General config"}
                      </TableCell>
                      <TableCell className="px-4 py-3 align-top text-xs tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-muted-foreground">
                            {`${proposal.currentValue}${unitSuffix}`}
                          </span>
                          <ArrowRightIcon
                            className="size-3 shrink-0 text-muted-foreground/70"
                            aria-hidden="true"
                          />
                          <span className="font-semibold text-foreground">
                            {`${proposal.proposedValue}${unitSuffix}`}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3 align-top">
                        <StatusBadge status={proposal.status} />
                      </TableCell>
                      <TableCell className="px-4 py-3 text-right align-top">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {canEditCirculars &&
                          (proposal.status === "pending_submission" ||
                            proposal.status === "rejected") ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDialogState({ proposal, mode: "submit" })}
                            >
                              <SendIcon className="size-3" aria-hidden="true" />
                              <span>Submit</span>
                            </Button>
                          ) : null}
                          {canReviewProposals && proposal.status === "pending_review" ? (
                            <>
                              <Button
                                size="sm"
                                onClick={() => setDialogState({ proposal, mode: "approve" })}
                              >
                                <CheckIcon className="size-3" aria-hidden="true" />
                                <span>Approve</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setDialogState({ proposal, mode: "reject" })}
                              >
                                <XIcon className="size-3" aria-hidden="true" />
                                <span>Reject</span>
                              </Button>
                            </>
                          ) : null}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="px-2 text-xs text-muted-foreground hover:text-foreground"
                            aria-label={`Inspect ${proposal.parameterKey} details`}
                            onClick={() => setDialogState({ proposal, mode: "details" })}
                          >
                            <InfoIcon className="size-3.5" aria-hidden="true" />
                            <span>Details</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <ParameterProposalDialog
        circularId={circularId}
        proposal={dialogState?.proposal ?? null}
        mode={dialogState?.mode ?? "details"}
        onClose={() => setDialogState(null)}
      />
    </>
  );
}
