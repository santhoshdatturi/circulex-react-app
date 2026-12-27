import { useQuery } from "@tanstack/react-query";
import { ReceiptIcon } from "lucide-react";
import { SectionHeader, SectionRefreshButton } from "@/components/circular-section";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { formatDuration, formatTokens, formatUsd, getSafeErrorMessage } from "@/lib/format";
import { type CircularStatus, isActiveCircularStatus } from "@/lib/validations/circular";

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

  const metrics = usage
    ? [
        {
          label: "Total cost",
          value: formatUsd(usage.totalCostUsd),
          detail:
            usage.outstandingCostUsd > 0
              ? `${formatUsd(usage.outstandingCostUsd)} unpaid`
              : "All settled",
        },
        {
          label: "Compute",
          value: formatUsd(usage.ec2.computeCostUsd),
          detail: `${formatDuration(usage.ec2.totalComputeSeconds)} active (${formatDuration(usage.ec2.totalBillableSeconds)} billed)`,
        },
        {
          label: "Storage",
          value: formatUsd(usage.ec2.ebsCostUsd),
          detail: `Settled: ${formatUsd(usage.settledCostUsd)}`,
        },
        {
          label: "AI usage",
          value: formatUsd(usage.ai.totalAiCostUsd),
          detail: `${formatTokens(usage.ai.totalTokens)} tokens`,
        },
      ]
    : [];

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
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-xl border border-border bg-card p-4">
              <p className="text-[11px] font-medium text-muted-foreground">{metric.label}</p>
              <p className="mt-1 text-lg font-bold tracking-tight tabular-nums">{metric.value}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {metric.detail}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
