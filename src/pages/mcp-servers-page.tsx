import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2Icon,
  CircleAlertIcon,
  ClockIcon,
  Loader2Icon,
  PencilIcon,
  PlugIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  WrenchIcon,
} from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { resolveSafeErrorMessage } from "@/lib/errors";
import { formatShortDate, getSafeErrorMessage } from "@/lib/format";
import {
  mcpAuthTypes,
  mcpServerFormSchema,
  type McpAuthType,
  type McpServer,
  type McpServerFormValues,
  type McpServerStatus,
  type McpServerTestResponse,
} from "@/lib/validations/mcp";

const AUTH_TYPE_LABELS: Record<McpAuthType, string> = {
  oauth_client_credentials: "OAuth 2.0 Client Credentials",
  bearer: "Bearer Token",
  api_key: "API Key Header",
  none: "None",
};

const EMPTY_FORM_VALUES: McpServerFormValues = {
  name: "",
  url: "",
  authType: "oauth_client_credentials",
  isActive: true,
  token: "",
  headerName: "X-API-Key",
  apiKey: "",
  tokenUrl: "",
  clientId: "",
  clientSecret: "",
  scope: "",
  audience: "",
};

function getAuthHint(server: McpServer): string | null {
  if (server.authType === "oauth_client_credentials") {
    return server.authMetadata.secretHint ?? server.authMetadata.clientId ?? null;
  }
  if (server.authType === "bearer") {
    return server.authMetadata.tokenHint ?? null;
  }
  if (server.authType === "api_key") {
    if (server.authMetadata.headerName && server.authMetadata.keyHint) {
      return `${server.authMetadata.headerName} (${server.authMetadata.keyHint})`;
    }
    return server.authMetadata.headerName ?? null;
  }
  return null;
}

