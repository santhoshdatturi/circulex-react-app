import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2Icon,
  CpuIcon,
  HardDriveIcon,
  Loader2Icon,
  ReceiptIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
} from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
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

export function UsagePage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { isAdmin } = useTeamRole();

  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<CircularBillingFilter>("all");
  const [settleOpen, setSettleOpen] = useState(false);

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
      toast.success(
        `Settled ${formatUsd(result.settledAmountUsd)} across ${result.settledIntervals} compute intervals, ${result.settledSandboxes} sandboxes, and ${result.settledAiEvents} AI events.`,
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

  return (
    <AppShell
      crumbs={[{ label: "Usage & Billing" }]}
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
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
          {isAdmin && summary?.hasOutstandingBills ? (
            <Button size="sm" onClick={() => setSettleOpen(true)}>
              <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
              <span>Settle bills</span>
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="grid gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="font-sans text-xl font-bold tracking-tight">Usage & Billing</h1>
          <p className="text-xs text-muted-foreground">
            Track team-wide EC2 sandbox compute, EBS storage, and AI model token costs across active
            and retained circulars.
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
                  <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                    {formatTokens(summary.totalTokens)} total tokens
                  </p>
                </CardContent>
              </Card>
            </div>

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
                            Outstanding
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="[&_tr:last-child]:border-b [&_tr:last-child]:border-border">
                        {filteredCirculars.map((item) => (
                          <TableRow key={item.circularId}>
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
                        ))}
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
              This will mark all closed compute intervals, terminated EBS charges, and AI usage
              events as settled. Currently outstanding:{" "}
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
