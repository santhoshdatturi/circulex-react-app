import { useQuery } from "@tanstack/react-query";
import { RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { formatDuration, formatTokens, formatUsd, getSafeErrorMessage } from "@/lib/format";

export function CircularUsagePanel({ circularId }: { circularId: string }) {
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
  });

  return (
    <Card className="rounded-xl shadow-none">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="text-sm font-medium">Usage &amp; cost summary</CardTitle>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs"
          disabled={isFetching}
          onClick={() => {
            void refetch();
          }}
        >
          <RefreshCwIcon
            className={`size-3.5 ${isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </Button>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        ) : isError || !usage ? (
          <p className="py-4 text-xs text-destructive">
            {getSafeErrorMessage(error, "Could not load usage summary for this circular.")}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Total cost</p>
              <p className="mt-1 text-lg font-bold tracking-tight tabular-nums">
                {formatUsd(usage.totalCostUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {usage.outstandingCostUsd > 0
                  ? `${formatUsd(usage.outstandingCostUsd)} unpaid`
                  : "All settled"}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Compute</p>
              <p className="mt-1 text-lg font-bold tracking-tight tabular-nums">
                {formatUsd(usage.ec2.computeCostUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {formatDuration(usage.ec2.totalComputeSeconds)} active (
                {formatDuration(usage.ec2.totalBillableSeconds)} billed)
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Storage</p>
              <p className="mt-1 text-lg font-bold tracking-tight tabular-nums">
                {formatUsd(usage.ec2.ebsCostUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                Settled: {formatUsd(usage.settledCostUsd)}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">AI usage</p>
              <p className="mt-1 text-lg font-bold tracking-tight tabular-nums">
                {formatUsd(usage.ai.totalAiCostUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {formatTokens(usage.ai.totalTokens)} tokens
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
