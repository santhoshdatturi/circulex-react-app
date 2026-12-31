import { Fragment, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BotIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  CpuIcon,
  HardDriveIcon,
  Loader2Icon,
  ReceiptIcon,
  SearchIcon,
  SparklesIcon,
} from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { CircularUsageBreakdownContent } from "@/components/circular-usage-panel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/hooks/use-api";
import { useTeamRole } from "@/hooks/use-team-role";
import { formatTokens, formatUsd, getSafeErrorMessage } from "@/lib/format";

type CircularBillingFilter = "all" | "outstanding" | "deleted";

function subtractUsd(total: number, part: number): number {
  return Math.max(0, Math.round((total - part) * 1_000_000) / 1_000_000);
}

function ExpandedCircularUsage({ circularId }: { circularId: string }) {
  const api = useApi();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["circulars", "usage", circularId],
    queryFn: () => api.getCircularUsage(circularId),
    enabled: Boolean(circularId),
  });

  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-xl border border-border" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <p className="py-3 text-center text-xs text-destructive">
        {getSafeErrorMessage(error, "Could not load detailed circular usage.")}
      </p>
    );
  }

  return <CircularUsageBreakdownContent usage={data} />;
}

export function UsagePage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { isAdmin } = useTeamRole();

  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<CircularBillingFilter>("all");
  const [settleOpen, setSettleOpen] = useState(false);
  const [expandedCircularId, setExpandedCircularId] = useState<string | null>(null);

  const {
    data: summary,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["usage", "summary"],
    queryFn: () => api.getTeamUsageSummary(),
  });

  const settleMutation = useMutation({
    mutationFn: () => api.settleTeamBills(),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["usage"] });
      setSettleOpen(false);
      const a2aSuffix =
        result.settledA2aEvents > 0 ? ` (including ${result.settledA2aEvents} A2A)` : "";
      const remainingSuffix =
        result.remainingOutstandingCostUsd > 0
          ? ` Remaining outstanding: ${formatUsd(result.remainingOutstandingCostUsd)}.`
          : "";
      toast.success(
        `Settled ${formatUsd(result.settledAmountUsd)} across ${result.settledIntervals} compute intervals, ${result.settledSandboxes} sandboxes, and ${result.settledAiEvents} AI events${a2aSuffix}.${remainingSuffix}`,
      );
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to settle team bills."));
    },
  });

  const filteredCirculars = useMemo(() => {
    if (!summary) {
      return [];
    }
    const q = searchQuery.trim().toLowerCase();
    return summary.circulars.filter((item) => {
      if (filter === "outstanding" && item.outstandingCostUsd <= 0) {
        return false;
      }
      if (filter === "deleted" && !item.circularDeleted) {
        return false;
      }
      if (!q) {
        return true;
      }
      const title = (item.circularTitle ?? "").toLowerCase();
      return title.includes(q) || item.circularId.toLowerCase().includes(q);
    });
  }, [summary, searchQuery, filter]);

  const ec2TotalCost = summary ? summary.ec2ComputeCostUsd + summary.ebsCostUsd : 0;
  const circularAiCost = summary ? subtractUsd(summary.aiCostUsd, summary.a2aAiCostUsd) : 0;
  const circularTokens = summary ? Math.max(0, summary.totalTokens - summary.a2aTokens) : 0;
  const hasA2aUsage = Boolean(summary && (summary.a2aAiCostUsd > 0 || summary.a2aTokens > 0));

  return (
    <AppShell
      crumbs={[{ label: "Usage & Billing" }]}
      onRefresh={() => {
        void refetch();
      }}
      isRefreshing={isFetching}
      actions={
        isAdmin && summary?.hasOutstandingBills ? (
          <Button size="sm" onClick={() => setSettleOpen(true)}>
            <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
            <span>Settle bills</span>
          </Button>
        ) : null
      }
    >
      <div className="grid gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="font-sans text-xl font-bold tracking-tight">Usage & Billing</h1>
          <p className="text-xs text-muted-foreground">
            Track team-wide EC2 sandbox compute, EBS storage, circular AI, and A2A agent token costs
            across active and retained circulars.
          </p>
        </div>

        {isLoading ? (
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-28 w-full rounded-xl border border-border" />
              ))}
            </div>
            <Skeleton className="h-64 w-full rounded-xl border border-border" />
          </div>
        ) : isError || !summary ? (
          <Card className="rounded-xl shadow-none">
            <CardContent className="py-10 text-center text-xs text-destructive">
              {getSafeErrorMessage(error, "Unable to load team usage summary.")}
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="rounded-xl shadow-none">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Total spend
                  </CardTitle>
                  <ReceiptIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold tracking-tight tabular-nums">
                    {formatUsd(summary.totalCostUsd)}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                    Settled: {formatUsd(summary.settledCostUsd)}
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-xl shadow-none">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Outstanding balance
                  </CardTitle>
                  <Badge
                    variant={summary.hasOutstandingBills ? "default" : "secondary"}
                    className="rounded-md text-[10px]"
                  >
                    {summary.hasOutstandingBills ? "Unsettled" : "Settled"}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold tracking-tight tabular-nums">
                    {formatUsd(summary.outstandingCostUsd)}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {summary.hasOutstandingBills
                      ? isAdmin
                        ? "Ready to settle closed charges"
                        : "Team admin can settle bills"
                      : "No unpaid charges"}
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-xl shadow-none">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    EC2 & EBS storage
                  </CardTitle>
                  <CpuIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold tracking-tight tabular-nums">
                    {formatUsd(ec2TotalCost)}
                  </div>
                  <p className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                    <span>Compute {formatUsd(summary.ec2ComputeCostUsd)}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <HardDriveIcon className="size-3" aria-hidden="true" />
                      EBS {formatUsd(summary.ebsCostUsd)}
                    </span>
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-xl shadow-none">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    AI model usage
                  </CardTitle>
                  <SparklesIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold tracking-tight tabular-nums">
                    {formatUsd(summary.aiCostUsd)}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
                    <span>Circulars {formatUsd(circularAiCost)}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <BotIcon className="size-3" aria-hidden="true" />
                      A2A {formatUsd(summary.a2aAiCostUsd)}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                    {formatTokens(summary.totalTokens)} total tokens ({formatTokens(circularTokens)}{" "}
                    circulars • {formatTokens(summary.a2aTokens)} A2A)
                  </p>
                </CardContent>
              </Card>
            </div>

            {hasA2aUsage ? (
              <Card className="rounded-xl shadow-none">
                <CardContent className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/40">
                      <BotIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-foreground">A2A agent routing</p>
                      <p className="text-[11px] text-muted-foreground">
                        Team-level natural-language routing calls (included in total spend and
                        settlement)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs tabular-nums">
                    <span className="text-muted-foreground">
                      {formatTokens(summary.a2aTokens)} tokens
                    </span>
                    <span className="font-semibold text-foreground">
                      {formatUsd(summary.a2aAiCostUsd)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Tabs
                value={filter}
                onValueChange={(value) => setFilter(value as CircularBillingFilter)}
              >
                <TabsList className="h-9">
                  <TabsTrigger value="all" className="text-xs">
                    All circulars ({summary.circulars.length})
                  </TabsTrigger>
                  <TabsTrigger value="outstanding" className="text-xs">
                    Outstanding
                  </TabsTrigger>
                  <TabsTrigger value="deleted" className="text-xs">
                    Retained deleted
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="relative w-full sm:max-w-xs">
                <SearchIcon
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search circulars..."
                  aria-label="Search circular usage"
                  className="h-9 pl-8 text-xs"
                />
              </div>
            </div>

            {filteredCirculars.length === 0 ? (
              <Card className="rounded-xl shadow-none">
                <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <ReceiptIcon className="size-6 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-medium">No usage records found</p>
                  <p className="max-w-sm text-xs text-muted-foreground">
                    {summary.circulars.length === 0
                      ? "EC2 sandbox and AI usage charges will appear here once circulars are processed."
                      : "No circulars match your current search or filter."}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card className="rounded-xl shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Usage by circular</CardTitle>
                </CardHeader>
                <CardContent>
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Team usage breakdown by circular"
                    className="overflow-x-auto rounded-md border border-border"
                  >
                    <Table>
                      <TableCaption className="sr-only">
                        Team EC2 compute, EBS storage, and AI token costs by circular
                      </TableCaption>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead scope="col" className="h-9 w-8 px-2 text-xs">
                            <span className="sr-only">Expand circular breakdown</span>
                          </TableHead>
                          <TableHead scope="col" className="h-9 text-xs">
                            Circular
                          </TableHead>
                          <TableHead scope="col" className="h-9 text-right text-xs">
                            EC2 compute
                          </TableHead>
                          <TableHead scope="col" className="h-9 text-right text-xs">
                            EBS storage
                          </TableHead>
                          <TableHead scope="col" className="h-9 text-right text-xs">
                            AI cost
                          </TableHead>
                          <TableHead scope="col" className="h-9 text-right text-xs">
                            Tokens
                          </TableHead>
                          <TableHead scope="col" className="h-9 text-right text-xs">
                            Total
                          </TableHead>
                          <TableHead scope="col" className="h-9 text-right text-xs">
                            Settled
                          </TableHead>
                          <TableHead scope="col" className="h-9 text-right text-xs">
                            Outstanding
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="[&_tr:last-child]:border-b [&_tr:last-child]:border-border">
                        {filteredCirculars.map((item) => {
                          const isExpanded = expandedCircularId === item.circularId;
                          return (
                            <Fragment key={item.circularId}>
                              <TableRow>
                                <TableCell className="w-8 px-2 py-2.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-expanded={isExpanded}
                                    aria-label={`${isExpanded ? "Collapse" : "Expand"} usage breakdown for ${item.circularTitle || item.circularId}`}
                                    onClick={() =>
                                      setExpandedCircularId((prev) =>
                                        prev === item.circularId ? null : item.circularId,
                                      )
                                    }
                                  >
                                    {isExpanded ? (
                                      <ChevronDownIcon className="size-3.5" aria-hidden="true" />
                                    ) : (
                                      <ChevronRightIcon className="size-3.5" aria-hidden="true" />
                                    )}
                                  </Button>
                                </TableCell>
                                <TableCell className="py-2.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {item.circularDeleted ? (
                                      <span className="text-xs font-medium text-muted-foreground">
                                        {item.circularTitle || "Deleted circular"}
                                      </span>
                                    ) : (
                                      <Link
                                        to={`/circulars/${item.circularId}`}
                                        className="text-xs font-medium text-foreground hover:underline"
                                      >
                                        {item.circularTitle || item.circularId}
                                      </Link>
                                    )}
                                    {item.circularDeleted ? (
                                      <Badge
                                        variant="outline"
                                        className="rounded-md text-[10px] text-muted-foreground"
                                      >
                                        Deleted
                                      </Badge>
                                    ) : null}
                                  </div>
                                </TableCell>
                                <TableCell className="py-2.5 text-right text-xs tabular-nums">
                                  {formatUsd(item.ec2ComputeCostUsd)}
                                </TableCell>
                                <TableCell className="py-2.5 text-right text-xs tabular-nums">
                                  {formatUsd(item.ebsCostUsd)}
                                </TableCell>
                                <TableCell className="py-2.5 text-right text-xs tabular-nums">
                                  {formatUsd(item.aiCostUsd)}
                                </TableCell>
                                <TableCell className="py-2.5 text-right text-xs tabular-nums text-muted-foreground">
                                  {formatTokens(item.totalTokens)}
                                </TableCell>
                                <TableCell className="py-2.5 text-right text-xs font-medium tabular-nums">
                                  {formatUsd(item.totalCostUsd)}
                                </TableCell>
                                <TableCell className="py-2.5 text-right text-xs tabular-nums text-muted-foreground">
                                  {formatUsd(item.settledCostUsd)}
                                </TableCell>
                                <TableCell className="py-2.5 text-right text-xs tabular-nums">
                                  {item.outstandingCostUsd > 0 ? (
                                    <span className="font-medium text-foreground">
                                      {formatUsd(item.outstandingCostUsd)}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">Settled</span>
                                  )}
                                </TableCell>
                              </TableRow>
                              {isExpanded ? (
                                <TableRow className="bg-muted/20 hover:bg-muted/20">
                                  <TableCell colSpan={9} className="p-3">
                                    <ExpandedCircularUsage circularId={item.circularId} />
                                  </TableCell>
                                </TableRow>
                              ) : null}
                            </Fragment>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      <AlertDialog open={settleOpen} onOpenChange={setSettleOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Settle outstanding team bills?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark all closed compute intervals, terminated EBS charges, circular AI
              usage, and A2A agent usage events as settled. Currently outstanding:{" "}
              <span className="font-medium text-foreground tabular-nums">
                {formatUsd(summary?.outstandingCostUsd ?? 0)}
              </span>
              . Live running sandboxes will remain unsettled until stopped.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={settleMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={settleMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                settleMutation.mutate();
              }}
            >
              {settleMutation.isPending ? (
                <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>{settleMutation.isPending ? "Settling..." : "Confirm settlement"}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
