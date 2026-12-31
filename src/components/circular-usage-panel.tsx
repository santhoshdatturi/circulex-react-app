import { useQuery } from "@tanstack/react-query";
import { BotIcon, ReceiptIcon } from "lucide-react";
import { SectionHeader, SectionRefreshButton } from "@/components/circular-section";
import { Badge } from "@/components/ui/badge";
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
import { formatDuration, formatTokens, formatUsd, getSafeErrorMessage } from "@/lib/format";
import { type CircularStatus, isActiveCircularStatus } from "@/lib/validations/circular";
import type { CircularUsage } from "@/lib/validations/usage";

const AGENT_STAGE_LABELS: Record<string, string> = {
  interpreter: "Interpreter",
  policy_mapper: "Policy Mapper",
  change_presenter: "Change Presenter",
  coding_goose: "Coding Agent",
  supervisor: "Supervisor",
};

function formatAgentStage(stage: string): string {
  const mapped = Object.hasOwn(AGENT_STAGE_LABELS, stage) ? AGENT_STAGE_LABELS[stage] : undefined;
  if (mapped) {
    return mapped;
  }
  return stage
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function CircularUsageBreakdownContent({ usage }: { usage: CircularUsage }) {
  const metrics = [
    {
      label: "Total cost",
      value: formatUsd(usage.totalCostUsd),
      detail:
        usage.outstandingCostUsd > 0
          ? `${formatUsd(usage.outstandingCostUsd)} unpaid • ${formatUsd(usage.settledCostUsd)} settled`
          : `Settled: ${formatUsd(usage.settledCostUsd)}`,
    },
    {
      label: "Compute",
      value: formatUsd(usage.ec2.computeCostUsd),
      detail: `${formatDuration(usage.ec2.totalComputeSeconds)} active (${formatDuration(usage.ec2.totalBillableSeconds)} billed)`,
    },
    {
      label: "Storage & EC2",
      value: formatUsd(usage.ec2.ebsCostUsd),
      detail: `Total EC2: ${formatUsd(usage.ec2.totalEc2CostUsd)}`,
    },
    {
      label: "AI usage",
      value: formatUsd(usage.ai.totalAiCostUsd),
      detail: `${usage.ai.totalCalls} calls • ${formatTokens(usage.ai.totalTokens)} tokens`,
      subdetail: `${formatTokens(usage.ai.totalInputTokens)} in / ${formatTokens(usage.ai.totalOutputTokens)} out / ${formatTokens(usage.ai.totalCachedInputTokens)} cached`,
    },
  ];

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-[11px] font-medium text-muted-foreground">{metric.label}</p>
            <p className="mt-1 text-lg font-bold tracking-tight tabular-nums">{metric.value}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">{metric.detail}</p>
            {"subdetail" in metric && metric.subdetail ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {metric.subdetail}
              </p>
            ) : null}
          </div>
        ))}
      </div>

      {usage.agents.length > 0 ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="AI usage breakdown by agent"
          className="overflow-x-auto rounded-xl border border-border bg-card"
        >
          <Table>
            <TableCaption className="sr-only">
              Per-agent AI calls, input/output/cached tokens, models, and estimated costs for this
              circular
            </TableCaption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col" className="h-9 text-xs">
                  Agent
                </TableHead>
                <TableHead scope="col" className="h-9 text-right text-xs">
                  Calls
                </TableHead>
                <TableHead scope="col" className="h-9 text-right text-xs">
                  Input
                </TableHead>
                <TableHead scope="col" className="h-9 text-right text-xs">
                  Output
                </TableHead>
                <TableHead scope="col" className="h-9 text-right text-xs">
                  Cached
                </TableHead>
                <TableHead scope="col" className="h-9 text-right text-xs">
                  Total tokens
                </TableHead>
                <TableHead scope="col" className="h-9 text-right text-xs">
                  Cost
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="[&_tr:last-child]:border-b-0">
              {usage.agents.map((agent) => (
                <TableRow key={agent.stage}>
                  <TableCell className="py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <BotIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      <span className="text-xs font-medium text-foreground">
                        {formatAgentStage(agent.stage)}
                      </span>
                      {agent.modelsUsed.map((modelId) => (
                        <Badge
                          key={modelId}
                          variant="secondary"
                          className="rounded-md font-mono text-[10px] font-normal"
                        >
                          {modelId}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs tabular-nums text-muted-foreground">
                    {agent.calls}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs tabular-nums text-muted-foreground">
                    {formatTokens(agent.inputTokens)}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs tabular-nums text-muted-foreground">
                    {formatTokens(agent.outputTokens)}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs tabular-nums text-muted-foreground">
                    {formatTokens(agent.cachedInputTokens)}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs tabular-nums text-muted-foreground">
                    {formatTokens(agent.totalTokens)}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs font-medium tabular-nums">
                    {formatUsd(agent.estimatedCostUsd)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}

export function CircularUsagePanel({
  circularId,
  circularStatus,
  liveStage,
}: {
  circularId: string;
  circularStatus?: CircularStatus;
  liveStage?: string | null;
}) {
  const api = useApi();

  const {
    data: usage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["circulars", "usage", circularId],
    queryFn: () => api.getCircularUsage(circularId),
    enabled: Boolean(circularId),
    refetchInterval: () => {
      if (Boolean(liveStage) || (circularStatus && isActiveCircularStatus(circularStatus))) {
        return 10_000;
      }
      return false;
    },
  });

  return (
    <section aria-labelledby="usage-summary-heading" className="grid gap-2.5">
      <SectionHeader
        id="usage-summary-heading"
        icon={ReceiptIcon}
        title="Usage & cost summary"
        action={<SectionRefreshButton isFetching={isFetching} onRefresh={() => void refetch()} />}
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-xl border border-border" />
          ))}
        </div>
      ) : isError || !usage ? (
        <Card className="rounded-xl shadow-none">
          <CardContent className="py-6 text-center text-xs text-destructive">
            {getSafeErrorMessage(error, "Could not load usage summary for this circular.")}
          </CardContent>
        </Card>
      ) : (
        <CircularUsageBreakdownContent usage={usage} />
      )}
    </section>
  );
}
