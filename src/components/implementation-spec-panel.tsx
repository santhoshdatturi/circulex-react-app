import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckIcon, CopyIcon, FileCode2Icon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import {
  SectionEmptyCard,
  SectionHeader,
  SectionRefreshButton,
} from "@/components/circular-section";
import { MarkdownContent } from "@/components/markdown-content";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { type CircularStatus, isActiveCircularStatus } from "@/lib/validations/circular";

const SPEC_POLLABLE_POST_PROCESSING = new Set<CircularStatus>([
  "pr_open",
  "awaiting_review",
  "partially_merged",
]);

function isSpecPendingStatus(status?: CircularStatus): boolean {
  return (
    status !== undefined &&
    (isActiveCircularStatus(status) || SPEC_POLLABLE_POST_PROCESSING.has(status))
  );
}

export function ImplementationSpecPanel({
  circularId,
  circularStatus,
  hasRepositories,
}: {
  circularId: string;
  circularStatus?: CircularStatus;
  hasRepositories: boolean;
}) {
  const api = useApi();
  const [copied, setCopied] = useState(false);

  const {
    data: specContent = "",
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["circulars", "implementation-spec", circularId],
    queryFn: () => api.getCircularImplementationSpec(circularId),
    enabled: Boolean(circularId),
    refetchInterval: (query) => {
      if (query.state.data?.trim()) {
        return false;
      }
      if (hasRepositories && circularStatus && isSpecPendingStatus(circularStatus)) {
        return 3_000;
      }
      return false;
    },
  });

  async function handleCopy() {
    if (!specContent.trim()) {
      return;
    }
    try {
      await navigator.clipboard.writeText(specContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy implementation spec.");
    }
  }

  if (isLoading) {
    return (
      <section aria-labelledby="implementation-spec-loading-heading" className="grid gap-2.5">
        <Skeleton className="h-5 w-44 rounded-md" />
        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <Skeleton className="h-4 w-2/3 rounded-sm" />
          <Skeleton className="h-4 w-full rounded-sm" />
          <Skeleton className="h-4 w-5/6 rounded-sm" />
        </div>
      </section>
    );
  }

  if (isError || !specContent.trim()) {
    const waitingForSpec = hasRepositories && isSpecPendingStatus(circularStatus);
    return (
      <section aria-labelledby="implementation-spec-heading" className="grid gap-2.5">
        <SectionHeader
          id="implementation-spec-heading"
          icon={FileCode2Icon}
          title="Implementation spec"
          action={<SectionRefreshButton isFetching={isFetching} onRefresh={() => void refetch()} />}
        />
        <SectionEmptyCard
          icon={
            waitingForSpec ? (
              <Loader2Icon className="size-4 animate-spin text-primary" aria-hidden="true" />
            ) : (
              <FileCode2Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            )
          }
          title={
            waitingForSpec
              ? "Preparing implementation spec"
              : hasRepositories
                ? "No implementation spec available"
                : "No repository implementation spec"
          }
          description={
            waitingForSpec
              ? "The implementation specification for linked repositories will appear here once policy mapping completes."
              : hasRepositories
                ? "An implementation spec is generated once policy mapping finishes and repository coding begins."
                : "Link one or more target repositories to generate a repository implementation spec."
          }
        />
      </section>
    );
  }

  return (
    <section aria-labelledby="implementation-spec-heading" className="grid gap-2.5">
      <SectionHeader
        id="implementation-spec-heading"
        icon={FileCode2Icon}
        title="Implementation spec"
        subtitle="Specification and verification steps generated for the target repositories."
        action={
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => void handleCopy()}
            >
              {copied ? (
                <CheckIcon className="size-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <CopyIcon className="size-3.5" aria-hidden="true" />
              )}
              <span>{copied ? "Copied" : "Copy"}</span>
            </Button>
            <SectionRefreshButton isFetching={isFetching} onRefresh={() => void refetch()} />
          </div>
        }
      />

      <Card size="sm" className="rounded-xl shadow-none">
        <CardContent className="pt-1">
          <MarkdownContent content={specContent} />
        </CardContent>
      </Card>
    </section>
  );
}
