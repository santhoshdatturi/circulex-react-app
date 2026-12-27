import { useEffect, useId, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  CopyIcon,
  KeyRoundIcon,
  Loader2Icon,
  PlusIcon,
  ShieldAlertIcon,
  Trash2Icon,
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
import { useApi } from "@/hooks/use-api";
import { TEAM_ROLE_LABELS, useTeamRole, type TeamRole } from "@/hooks/use-team-role";
import { env } from "@/lib/env";
import { formatShortDate, getSafeErrorMessage } from "@/lib/format";
import {
  ADMIN_MINTABLE_ROLES,
  AGENT_TOKEN_EXPIRY_PRESETS,
  EXPIRY_PRESET_LABELS,
  agentTokenFormSchema,
  resolveExpirySeconds,
  type AgentToken,
  type AgentTokenCreateResponse,
  type AgentTokenFormValues,
} from "@/lib/validations/agent-token";

function resolveBackendOrigin(apiBaseUrl: string): string {
  return apiBaseUrl
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/(?:api\/)?v1$/, "");
}

function resolveTokenStatus(token: AgentToken): {
  label: "Active" | "Revoked" | "Expired";
  variant: "secondary" | "destructive" | "outline";
} {
  if (token.revokedAt) {
    return { label: "Revoked", variant: "destructive" };
  }
  const expiresAtMs = Date.parse(token.expiresAt);
  if (!Number.isNaN(expiresAtMs) && expiresAtMs <= Date.now()) {
    return { label: "Expired", variant: "outline" };
  }
  return { label: "Active", variant: "secondary" };
}

function useCopyField() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function copy(key: string, value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copied to clipboard.`);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}.`);
    }
  }

  return { copiedKey, copy };
}

function CopyableSecretField({
  label,
  value,
  ariaLabel,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  ariaLabel: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <div className="flex items-center gap-2">
        <Input readOnly value={value} className="text-xs" aria-label={ariaLabel} />
        <Button type="button" variant="outline" size="sm" onClick={onCopy}>
          {copied ? (
            <CheckIcon className="size-3.5 text-emerald-500" aria-hidden="true" />
          ) : (
            <CopyIcon className="size-3.5" aria-hidden="true" />
          )}
          <span>Copy</span>
        </Button>
      </div>
    </div>
  );
}