function McpStatusBadge({ status }: { status: McpServerStatus }) {
  if (status === "connected") {
    return (
      <Badge variant="secondary" className="gap-1.5 rounded-md font-mono text-[11px]">
        <CheckCircle2Icon className="size-3" aria-hidden="true" />
        <span>Connected</span>
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge variant="destructive" className="gap-1.5 rounded-md font-mono text-[11px]">
        <CircleAlertIcon className="size-3" aria-hidden="true" />
        <span>Failed</span>
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1.5 rounded-md font-mono text-[11px]">
      <ClockIcon className="size-3" aria-hidden="true" />
      <span>Not tested</span>
    </Badge>
  );
}

export function McpServersPage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { isAdmin } = useTeamRole();

  const [formOpen, setFormOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<McpServer | null>(null);
  const [deletingServer, setDeletingServer] = useState<McpServer | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<McpServerTestResponse | null>(null);

  const {
    data: servers = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["mcp-servers"],
    queryFn: () => api.listMcpServers(),
  });

  const form = useForm<McpServerFormValues>({
    resolver: zodResolver(mcpServerFormSchema),
    defaultValues: EMPTY_FORM_VALUES,
  });

  const selectedAuthType = useWatch({
    control: form.control,
    name: "authType",
    defaultValue: "oauth_client_credentials",
  });

  function openCreateDialog() {
    setEditingServer(null);
    form.reset(EMPTY_FORM_VALUES);
    setFormOpen(true);
  }

  function openEditDialog(server: McpServer) {
    setEditingServer(server);
    form.reset({
      name: server.name,
      url: server.url,
      authType: server.authType,
      isActive: server.isActive,
      token: "",
      headerName: server.authMetadata.headerName ?? "X-API-Key",
      apiKey: "",
      tokenUrl: server.authMetadata.tokenUrl ?? "",
      clientId: server.authMetadata.clientId ?? "",
      clientSecret: "",
      scope: server.authMetadata.scope ?? "",
      audience: server.authMetadata.audience ?? "",
    });
    setFormOpen(true);
  }

  function buildAuthConfigPayload(values: McpServerFormValues) {
    if (values.authType === "none") {
      return undefined;
    }
    if (values.authType === "bearer") {
      return values.token ? { token: values.token } : undefined;
    }
    if (values.authType === "api_key") {
      return {
        headerName: values.headerName,
        ...(values.apiKey ? { apiKey: values.apiKey } : {}),
      };
    }
    return {
      tokenUrl: values.tokenUrl,
      clientId: values.clientId,
      ...(values.clientSecret ? { clientSecret: values.clientSecret } : {}),
      scope: values.scope,
      audience: values.audience,
    };
  }

  const saveMutation = useMutation({
    mutationFn: (values: McpServerFormValues) => {
      const authConfig = buildAuthConfigPayload(values);
      if (editingServer) {
        return api.updateMcpServer(editingServer.id, {
          name: values.name || undefined,
          url: values.url,
          authType: values.authType,
          isActive: values.isActive,
          authConfig,
        });
      }
      return api.createMcpServer({
        name: values.name || undefined,
        url: values.url,
        authType: values.authType,
        isActive: values.isActive,
        authConfig,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["mcp-servers"] });
      toast.success(editingServer ? "MCP server updated" : "MCP server connected");
      setFormOpen(false);
      setEditingServer(null);
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to save MCP server."));
    },
  });

  const testMutation = useMutation({
    mutationFn: (serverId: string) => {
      setTestingId(serverId);
      return api.testMcpServer(serverId);
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["mcp-servers"] });
      if (result.server.status === "connected") {
        toast.success(`Connected (${result.tools.length} tools available)`);
        setTestResult(result);
      } else {
        toast.error(
          resolveSafeErrorMessage(
            result.server.lastErrorCode ?? undefined,
            undefined,
            "Could not connect to this MCP server.",
          ),
        );
      }
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Could not test MCP connection."));
    },
    onSettled: () => {
      setTestingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (serverId: string) => api.deleteMcpServer(serverId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["mcp-servers"] });
      toast.success("MCP server removed");
      setDeletingServer(null);
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to delete MCP server."));
    },
  });

  return (
    <AppShell
      crumbs={[{ label: "MCP Servers" }]}
      onRefresh={() => {
        void refetch();
      }}
      isRefreshing={isFetching}
      actions={
        isAdmin ? (
          <Button size="sm" onClick={openCreateDialog}>
            <PlusIcon className="size-3.5" aria-hidden="true" />
            <span>Connect server</span>
          </Button>
        ) : null
      }
    >
      <div className="grid gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-sans text-xl font-bold tracking-tight">MCP Servers</h1>
          <p className="text-xs text-muted-foreground">
            Connect remote MCP servers for your compliance workflows. Credentials are encrypted at
            rest and never shown again after saving.
          </p>
        </div>

        {isError ? (
          <Card className="rounded-xl shadow-none">
            <CardContent className="py-8 text-center text-xs text-destructive">
              {getSafeErrorMessage(error, "Failed to load MCP servers.")}
            </CardContent>
          </Card>
        ) : isLoading ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="grid grid-cols-5 gap-4 border-b border-border px-4 py-2.5">
              <Skeleton className="h-3.5 w-24 rounded-sm" />
              <Skeleton className="h-3.5 w-28 rounded-sm" />
              <Skeleton className="h-3.5 w-20 rounded-sm" />
              <Skeleton className="h-3.5 w-20 rounded-sm" />
              <Skeleton className="ml-auto h-3.5 w-16 rounded-sm" />
            </div>
            <div className="divide-y divide-border">
              {[0, 1].map((row) => (
                <div key={row} className="grid grid-cols-5 items-center gap-4 px-4 py-3.5">
                  <Skeleton className="h-4 w-40 rounded-sm" />
                  <Skeleton className="h-5 w-32 rounded-md" />
                  <Skeleton className="h-5 w-20 rounded-md" />
                  <Skeleton className="h-4 w-20 rounded-sm" />
                  <Skeleton className="ml-auto h-6 w-16 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        ) : servers.length === 0 ? (
          <Card className="rounded-xl border-dashed shadow-none">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <PlugIcon className="size-5 text-muted-foreground" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium">No MCP servers connected</p>
                <p className="text-xs text-muted-foreground">
                  {isAdmin
                    ? "Connect a bank MCP endpoint using OAuth, a Bearer token, or an API key header."
                    : "Ask a team admin to connect your bank MCP servers."}
                </p>
              </div>
              {isAdmin ? (
                <Button size="sm" onClick={openCreateDialog}>
                  <PlusIcon className="size-3.5" aria-hidden="true" />
                  <span>Connect server</span>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="MCP servers table"
            className="overflow-x-auto rounded-xl border border-border bg-card"
          >
            <Table>
              <TableCaption className="sr-only">Connected MCP servers for this team</TableCaption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className="h-9 text-xs">
                    Server
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Authentication
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Status
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Last tested
                  </TableHead>
                  {isAdmin ? (
                    <TableHead scope="col" className="h-9 text-right text-xs">
                      Actions
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-b [&_tr:last-child]:border-border">
                {servers.map((server) => {
                  const hint = getAuthHint(server);
                  const isTesting = testingId === server.id;
                  return (
                    <TableRow key={server.id}>
                      <TableCell className="max-w-xs py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{server.name}</span>
                          {!server.isActive ? (
                            <Badge variant="outline" className="rounded-md font-mono text-[10px]">
                              Disabled
                            </Badge>
                          ) : null}
                        </div>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {server.url}
                        </p>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs">{AUTH_TYPE_LABELS[server.authType]}</span>
                          {hint ? (
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {hint}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5">
                        {server.status === "failed" && server.lastErrorCode ? (
                          <Tooltip>
                            <TooltipTrigger render={<span className="inline-flex" />}>
                              <McpStatusBadge status={server.status} />
                            </TooltipTrigger>
                            <TooltipContent>
                              {resolveSafeErrorMessage(server.lastErrorCode)}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <McpStatusBadge status={server.status} />
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 font-mono text-xs tabular-nums text-muted-foreground">
                        {server.lastTestedAt ? formatShortDate(server.lastTestedAt) : "Never"}
                      </TableCell>
                      {isAdmin ? (
                        <TableCell className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    disabled={isTesting}
                                    aria-label={`Test connection for ${server.name}`}
                                    onClick={() => testMutation.mutate(server.id)}
                                  />
                                }
                              >
                                <RefreshCwIcon
                                  className={`size-3.5 ${isTesting ? "animate-spin" : ""}`}
                                  aria-hidden="true"
                                />
                              </TooltipTrigger>
                              <TooltipContent>Test connection</TooltipContent>
                            </Tooltip>

                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Edit ${server.name}`}
                              onClick={() => openEditDialog(server)}
                            >
                              <PencilIcon className="size-3.5" aria-hidden="true" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Delete ${server.name}`}
                              onClick={() => setDeletingServer(server)}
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
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) {
            setFormOpen(false);
            setEditingServer(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold tracking-tight">
              {editingServer ? `Edit ${editingServer.name}` : "Connect MCP server"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Enter your remote MCP endpoint and authentication credentials.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
            className="grid gap-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="mcp-name">Server label</Label>
                <Input id="mcp-name" placeholder="Core Banking MCP" {...form.register("name")} />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="mcp-auth-type" required>
                  Authentication
                </Label>
                <Controller
                  control={form.control}
                  name="authType"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        if (value) {
                          field.onChange(value);
                        }
                      }}
                    >
                      <SelectTrigger id="mcp-auth-type" className="w-full rounded-lg">
                        <SelectValue>{AUTH_TYPE_LABELS[field.value]}</SelectValue>
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        {mcpAuthTypes.map((type) => (
                          <SelectItem key={type} value={type}>
                            {AUTH_TYPE_LABELS[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="mcp-url" required>
                Endpoint URL
              </Label>
              <Input
                id="mcp-url"
                type="url"
                className="font-mono text-xs"
                placeholder="https://mcp.bank.example.com/mcp"
                {...form.register("url")}
              />
              {form.formState.errors.url ? (
                <p className="text-xs text-destructive">{form.formState.errors.url.message}</p>
              ) : null}
            </div>

            {selectedAuthType === "bearer" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="mcp-bearer-token" required={!editingServer}>
                  Bearer token
                </Label>
                <Input
                  id="mcp-bearer-token"
                  type="password"
                  autoComplete="new-password"
                  className="font-mono text-xs"
                  placeholder={
                    editingServer?.authType === "bearer"
                      ? "Leave blank to keep existing token"
                      : "Paste bearer token"
                  }
                  {...form.register("token")}
                />
              </div>
            ) : null}

            {selectedAuthType === "api_key" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="mcp-header-name" required>
                    Header name
                  </Label>
                  <Input
                    id="mcp-header-name"
                    className="font-mono text-xs"
                    placeholder="X-API-Key"
                    {...form.register("headerName")}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="mcp-api-key" required={!editingServer}>
                    API key
                  </Label>
                  <Input
                    id="mcp-api-key"
                    type="password"
                    autoComplete="new-password"
                    className="font-mono text-xs"
                    placeholder={
                      editingServer?.authType === "api_key"
                        ? "Leave blank to keep existing key"
                        : "Paste API key"
                    }
                    {...form.register("apiKey")}
                  />
                </div>
              </div>
            ) : null}

            {selectedAuthType === "oauth_client_credentials" ? (
              <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="mcp-token-url" required>
                    Token URL
                  </Label>
                  <Input
                    id="mcp-token-url"
                    type="url"
                    className="font-mono text-xs"
                    placeholder="https://auth.bank.example.com/oauth/token"
                    {...form.register("tokenUrl")}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="mcp-client-id" required>
                      Client ID
                    </Label>
                    <Input
                      id="mcp-client-id"
                      className="font-mono text-xs"
                      placeholder="circulex-client"
                      {...form.register("clientId")}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="mcp-client-secret" required={!editingServer}>
                      Client secret
                    </Label>
                    <Input
                      id="mcp-client-secret"
                      type="password"
                      autoComplete="new-password"
                      className="font-mono text-xs"
                      placeholder={
                        editingServer?.authType === "oauth_client_credentials"
                          ? "Leave blank to keep existing secret"
                          : "Paste client secret"
                      }
                      {...form.register("clientSecret")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="mcp-oauth-scope">Scope</Label>
                    <Input
                      id="mcp-oauth-scope"
                      className="font-mono text-xs"
                      placeholder="mcp:read"
                      {...form.register("scope")}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="mcp-oauth-audience">Audience</Label>
                    <Input
                      id="mcp-oauth-audience"
                      className="font-mono text-xs"
                      placeholder="https://mcp.bank.example.com"
                      {...form.register("audience")}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Label
                  htmlFor="mcp-is-active"
                  className="flex cursor-pointer items-center gap-2 text-xs font-normal"
                >
                  <Checkbox
                    id="mcp-is-active"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                  <span>Enable this connection for workspace workflows</span>
                </Label>
              )}
            />

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                    <span>Saving</span>
                  </>
                ) : (
                  <span>{editingServer ? "Save changes" : "Connect server"}</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(testResult)}
        onOpenChange={(open) => {
          if (!open) {
            setTestResult(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <WrenchIcon className="size-4 text-muted-foreground" aria-hidden="true" />
              <span>{testResult?.serverName ?? testResult?.server.name}</span>
              {testResult?.serverVersion ? (
                <Badge variant="outline" className="rounded-md font-mono text-[10px]">
                  {testResult.serverVersion}
                </Badge>
              ) : null}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Live tools reported by this MCP server.
            </DialogDescription>
          </DialogHeader>

          {testResult?.tools.length === 0 ? (
            <p className="py-4 text-xs text-muted-foreground">
              Handshake succeeded, but this server returned no tools.
            </p>
          ) : (
            <ScrollArea className="max-h-80 pr-2">
              <div className="grid gap-2">
                {testResult?.tools.map((tool) => (
                  <div
                    key={tool.name}
                    className="rounded-lg border border-border bg-muted/30 px-3 py-2.5"
                  >
                    <p className="font-mono text-xs font-medium">{tool.name}</p>
                    {tool.description ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">{tool.description}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingServer)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingServer(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete MCP server</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {deletingServer?.name} and its stored credentials.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deletingServer) {
                  deleteMutation.mutate(deletingServer.id);
                }
              }}
            >
              {deleteMutation.isPending ? "Deleting" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
