import { useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CircleAlertIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileTextIcon,
  GitBranchIcon,
  Loader2Icon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { SectionEmptyCard, SectionHeader } from "@/components/circular-section";
import { CircularUsagePanel } from "@/components/circular-usage-panel";
import { ComplianceReportPanel } from "@/components/compliance-report-panel";
import { ImplementationSpecPanel } from "@/components/implementation-spec-panel";
import { StatusBadge } from "@/components/status-badge";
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
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { useTeamRole } from "@/hooks/use-team-role";
import {
  formatLiveStageDetail,
  resolveCircularFailureMessage,
  resolveLiveStageLabel,
} from "@/lib/errors";
import { formatBytes, formatDateTime, getSafeErrorMessage } from "@/lib/format";
import {
  type Circular,
  type CircularStatus,
  circularFormSchema,
  type CircularFormValues,
  isActiveCircularStatus,
} from "@/lib/validations/circular";

export function CircularDetailPage() {
  const { circularId = "" } = useParams();
  const navigate = useNavigate();
  const api = useApi();
  const queryClient = useQueryClient();
  const { canEditCirculars } = useTeamRole();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const {
    data: circular,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["circulars", "detail", circularId],
    queryFn: () => api.getCircular(circularId),
    enabled: Boolean(circularId),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) {
        return false;
      }
      if (isActiveCircularStatus(data.status)) {
        return 3000;
      }
      if (data.status === "pr_open" || data.status === "partially_merged") {
        return data.liveStage ? 3000 : 15000;
      }
      return false;
    },
  });

  const { data: connectedRepos = [] } = useQuery({
    queryKey: ["github", "repositories"],
    queryFn: () => api.listConnectedRepositories(),
  });

  const repoById = useMemo(
    () => new Map(connectedRepos.map((repo) => [repo.id, repo])),
    [connectedRepos],
  );

  const form = useForm<CircularFormValues>({
    resolver: zodResolver(circularFormSchema),
    defaultValues: {
      title: "",
      regulator: "",
      referenceNumber: "",
      notes: "",
      repositoryIds: [],
    },
  });

  useEffect(() => {
    if (circular && editOpen) {
      form.reset({
        title: circular.title,
        regulator: circular.regulator ?? "",
        referenceNumber: circular.referenceNumber ?? "",
        notes: circular.notes ?? "",
        repositoryIds: circular.repositories.map((link) => link.repositoryId),
      });
    }
  }, [circular, editOpen, form]);

  const prevSnapshotRef = useRef<{
    circularId: string;
    status?: CircularStatus;
    liveStage?: string | null;
  }>({ circularId });

  useEffect(() => {
    if (!circular) {
      return;
    }
    queryClient.setQueryData<Circular[]>(["circulars"], (items) =>
      items?.map((item) => (item.id === circular.id ? circular : item)),
    );
  }, [circular, queryClient]);

  useEffect(() => {
    const status = circular?.status;
    const liveStage = circular?.liveStage;
    const prev = prevSnapshotRef.current;
    const sameCircular = prev.circularId === circularId;
    const statusChanged = sameCircular && prev.status !== undefined && prev.status !== status;
    const liveStageChanged =
      sameCircular && prev.liveStage !== undefined && prev.liveStage !== liveStage;
    prevSnapshotRef.current = { circularId, status, liveStage };

    if (!statusChanged && !liveStageChanged) {
      return undefined;
    }

    if (statusChanged) {
      void queryClient.invalidateQueries({ queryKey: ["circulars"], exact: true });
      void queryClient.invalidateQueries({ queryKey: ["circulars", "report", circularId] });
      void queryClient.invalidateQueries({
        queryKey: ["circulars", "implementation-spec", circularId],
      });
    }
    void queryClient.invalidateQueries({ queryKey: ["circulars", "usage", circularId] });

    if (statusChanged && status && !isActiveCircularStatus(status)) {
      // EC2 stop/terminate billing updates run shortly after the workflow changes status.
      const timer = window.setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ["circulars", "usage", circularId] });
      }, 4_000);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [circular?.liveStage, circular?.status, circularId, queryClient]);

  const updateMutation = useMutation({
    mutationFn: (values: CircularFormValues) => api.updateCircular(circularId, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["circulars"] });
      toast.success("Circular updated");
      setEditOpen(false);
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to update circular."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteCircular(circularId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["circulars"] });
      toast.success("Circular deleted");
      void navigate("/circulars", { replace: true });
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to delete circular."));
    },
  });

  const retryMutation = useMutation({
    mutationFn: () => api.retryCircular(circularId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["circulars"] });
      toast.success("Circular processing restarted");
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to restart circular processing."));
    },
  });

  async function handleDownload() {
    if (!circular?.fileId) {
      return;
    }
    try {
      const { downloadUrl } = await api.getDownloadUrl(circular.fileId);
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(getSafeErrorMessage(err, "Could not generate download link."));
    }
  }

  return (
    <AppShell
      crumbs={[{ label: "Circulars", to: "/circulars" }, { label: circular?.title ?? "Detail" }]}
      onRefresh={() => {
        void refetch();
        void queryClient.invalidateQueries({ queryKey: ["circulars", "report", circularId] });
        void queryClient.invalidateQueries({
          queryKey: ["circulars", "implementation-plan", circularId],
        });
        void queryClient.invalidateQueries({ queryKey: ["circulars", "usage", circularId] });
        void queryClient.invalidateQueries({ queryKey: ["github", "repositories"] });
      }}
      isRefreshing={isFetching}
      actions={
        circular && canEditCirculars ? (
          <>
            {circular.status === "failed" ? (
              <Button
                size="sm"
                disabled={retryMutation.isPending}
                onClick={() => retryMutation.mutate()}
              >
                {retryMutation.isPending ? (
                  <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                )}
                <span>{retryMutation.isPending ? "Retrying" : "Retry"}</span>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <PencilIcon className="size-3.5" aria-hidden="true" />
              <span>Edit</span>
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2Icon className="size-3.5" aria-hidden="true" />
              <span>Delete</span>
            </Button>
          </>
        ) : null
      }
    >
      {isLoading ? (
        <div className="grid gap-6">
          <div className="space-y-2">
            <div className="flex gap-2">
              <Skeleton className="h-5 w-20 rounded-md" />
              <Skeleton className="h-5 w-14 rounded-md" />
            </div>
            <Skeleton className="h-7 w-72 rounded-md" />
          </div>
          <Skeleton className="h-28 w-full rounded-xl border border-border" />
          <Skeleton className="h-44 w-full rounded-xl border border-border" />
        </div>
      ) : isError || !circular ? (
        <Card className="rounded-xl shadow-none">
          <CardContent className="py-10 text-center text-xs text-destructive">
            {getSafeErrorMessage(error, "Circular could not be loaded.")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid min-w-0 gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={circular.status} />
              {circular.regulator ? (
                <Badge variant="outline" className="rounded-md text-[11px]">
                  {circular.regulator}
                </Badge>
              ) : null}
              {circular.referenceNumber ? (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {circular.referenceNumber}
                </span>
              ) : null}
            </div>
            <h1 className="font-sans text-xl font-bold tracking-tight">{circular.title}</h1>
            {circular.notes ? (
              <p className="text-sm leading-relaxed text-muted-foreground">{circular.notes}</p>
            ) : null}
          </div>

          <CircularLiveStageBanner circular={circular} />
          <CircularFailureBanner circular={circular} />

          <section aria-labelledby="source-document-heading" className="grid gap-2.5">
            <SectionHeader
              id="source-document-heading"
              icon={FileTextIcon}
              title="Source document"
              action={
                circular.fileId ? (
                  <Button variant="outline" size="sm" onClick={handleDownload}>
                    <DownloadIcon className="size-3.5" aria-hidden="true" />
                    <span>Download</span>
                  </Button>
                ) : null
              }
            />
            <Card size="sm" className="rounded-xl shadow-none">
              <CardContent className="grid gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {circular.file?.filename || circular.status !== "ingesting" ? (
                    <p className="truncate text-sm font-medium">
                      {circular.file?.filename ??
                        (circular.sourceUrl ? "External source URL" : "Attached document")}
                    </p>
                  ) : null}
                  {circular.file ? (
                    <Badge
                      variant="outline"
                      className="rounded-md font-mono text-[10px] text-muted-foreground"
                    >
                      {circular.file.contentType}
                    </Badge>
                  ) : null}
                  {circular.file?.sizeBytes != null ? (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatBytes(circular.file.sizeBytes)}
                    </span>
                  ) : null}
                </div>
                {!circular.file ? (
                  <p className="text-xs text-muted-foreground">
                    {circular.status === "ingesting"
                      ? "Downloading and archiving source document"
                      : "No stored file yet"}
                  </p>
                ) : null}
                {circular.sourceUrl ? (
                  <a
                    href={circular.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                  >
                    <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{circular.sourceUrl}</span>
                  </a>
                ) : null}
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="target-repos-heading" className="grid gap-2.5">
            <SectionHeader
              id="target-repos-heading"
              icon={GitBranchIcon}
              title="Target repositories & pull requests"
              badge={
                <Badge variant="outline" className="rounded-md text-[11px] tabular-nums">
                  {circular.repositories.length}
                </Badge>
              }
            />

            {circular.repositories.length === 0 ? (
              <SectionEmptyCard
                contentClassName="gap-2.5 py-6"
                icon={<GitBranchIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
                title="No target repositories linked"
                description="This circular has no linked code repositories. Use Edit in the header to link repositories, or review database parameter proposals below."
              />
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Target repositories table"
                className="overflow-x-auto rounded-xl border border-border bg-card"
              >
                <Table>
                  <TableCaption className="sr-only">
                    Target repositories and pull request status
                  </TableCaption>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead scope="col" className="h-9 px-4 text-xs">
                        Repository
                      </TableHead>
                      <TableHead scope="col" className="h-9 px-4 text-xs">
                        Branch
                      </TableHead>
                      <TableHead scope="col" className="h-9 px-4 text-xs">
                        Status
                      </TableHead>
                      <TableHead scope="col" className="h-9 px-4 text-right text-xs">
                        Pull Request
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {circular.repositories.map((link) => {
                      const repo = repoById.get(link.repositoryId);
                      const repoErrorText =
                        resolveCircularFailureMessage(link.errorMessage, link.errorCode) ??
                        (link.status === "failed"
                          ? "Processing failed for this repository."
                          : null);
                      return (
                        <TableRow key={link.id}>
                          <TableCell className="px-4 py-3 text-xs font-medium">
                            <span className="inline-flex items-center gap-1.5">
                              <GitBranchIcon
                                className="size-3.5 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <span>{repo?.fullName ?? "Connected repository"}</span>
                            </span>
                            {repoErrorText ? (
                              <p className="mt-1 pl-5 text-[11px] font-normal text-destructive">
                                {repoErrorText}
                              </p>
                            ) : null}
                          </TableCell>
                          <TableCell className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                            {link.branchName ?? "Pending"}
                          </TableCell>
                          <TableCell className="px-4 py-3">
                            <StatusBadge status={link.status} />
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right">
                            {link.prUrl ? (
                              <a
                                href={link.prUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-foreground tabular-nums hover:underline"
                              >
                                <span>{link.prNumber ? `#${link.prNumber}` : "View PR"}</span>
                                <ExternalLinkIcon className="size-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="text-xs text-muted-foreground">None</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>

          <ComplianceReportPanel circularId={circularId} circularStatus={circular.status} />

          <ImplementationSpecPanel
            circularId={circularId}
            circularStatus={circular.status}
            hasRepositories={circular.repositories.length > 0}
          />

          <CircularUsagePanel
            circularId={circularId}
            circularStatus={circular.status}
            liveStage={circular.liveStage}
          />
        </div>
      )}

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold tracking-tight">
              Edit circular
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Update regulatory metadata or modify target repositories.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={form.handleSubmit((values) => updateMutation.mutate(values))}
            className="grid gap-4"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="edit-title" required>
                Title
              </Label>
              <Input id="edit-title" {...form.register("title")} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="edit-regulator">Regulator</Label>
                <Input id="edit-regulator" {...form.register("regulator")} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-ref">Reference number</Label>
                <Input
                  id="edit-ref"
                  className="font-mono text-xs"
                  {...form.register("referenceNumber")}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-notes">Notes</Label>
              <Textarea id="edit-notes" rows={3} {...form.register("notes")} />
            </div>

            <div className="grid gap-1.5">
              <Label>Target repositories</Label>
              {connectedRepos.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No connected repositories available.
                </p>
              ) : (
                <Controller
                  control={form.control}
                  name="repositoryIds"
                  render={({ field }) => (
                    <ScrollArea className="max-h-36 rounded-md border border-border p-2">
                      <div className="grid gap-1.5">
                        {connectedRepos.map((repo) => {
                          const checked = field.value.includes(repo.id);
                          return (
                            <Label
                              key={repo.id}
                              htmlFor={`edit-repo-${repo.id}`}
                              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 font-normal hover:bg-muted/50"
                            >
                              <Checkbox
                                id={`edit-repo-${repo.id}`}
                                checked={checked}
                                onCheckedChange={(next) => {
                                  if (next === true) {
                                    field.onChange([...field.value, repo.id]);
                                  } else {
                                    field.onChange(field.value.filter((id) => id !== repo.id));
                                  }
                                }}
                              />
                              <span className="truncate font-mono text-xs">{repo.fullName}</span>
                            </Label>
                          );
                        })}
                      </div>
                    </ScrollArea>
                  )}
                />
              )}
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                    <span>Saving</span>
                  </>
                ) : (
                  <span>Save changes</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(nextOpen) => {
          if (!deleteMutation.isPending) {
            setDeleteOpen(nextOpen);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete regulatory circular</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the circular record and deletes its uploaded document.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                  <span>Deleting</span>
                </>
              ) : (
                <span>Delete</span>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

const FALLBACK_STAGE_LABELS: Partial<Record<Circular["status"], string>> = {
  ingesting: "Fetching and archiving source circular",
  queued: "Queued for sandbox provisioning",
  processing: "Processing circular in isolated sandbox",
};

function CircularLiveStageBanner({ circular }: { circular: Circular }) {
  const activeStageLabel = resolveLiveStageLabel(circular.liveStage);
  const stageDetail = formatLiveStageDetail(circular.liveStageDetail);
  const fallbackStage = FALLBACK_STAGE_LABELS[circular.status];
  if (!activeStageLabel && !fallbackStage) {
    return null;
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="relative flex size-2 shrink-0" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
          <span className="relative inline-flex size-2 rounded-full bg-primary" />
        </span>
        <span className="truncate text-xs font-medium text-foreground">
          {activeStageLabel ?? fallbackStage}
        </span>
      </div>
      {stageDetail ? (
        <Badge variant="outline" className="shrink-0 rounded-md font-mono text-[11px]">
          {stageDetail}
        </Badge>
      ) : null}
    </div>
  );
}

function CircularFailureBanner({ circular }: { circular: Circular }) {
  if (circular.status === "timed_out") {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.06] px-4 py-3.5"
      >
        <CircleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
        <p className="text-[13px] leading-snug font-medium text-foreground">
          PR review window expired before all pull requests were merged or closed.
        </p>
      </div>
    );
  }

  const reposWithErrors = circular.repositories.filter(
    (link) =>
      Boolean(link.errorMessage?.trim()) || Boolean(link.errorCode) || link.status === "failed",
  );
  const isFeedbackError = circular.status === "pr_open" || circular.status === "partially_merged";
  const failureText = resolveCircularFailureMessage(
    circular.errorMessage,
    circular.errorCode,
    circular.status === "failed"
      ? "Processing failed unexpectedly."
      : "Could not apply PR review feedback.",
  );
  if (failureText === null && circular.status !== "failed" && reposWithErrors.length === 0) {
    return null;
  }

  const totalRepos = circular.repositories.length;
  let bannerMessage = failureText ?? "Processing failed unexpectedly.";
  if (!circular.errorMessage?.trim() && reposWithErrors.length > 0) {
    if (isFeedbackError) {
      bannerMessage =
        reposWithErrors.length === 1
          ? "Could not apply PR review feedback on 1 pull request. Check the repository details below."
          : `Could not apply PR review feedback across ${reposWithErrors.length} pull requests. Check the repository details below.`;
    } else if (totalRepos > 1) {
      bannerMessage = `Processing failed across ${reposWithErrors.length} of ${totalRepos} target repositories. Review repository errors below.`;
    } else {
      bannerMessage = "Processing failed on the target repository. Review the error details below.";
    }
  }

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.06] px-4 py-3.5"
    >
      <CircleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        {isFeedbackError ? (
          <>
            <p className="text-xs font-semibold text-destructive">PR review feedback failed</p>
            <p className="text-xs leading-relaxed text-foreground">{bannerMessage}</p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              Open pull requests remain active. Post a new review comment on GitHub to re-run
              feedback.
              {circular.failedAt ? ` · ${formatDateTime(circular.failedAt)}` : ""}
            </p>
          </>
        ) : (
          <>
            <p className="text-[13px] leading-snug font-medium text-foreground">{bannerMessage}</p>
            {circular.failedAt ? (
              <p className="text-[11px] text-muted-foreground tabular-nums">
                Failed {formatDateTime(circular.failedAt)}
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
