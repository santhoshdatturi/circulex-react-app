import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLinkIcon,
  FolderGit2Icon,
  GitBranchIcon,
  Loader2Icon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  UnplugIcon,
} from "lucide-react";
import { useForm } from "react-hook-form";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApi } from "@/hooks/use-api";
import { useTeamRole } from "@/hooks/use-team-role";
import { formatShortDate, getSafeErrorMessage } from "@/lib/format";
import {
  updateRepositoryFormSchema,
  type ConnectedRepository,
  type GitHubInstallation,
  type UpdateRepositoryFormValues,
} from "@/lib/validations/github";

function getInstallationConfigureUrl(inst: GitHubInstallation): string {
  if (inst.accountType.toLowerCase() === "organization") {
    return `https://github.com/organizations/${encodeURIComponent(inst.accountLogin)}/settings/installations/${inst.githubInstallationId}`;
  }
  return `https://github.com/settings/installations/${inst.githubInstallationId}`;
}

export function RepositoriesPage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { isAdmin } = useTeamRole();

  const [editingRepo, setEditingRepo] = useState<ConnectedRepository | null>(null);
  const [disconnectInst, setDisconnectInst] = useState<GitHubInstallation | null>(null);
  const [syncingInstId, setSyncingInstId] = useState<string | null>(null);
  const [isRedirectingGitHub, setIsRedirectingGitHub] = useState(false);

  const {
    data: installations = [],
    isLoading: instLoading,
    isFetching: instFetching,
    refetch: refetchInstallations,
  } = useQuery({
    queryKey: ["github", "installations"],
    queryFn: () => api.listGitHubInstallations(),
  });

  const {
    data: repositories = [],
    isLoading: reposLoading,
    isFetching: reposFetching,
    refetch: refetchRepositories,
  } = useQuery({
    queryKey: ["github", "repositories"],
    queryFn: () => api.listConnectedRepositories(),
  });

  const reposByInstallation = useMemo(() => {
    const grouped = new Map<string, ConnectedRepository[]>();
    for (const repo of repositories) {
      const existing = grouped.get(repo.installationId);
      if (existing) {
        existing.push(repo);
      } else {
        grouped.set(repo.installationId, [repo]);
      }
    }
    return grouped;
  }, [repositories]);

  const branchForm = useForm<UpdateRepositoryFormValues>({
    resolver: zodResolver(updateRepositoryFormSchema),
    defaultValues: { defaultBranch: "main" },
  });

  const syncInstMutation = useMutation({
    mutationFn: (installationId: string) => api.syncGitHubInstallation(installationId),
    onMutate: (installationId) => {
      setSyncingInstId(installationId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["github"] });
      toast.success("Repositories synced from GitHub");
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to sync repositories."));
    },
    onSettled: () => {
      setSyncingInstId(null);
    },
  });

  const updateBranchMutation = useMutation({
    mutationFn: (payload: { repositoryId: string; defaultBranch: string }) =>
      api.updateConnectedRepository(payload.repositoryId, {
        defaultBranch: payload.defaultBranch,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["github", "repositories"],
      });
      toast.success("Default branch updated");
      setEditingRepo(null);
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to update default branch."));
    },
  });

  const disconnectInstMutation = useMutation({
    mutationFn: (installationId: string) => api.disconnectGitHubInstallation(installationId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["github"] }),
        queryClient.invalidateQueries({ queryKey: ["circulars"] }),
      ]);
      toast.success("GitHub App uninstalled");
      setDisconnectInst(null);
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to uninstall GitHub App."));
    },
  });

  async function handleConnectGitHub() {
    setIsRedirectingGitHub(true);
    try {
      const installUrl = await api.getGitHubInstallUrl();
      window.location.assign(installUrl);
    } catch (err) {
      toast.error(getSafeErrorMessage(err, "Could not initiate GitHub App install."));
      setIsRedirectingGitHub(false);
    }
  }

  const isLoading = instLoading || reposLoading;

  return (
    <AppShell
      crumbs={[{ label: "Repositories" }]}
      onRefresh={() => {
        void refetchInstallations();
        void refetchRepositories();
      }}
      isRefreshing={instFetching || reposFetching}
      actions={
        isAdmin ? (
          <Button size="sm" disabled={isRedirectingGitHub} onClick={handleConnectGitHub}>
            {isRedirectingGitHub ? (
              <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <PlusIcon className="size-3.5" aria-hidden="true" />
            )}
            <span>Connect GitHub</span>
          </Button>
        ) : null
      }
    >
      <div className="grid gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-sans text-xl font-bold tracking-tight">Repositories</h1>
          <p className="text-xs text-muted-foreground">
            All repositories installed under your connected GitHub accounts. Target repositories are
            chosen per circular.
          </p>
        </div>

        {isLoading ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="flex items-center gap-3">
                <Skeleton className="size-7 shrink-0 rounded-full" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-28 rounded-sm" />
                  <Skeleton className="h-5 w-20 rounded-md" />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Skeleton className="h-6 w-20 rounded-md" />
                <Skeleton className="h-6 w-16 rounded-md" />
                <Skeleton className="size-6 rounded-md" />
              </div>
            </div>
            <div className="divide-y divide-border">
              {[0, 1, 2].map((row) => (
                <div key={row} className="grid grid-cols-5 items-center gap-4 px-4 py-3.5">
                  <Skeleton className="h-4 w-48 rounded-sm" />
                  <Skeleton className="h-4 w-16 rounded-sm" />
                  <Skeleton className="h-5 w-14 rounded-md" />
                  <Skeleton className="h-4 w-16 rounded-sm" />
                  <Skeleton className="ml-auto h-6 w-8 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        ) : installations.length === 0 ? (
          <Card className="rounded-xl border-dashed shadow-none">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <FolderGit2Icon className="size-5 text-muted-foreground" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium">No GitHub account connected</p>
                <p className="text-xs text-muted-foreground">
                  {isAdmin
                    ? "Install the Circulex GitHub App to synchronize repositories for your team."
                    : "Ask a team admin to connect a GitHub user or organization."}
                </p>
              </div>
              {isAdmin ? (
                <Button size="sm" disabled={isRedirectingGitHub} onClick={handleConnectGitHub}>
                  <PlusIcon className="size-3.5" aria-hidden="true" />
                  <span>Connect GitHub</span>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5">
            {installations.map((inst) => {
              const instRepos = reposByInstallation.get(inst.id) ?? [];
              const isSyncing = syncingInstId === inst.id && syncInstMutation.isPending;

              return (
                <div
                  key={inst.id}
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="size-7 border border-border">
                        <AvatarImage src={inst.avatarUrl ?? undefined} alt={inst.accountLogin} />
                        <AvatarFallback className="font-mono text-[11px]">
                          {inst.accountLogin.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">{inst.accountLogin}</span>
                        <Badge variant="outline" className="rounded-md font-mono text-[10px]">
                          {inst.accountType}
                        </Badge>
                        <Badge
                          variant={inst.isActive ? "secondary" : "destructive"}
                          className="rounded-md font-mono text-[10px]"
                        >
                          {inst.isActive ? "Active" : "Suspended"}
                        </Badge>
                      </div>
                    </div>

                    {isAdmin ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          render={<a href={getInstallationConfigureUrl(inst)} />}
                        >
                          <PlusIcon className="size-3" aria-hidden="true" />
                          <span>Add repos</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={isSyncing}
                          onClick={() => syncInstMutation.mutate(inst.id)}
                        >
                          <RefreshCwIcon
                            className={isSyncing ? "size-3 animate-spin" : "size-3"}
                            aria-hidden="true"
                          />
                          <span>Sync</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Uninstall ${inst.accountLogin}`}
                          onClick={() => setDisconnectInst(inst)}
                        >
                          <UnplugIcon
                            className="size-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {instRepos.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                      No repositories are accessible under this GitHub installation. Update
                      repository permissions on GitHub or click Sync.
                    </div>
                  ) : (
                    <div
                      tabIndex={0}
                      role="region"
                      aria-label={`Repositories for ${inst.accountLogin}`}
                      className="overflow-x-auto"
                    >
                      <Table>
                        <TableCaption className="sr-only">
                          Installed GitHub repositories for {inst.accountLogin}
                        </TableCaption>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead scope="col" className="h-9 text-xs">
                              Repository
                            </TableHead>
                            <TableHead scope="col" className="h-9 text-xs">
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <span
                                      tabIndex={0}
                                      className="inline-block outline-none focus-visible:underline"
                                    />
                                  }
                                >
                                  Default branch
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-xs leading-relaxed">
                                  GitHub target branch for this repository. Circulex creates changes
                                  on a circulex/feature branch from here and opens pull requests
                                  against this branch.
                                </TooltipContent>
                              </Tooltip>
                            </TableHead>
                            <TableHead scope="col" className="h-9 text-xs">
                              Visibility
                            </TableHead>
                            <TableHead scope="col" className="h-9 text-xs">
                              Synced
                            </TableHead>
                            {isAdmin ? (
                              <TableHead scope="col" className="h-9 text-right text-xs">
                                Actions
                              </TableHead>
                            ) : null}
                          </TableRow>
                        </TableHeader>
                        <TableBody className="[&_tr:last-child]:border-b-0">
                          {instRepos.map((repo) => (
                            <TableRow key={repo.id}>
                              <TableCell className="py-2.5">
                                <div className="flex items-center gap-2">
                                  <GitBranchIcon
                                    className="size-3.5 shrink-0 text-muted-foreground"
                                    aria-hidden="true"
                                  />
                                  <span className="font-mono text-xs font-medium">
                                    {repo.fullName}
                                  </span>
                                  {repo.htmlUrl ? (
                                    <a
                                      href={repo.htmlUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={`Open ${repo.fullName} on GitHub`}
                                      className="text-muted-foreground hover:text-foreground"
                                    >
                                      <ExternalLinkIcon className="size-3" aria-hidden="true" />
                                    </a>
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell className="py-2.5 font-mono text-xs text-muted-foreground">
                                {repo.defaultBranch}
                              </TableCell>
                              <TableCell className="py-2.5">
                                <Badge
                                  variant="outline"
                                  className="gap-1 rounded-md font-mono text-[10px]"
                                >
                                  {repo.isPrivate ? (
                                    <LockIcon className="size-2.5" aria-hidden="true" />
                                  ) : null}
                                  <span>{repo.isPrivate ? "Private" : "Public"}</span>
                                </Badge>
                              </TableCell>
                              <TableCell className="py-2.5 font-mono text-xs tabular-nums text-muted-foreground">
                                {formatShortDate(repo.updatedAt)}
                              </TableCell>
                              {isAdmin ? (
                                <TableCell className="py-2.5 text-right">
                                  <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label={`Edit default branch for ${repo.fullName}`}
                                    onClick={() => {
                                      branchForm.reset({
                                        defaultBranch: repo.defaultBranch,
                                      });
                                      setEditingRepo(repo);
                                    }}
                                  >
                                    <PencilIcon className="size-3.5" aria-hidden="true" />
                                  </Button>
                                </TableCell>
                              ) : null}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(editingRepo)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingRepo(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold tracking-tight">
              Edit default branch
            </DialogTitle>
            <DialogDescription className="font-mono text-xs text-muted-foreground">
              {editingRepo?.fullName}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={branchForm.handleSubmit((values) => {
              if (!editingRepo) {
                return;
              }
              updateBranchMutation.mutate({
                repositoryId: editingRepo.id,
                defaultBranch: values.defaultBranch,
              });
            })}
            className="grid gap-4"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="default-branch-input" required>
                Default branch
              </Label>
              <Input
                id="default-branch-input"
                className="font-mono text-xs"
                {...branchForm.register("defaultBranch")}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingRepo(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateBranchMutation.isPending}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(disconnectInst)}
        onOpenChange={(open) => {
          if (!open) {
            setDisconnectInst(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Uninstall GitHub App</AlertDialogTitle>
            <AlertDialogDescription>
              This uninstalls the Circulex GitHub App from {disconnectInst?.accountLogin} and
              removes all synced repositories under this account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (disconnectInst) {
                  disconnectInstMutation.mutate(disconnectInst.id);
                }
              }}
            >
              Uninstall
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
