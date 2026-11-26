import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlertIcon, Loader2Icon } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { getSafeErrorMessage } from "@/lib/format";

export function GitHubCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const api = useApi();
  const queryClient = useQueryClient();
  const triggeredRef = useRef(false);

  const rawId = searchParams.get("installation_id");
  const state = searchParams.get("state");
  const code = searchParams.get("code");
  const parsedId = rawId ? Number.parseInt(rawId, 10) : Number.NaN;
  const isValidId = Number.isFinite(parsedId) && parsedId > 0;

  const [asyncError, setAsyncError] = useState<string | null>(null);
  const errorMessage = !isValidId
    ? "This GitHub installation link is invalid or incomplete. Please try connecting again."
    : asyncError;

  useEffect(() => {
    if (!isValidId || triggeredRef.current) {
      return;
    }
    triggeredRef.current = true;

    void (async () => {
      try {
        await api.completeGitHubCallback({
          githubInstallationId: parsedId,
          state,
          code,
        });
        await queryClient.invalidateQueries({ queryKey: ["github"] });
        toast.success("GitHub App connected");
        void navigate("/repositories", { replace: true });
      } catch (err) {
        setAsyncError(getSafeErrorMessage(err, "Could not complete GitHub App installation."));
      }
    })();
  }, [api, code, isValidId, navigate, parsedId, queryClient, state]);

  return (
    <AppShell
      crumbs={[{ label: "Repositories", to: "/repositories" }, { label: "GitHub callback" }]}
    >
      <div className="mx-auto max-w-md py-12">
        {errorMessage ? (
          <div className="grid gap-4">
            <Alert variant="destructive">
              <CircleAlertIcon className="size-4" aria-hidden="true" />
              <AlertTitle>GitHub connection failed</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
            <div>
              <Button variant="outline" size="sm" render={<Link to="/repositories" />}>
                Back to repositories
              </Button>
            </div>
          </div>
        ) : (
          <Card className="rounded-xl shadow-none">
            <CardContent className="flex items-center gap-3 py-8">
              <Loader2Icon
                className="size-4 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="text-sm font-medium">Linking GitHub App installation</p>
                <p className="text-xs text-muted-foreground">
                  Verifying installation permissions with GitHub
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