function CreateTokenDialog({
  open,
  role,
  isAdmin,
  isSubmitting,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  role: TeamRole;
  isAdmin: boolean;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: AgentTokenFormValues) => void;
}) {
  const nameId = useId();
  const nameErrorId = useId();
  const roleId = useId();
  const expiryId = useId();
  const customDaysId = useId();
  const customDaysErrorId = useId();

  const form = useForm<AgentTokenFormValues>({
    resolver: zodResolver(agentTokenFormSchema),
    defaultValues: {
      name: "",
      role,
      expiryPreset: "2592000",
      customDays: "30",
    },
  });

  const expiryPreset = useWatch({
    control: form.control,
    name: "expiryPreset",
  });

  useEffect(() => {
    if (open) {
      form.reset({
        name: "",
        role,
        expiryPreset: "2592000",
        customDays: "30",
      });
    }
  }, [open, role, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold tracking-tight">
            Create agent token
          </DialogTitle>
          <DialogDescription className="text-xs">
            {isAdmin
              ? "Mint a signed A2A Bearer token for your team and choose which role permissions it carries."
              : `Mint a signed A2A Bearer token inheriting your ${TEAM_ROLE_LABELS[role]} role.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor={nameId} className="text-xs" required>
              Token name
            </Label>
            <Input
              id={nameId}
              placeholder="e.g. Compliance Evaluator Agent"
              autoComplete="off"
              aria-invalid={Boolean(form.formState.errors.name)}
              aria-describedby={form.formState.errors.name ? nameErrorId : undefined}
              {...form.register("name")}
            />
            {form.formState.errors.name ? (
              <p id={nameErrorId} className="text-xs text-destructive" role="alert">
                {form.formState.errors.name.message}
              </p>
            ) : null}
          </div>

          {isAdmin ? (
            <div className="grid gap-1.5">
              <Label htmlFor={roleId} className="text-xs" required>
                Role
              </Label>
              <Controller
                control={form.control}
                name="role"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      if (value) {
                        field.onChange(value);
                      }
                    }}
                  >
                    <SelectTrigger id={roleId} className="w-full rounded-lg">
                      <SelectValue>{TEAM_ROLE_LABELS[field.value]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {ADMIN_MINTABLE_ROLES.map((mintableRole) => (
                        <SelectItem key={mintableRole} value={mintableRole}>
                          {TEAM_ROLE_LABELS[mintableRole]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          ) : (
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Inherited permission scope:{" "}
              <span className="font-medium text-foreground">{TEAM_ROLE_LABELS[role]}</span>
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor={expiryId} className="text-xs" required>
              Expiration
            </Label>
            <Controller
              control={form.control}
              name="expiryPreset"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    if (value) {
                      field.onChange(value);
                    }
                  }}
                >
                  <SelectTrigger id={expiryId} className="w-full rounded-lg">
                    <SelectValue>{EXPIRY_PRESET_LABELS[field.value] ?? field.value}</SelectValue>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {AGENT_TOKEN_EXPIRY_PRESETS.map((preset) => (
                      <SelectItem key={preset.value} value={preset.value}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {expiryPreset === "custom" ? (
            <div className="grid gap-1.5">
              <Label htmlFor={customDaysId} className="text-xs" required>
                Custom lifetime (days, 1–365)
              </Label>
              <Input
                id={customDaysId}
                type="text"
                inputMode="numeric"
                aria-invalid={Boolean(form.formState.errors.customDays)}
                aria-describedby={form.formState.errors.customDays ? customDaysErrorId : undefined}
                {...form.register("customDays")}
              />
              {form.formState.errors.customDays ? (
                <p id={customDaysErrorId} className="text-xs text-destructive" role="alert">
                  {form.formState.errors.customDays.message}
                </p>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
                  <span>Creating</span>
                </>
              ) : (
                "Create token"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TokenRevealDialog({
  result,
  copiedKey,
  onCopy,
  onClose,
}: {
  result: AgentTokenCreateResponse | null;
  copiedKey: string | null;
  onCopy: (key: string, value: string, label: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={Boolean(result)}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold tracking-tight">
            Copy your agent bearer token
          </DialogTitle>
          <DialogDescription className="text-xs">
            This token will only be shown once. Store it securely in your external agent
            configuration.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Grants <strong>{TEAM_ROLE_LABELS[result.token.role]}</strong> access to this
                team&apos;s A2A skills until{" "}
                <strong>{formatShortDate(result.token.expiresAt)}</strong>.
              </span>
            </div>

            <CopyableSecretField
              label="Bearer token"
              value={result.accessToken}
              ariaLabel="Generated agent bearer token"
              copied={copiedKey === "access_token"}
              onCopy={() => onCopy("access_token", result.accessToken, "Bearer token")}
            />

            <CopyableSecretField
              label="Authorization header"
              value={`Authorization: Bearer ${result.accessToken}`}
              ariaLabel="Authorization header snippet"
              copied={copiedKey === "auth_header"}
              onCopy={() =>
                onCopy(
                  "auth_header",
                  `Authorization: Bearer ${result.accessToken}`,
                  "Authorization header",
                )
              }
            />
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AgentTokensPage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { role, isAdmin } = useTeamRole();
  const { copiedKey, copy } = useCopyField();

  const [createOpen, setCreateOpen] = useState(false);
  const [createdResult, setCreatedResult] = useState<AgentTokenCreateResponse | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<AgentToken | null>(null);

  const backendOrigin = resolveBackendOrigin(env.VITE_API_BASE_URL);
  const a2aRpcUrl = `${backendOrigin}/a2a`;

  const tokensQuery = useQuery({
    queryKey: ["agent-tokens"],
    queryFn: () => api.listAgentTokens(),
  });

  const createMutation = useMutation({
    mutationFn: (values: AgentTokenFormValues) =>
      api.createAgentToken({
        name: values.name.trim(),
        expiresInSeconds: resolveExpirySeconds(values),
        role: isAdmin ? values.role : undefined,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["agent-tokens"] });
      setCreateOpen(false);
      setCreatedResult(created);
      toast.success("Agent token created.");
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to create agent token."));
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (tokenId: string) => api.revokeAgentToken(tokenId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["agent-tokens"] });
      setRevokeTarget(null);
      toast.success("Agent token revoked.");
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Failed to revoke agent token."));
    },
  });

  const tokens = tokensQuery.data ?? [];

  return (
    <AppShell
      crumbs={[{ label: "Agent Tokens" }]}
      onRefresh={() => {
        void tokensQuery.refetch();
      }}
      isRefreshing={tokensQuery.isFetching}
      actions={
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <PlusIcon className="size-3.5" aria-hidden="true" />
          <span>Create token</span>
        </Button>
      }
    >
      <div className="grid gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-sans text-xl font-bold tracking-tight">Agent Tokens</h1>
          <p className="text-xs text-muted-foreground">
            Mint Bearer tokens for external A2A agents at{" "}
            <button
              type="button"
              aria-label="Copy A2A endpoint URL"
              onClick={() => void copy("rpc", a2aRpcUrl, "A2A endpoint URL")}
              className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
            >
              <span>{a2aRpcUrl}</span>
              {copiedKey === "rpc" ? (
                <CheckIcon className="size-3 text-emerald-500" aria-hidden="true" />
              ) : (
                <CopyIcon className="size-3 text-muted-foreground" aria-hidden="true" />
              )}
            </button>
            .{" "}
            {isAdmin
              ? "Admins can issue Admin, Analyst, or Reviewer tokens."
              : `Tokens inherit your ${TEAM_ROLE_LABELS[role]} role.`}
          </p>
        </div>

        {tokensQuery.isError ? (
          <Card className="rounded-xl shadow-none">
            <CardContent className="py-8 text-center text-xs text-destructive">
              {getSafeErrorMessage(tokensQuery.error, "Failed to load agent tokens.")}
            </CardContent>
          </Card>
        ) : tokensQuery.isLoading ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="grid grid-cols-7 gap-4 border-b border-border px-4 py-2.5">
              <Skeleton className="h-3.5 w-24 rounded-sm" />
              <Skeleton className="h-3.5 w-16 rounded-sm" />
              <Skeleton className="h-3.5 w-24 rounded-sm" />
              <Skeleton className="h-3.5 w-16 rounded-sm" />
              <Skeleton className="h-3.5 w-20 rounded-sm" />
              <Skeleton className="h-3.5 w-20 rounded-sm" />
              <Skeleton className="ml-auto h-3.5 w-16 rounded-sm" />
            </div>
            <div className="divide-y divide-border">
              {[0, 1].map((row) => (
                <div key={row} className="grid grid-cols-7 items-center gap-4 px-4 py-3.5">
                  <Skeleton className="h-4 w-32 rounded-sm" />
                  <Skeleton className="h-5 w-16 rounded-md" />
                  <Skeleton className="h-4 w-28 rounded-sm" />
                  <Skeleton className="h-5 w-16 rounded-md" />
                  <Skeleton className="h-4 w-20 rounded-sm" />
                  <Skeleton className="h-4 w-16 rounded-sm" />
                  <Skeleton className="ml-auto h-6 w-16 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        ) : tokens.length === 0 ? (
          <Card className="rounded-xl border-dashed shadow-none">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <KeyRoundIcon className="size-5 text-muted-foreground" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium">No agent tokens yet</p>
                <p className="text-xs text-muted-foreground">
                  Create a token to let an external A2A agent authenticate with your team.
                </p>
              </div>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <PlusIcon className="size-3.5" aria-hidden="true" />
                <span>Create token</span>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Agent tokens table"
            className="overflow-x-auto rounded-xl border border-border bg-card"
          >
            <Table>
              <TableCaption className="sr-only">
                Active, expired, and revoked A2A agent tokens for this workspace
              </TableCaption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className="h-9 text-xs">
                    Name
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Role
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Token
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Status
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Expires
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Last used
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-right text-xs">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-b [&_tr:last-child]:border-border">
                {tokens.map((item) => {
                  const statusInfo = resolveTokenStatus(item);
                  const isRevoked = Boolean(item.revokedAt);
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="py-2.5 text-sm font-medium">{item.name}</TableCell>
                      <TableCell className="py-2.5">
                        <Badge variant="outline" className="rounded-md text-[11px]">
                          {TEAM_ROLE_LABELS[item.role]}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2.5 text-xs text-muted-foreground">
                        {item.tokenPreview}
                      </TableCell>
                      <TableCell className="py-2.5">
                        <Badge variant={statusInfo.variant} className="rounded-md text-[11px]">
                          {statusInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2.5 text-xs text-muted-foreground">
                        {formatShortDate(item.expiresAt)}
                      </TableCell>
                      <TableCell className="py-2.5 text-xs text-muted-foreground">
                        {item.lastUsedAt ? formatShortDate(item.lastUsedAt) : "Never"}
                      </TableCell>
                      <TableCell className="py-2.5 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isRevoked || revokeMutation.isPending}
                          onClick={() => setRevokeTarget(item)}
                        >
                          <Trash2Icon className="size-3.5 text-destructive" aria-hidden="true" />
                          <span>Revoke</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <CreateTokenDialog
        open={createOpen}
        role={role}
        isAdmin={isAdmin}
        isSubmitting={createMutation.isPending}
        onOpenChange={setCreateOpen}
        onSubmit={(values) => createMutation.mutate(values)}
      />

      <TokenRevealDialog
        result={createdResult}
        copiedKey={copiedKey}
        onCopy={(key, value, label) => void copy(key, value, label)}
        onClose={() => setCreatedResult(null)}
      />

      <AlertDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRevokeTarget(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke agent token?</AlertDialogTitle>
            <AlertDialogDescription>
              Any external agent using{" "}
              <span className="font-medium text-foreground">{revokeTarget?.name}</span> will
              immediately lose A2A access. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={revokeMutation.isPending}
              onClick={() => {
                if (revokeTarget) {
                  revokeMutation.mutate(revokeTarget.id);
                }
              }}
            >
              Revoke token
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
