import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  ExternalLinkIcon,
  FolderGit2Icon,
  GitBranchIcon,
  Loader2Icon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useApi } from "@/hooks/use-api";
import { useTeamRole } from "@/hooks/use-team-role";
import { formatShortDate, getSafeErrorMessage } from "@/lib/format";
import {
  updateRepositoryFormSchema,
  type ConnectedRepository,
  type GitHubInstallation,
  type UpdateRepositoryFormValues,
} from "@/lib/validations/github";

export function RepositoriesPage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { isAdmin } = useTeamRole();

  const [browsingInstallation, setBrowsingInstallation] = useState<GitHubInstallation | null>(null);
  const [editingRepo, setEditingRepo] = useState<ConnectedRepository | null>(null);
  const [disconnectRepo, setDisconnectRepo] = useState<ConnectedRepository | null>(null);
  const [disconnectInst, setDisconnectInst] = useState<GitHubInstallation | null>(null);
  const [isRedirectingGitHub, setIsRedirectingGitHub] = useState(false);

  const { data: installations = [], isLoading: instLoading } = useQuery({
    queryKey: ["github", "installations"],
    queryFn: () => api.listGitHubInstallations(),
  });

  const { data: repositories = [], isLoading: reposLoading } = useQuery({
    queryKey: ["github", "repositories"],
    queryFn: () => api.listConnectedRepositories(),
  });

  const {
    data: availableRepos = [],
    isLoading: availLoading,
    isError: availIsError,
    error: availError,
  } = useQuery({
    queryKey: ["github", "available", browsingInstallation?.id],
    queryFn: () => api.listAvailableRepositories(browsingInstallation?.id ?? ""),
    enabled: Boolean(browsingInstallation),
  });

  const branchForm = useForm<UpdateRepositoryFormValues>({
    resolver: zodResolver(updateRepositoryFormSchema),
    defaultValues: { defaultBranch: "main" },
  });

  const connectRepoMutation = useMutation({
    mutationFn: (payload: { installationId: string; githubRepoId: number }) =>
      api.connectRepository(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["github", "repositories"] }),
        queryClient.invalidateQueries({ queryKey: ["github", "available"] }),
      ]);
      toast.success("Repository connected");
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Could not connect repository."));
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
      toast.error(getSafeErrorMessage(err, "Failed to update branch."));
    },
  });

  const disconnectRepoMutation = useMutation({
    mutationFn: (repositoryId: string) => api.disconnectRepository(repositoryId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["github", "repositories"] }),
        queryClient.invalidateQueries({ queryKey: ["github", "available"] }),
      ]);
      toast.success("Repository disconnected");
      setDisconnectRepo(null);
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to disconnect repository."));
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

  return (
    <AppShell
      crumbs={[{ label: "Repositories" }]}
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
          <h1 className="font-sans text-xl font-bold tracking-tight">GitHub App & repositories</h1>
          <p className="text-xs text-muted-foreground">
            Link the Circulex GitHub App to your bank GitHub organization and select repositories
            for automated branches and pull requests.
          </p>
        </div>

        <section className="grid gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              GitHub Installations
            </h2>
          </div>

          {instLoading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {[0, 1].map((cardIdx) => (
                <div
                  key={cardIdx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-6 py-4"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                    <div className="grid gap-1.5">
                      <Skeleton className="h-4 w-28 rounded-sm" />
                      <Skeleton className="h-3 w-36 rounded-sm" />
                    </div>
                  </div>
                  <Skeleton className="h-7 w-22 rounded-md" />
                </div>
              ))}
            </div>
          ) : installations.length === 0 ? (
            <Card className="rounded-xl border-dashed shadow-none">
              <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                <FolderGit2Icon className="size-5 text-muted-foreground" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">No GitHub installation connected</p>
                  <p className="text-xs text-muted-foreground">
                    {isAdmin
                      ? "Install the Circulex GitHub App to authorize repository access."
                      : "Ask a team admin to connect your bank GitHub account."}
                  </p>
                </div>
                {isAdmin ? (
                  <Button size="sm" disabled={isRedirectingGitHub} onClick={handleConnectGitHub}>
                    <PlusIcon className="size-3.5" aria-hidden="true" />
                    <span>Install GitHub App</span>
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {installations.map((inst) => (
                <Card key={inst.id} className="rounded-xl shadow-none">
                  <CardContent className="flex items-center justify-between gap-3 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="size-9 border border-border">
                        <AvatarImage src={inst.avatarUrl ?? undefined} alt={inst.accountLogin} />
                        <AvatarFallback className="font-mono text-xs">
                          {inst.accountLogin.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium">{inst.accountLogin}</p>
                          <Badge
                            variant={inst.isActive ? "secondary" : "destructive"}
                            className="rounded-md font-mono text-[10px]"
                          >
                            {inst.isActive ? "Active" : "Suspended"}
                          </Badge>
                        </div>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {inst.accountType} • {inst.repositorySelection} repos
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {isAdmin ? (
                        <>
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => setBrowsingInstallation(inst)}
                          >
                            Browse repos
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Disconnect ${inst.accountLogin}`}
                            onClick={() => setDisconnectInst(inst)}
                          >
                            <UnplugIcon
                              className="size-3.5 text-muted-foreground"
                              aria-hidden="true"
                            />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-3">
          <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Connected Repositories
          </h2>

          {reposLoading ? (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="grid grid-cols-5 gap-4 border-b border-border px-4 py-2.5">
                <Skeleton className="h-3.5 w-24 rounded-sm" />
                <Skeleton className="h-3.5 w-20 rounded-sm" />
                <Skeleton className="h-3.5 w-16 rounded-sm" />
                <Skeleton className="h-3.5 w-20 rounded-sm" />
                <Skeleton className="ml-auto h-3.5 w-14 rounded-sm" />
              </div>
              <div className="divide-y divide-border">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="grid grid-cols-5 items-center gap-4 px-4 py-3.5">
                    <Skeleton className="h-4 w-44 rounded-sm" />
                    <Skeleton className="h-4 w-16 rounded-sm" />
                    <Skeleton className="h-5 w-14 rounded-md" />
                    <Skeleton className="h-4 w-16 rounded-sm" />
                    <Skeleton className="ml-auto h-6 w-12 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          ) : repositories.length === 0 ? (
            <Card className="rounded-xl shadow-none">
              <CardHeader>
                <CardTitle className="text-sm font-medium">No repositories selected</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Use Browse repos on a connected GitHub installation to import repositories for
                compliance rules and backtesting.
              </CardContent>
            </Card>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Connected repositories table"
              className="overflow-x-auto rounded-xl border border-border bg-card"
            >
              <Table>
                <TableCaption className="sr-only">
                  Connected GitHub repositories for this team
                </TableCaption>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col" className="h-9 text-xs">
                      Repository
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Base branch
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Visibility
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Connected
                    </TableHead>
                    {isAdmin ? (
                      <TableHead scope="col" className="h-9 text-right text-xs">
                        Actions
                      </TableHead>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody className="[&_tr:last-child]:border-b [&_tr:last-child]:border-border">
                  {repositories.map((repo) => (
                    <TableRow key={repo.id}>
                      <TableCell className="py-2.5">
                        <div className="flex items-center gap-2">
                          <GitBranchIcon
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="font-mono text-xs font-medium">{repo.fullName}</span>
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
                        <Badge variant="outline" className="gap-1 rounded-md font-mono text-[10px]">
                          {repo.isPrivate ? (
                            <LockIcon className="size-2.5" aria-hidden="true" />
                          ) : null}
                          <span>{repo.isPrivate ? "Private" : "Public"}</span>
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2.5 font-mono text-xs tabular-nums text-muted-foreground">
                        {formatShortDate(repo.createdAt)}
                      </TableCell>
                      {isAdmin ? (
                        <TableCell className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Edit branch for ${repo.fullName}`}
                              onClick={() => {
                                branchForm.reset({
                                  defaultBranch: repo.defaultBranch,
                                });
                                setEditingRepo(repo);
                              }}
                            >
                              <PencilIcon className="size-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Disconnect ${repo.fullName}`}
                              onClick={() => setDisconnectRepo(repo)}
                            >
                              <Trash2Icon
                                className="size-3.5 text-destructive"
                                aria-hidden="true"
                              />
                            </Button>
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      </div>

      <Dialog
        open={Boolean(browsingInstallation)}
        onOpenChange={(open) => {
          if (!open) {
            setBrowsingInstallation(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold tracking-tight">
              Import repository from {browsingInstallation?.accountLogin}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Repositories authorized under this GitHub App installation.
            </DialogDescription>
          </DialogHeader>

          {availLoading ? (
            <div className="grid gap-2 py-4">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          ) : availIsError ? (
            <p className="py-4 text-xs text-destructive">
              {getSafeErrorMessage(availError, "Could not fetch repositories from GitHub.")}
            </p>
          ) : availableRepos.length === 0 ? (
            <p className="py-4 text-xs text-muted-foreground">
              No repositories are accessible under this installation. Update repository permissions
              on GitHub.
            </p>
          ) : (
            <ScrollArea className="max-h-80 pr-2">
              <div className="grid gap-2">
                {availableRepos.map((repo) => (
                  <div
                    key={repo.githubRepoId}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium">{repo.fullName}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {repo.defaultBranch} • {repo.isPrivate ? "Private" : "Public"}
                      </p>
                    </div>
                    {repo.alreadyConnected ? (
                      <Badge
                        variant="secondary"
                        className="shrink-0 gap-1 rounded-md font-mono text-[10px]"
                      >
                        <CheckIcon className="size-3" aria-hidden="true" />
                        <span>Connected</span>
                      </Badge>
                    ) : (
                      <Button
                        size="xs"
                        disabled={connectRepoMutation.isPending}
                        onClick={() => {
                          if (!browsingInstallation) {
                            return;
                          }
                          connectRepoMutation.mutate({
                            installationId: browsingInstallation.id,
                            githubRepoId: repo.githubRepoId,
                          });
                        }}
                      >
                        Connect
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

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
              Edit base branch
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
              <Label htmlFor="default-branch-input">Base branch</Label>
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
        open={Boolean(disconnectRepo)}
        onOpenChange={(open) => {
          if (!open) {
            setDisconnectRepo(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect repository</AlertDialogTitle>
            <AlertDialogDescription>
              Circulex will stop targeting {disconnectRepo?.fullName} for new circulars.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (disconnectRepo) {
                  disconnectRepoMutation.mutate(disconnectRepo.id);
                }
              }}
            >
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
              disconnects all linked repositories.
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
