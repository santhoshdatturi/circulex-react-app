import { useEffect, useRef } from "react";
import { useAuth, useOrganization } from "@clerk/react";
import { Loader2Icon } from "lucide-react";
import { Navigate, Route, Routes } from "react-router";
import { WorkspaceLayout } from "@/components/workspace-layout";
import { useApi } from "@/hooks/use-api";
import { AgentTokensPage } from "@/pages/agent-tokens-page";
import { AuthPage } from "@/pages/auth-page";
import { CircularDetailPage } from "@/pages/circular-detail-page";
import { CircularsPage } from "@/pages/circulars-page";
import { GitHubCallbackPage } from "@/pages/github-callback-page";
import { McpServersPage } from "@/pages/mcp-servers-page";
import { RepositoriesPage } from "@/pages/repositories-page";
import { TeamOnboardingPage } from "@/pages/team-onboarding-page";
import { UsagePage } from "@/pages/usage-page";

function FullscreenLoading({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}

function App() {
  const { isLoaded: isAuthLoaded, isSignedIn, userId } = useAuth();
  const { isLoaded: isOrgLoaded, organization } = useOrganization();
  const api = useApi();
  const syncedUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!import.meta.env.DEV || !isSignedIn || !userId) {
      return;
    }
    if (syncedUserRef.current === userId) {
      return;
    }
    syncedUserRef.current = userId;
    api.syncDevSession().catch(() => {
      // Dev fallback sync; production relies on Clerk webhooks
    });
  }, [api, isSignedIn, userId]);

  if (!isAuthLoaded) {
    return <FullscreenLoading label="Loading session" />;
  }

  if (!isSignedIn) {
    return <AuthPage />;
  }

  if (!isOrgLoaded) {
    return <FullscreenLoading label="Loading team workspace" />;
  }

  if (!organization) {
    return <TeamOnboardingPage />;
  }

  return (
    <Routes>
      <Route element={<WorkspaceLayout />}>
        <Route path="/" element={<Navigate to="/circulars" replace />} />
        <Route path="/circulars" element={<CircularsPage />} />
        <Route path="/circulars/:circularId" element={<CircularDetailPage />} />
        <Route path="/repositories" element={<RepositoriesPage />} />
        <Route path="/mcp-servers" element={<McpServersPage />} />
        <Route path="/usage" element={<UsagePage />} />
        <Route path="/agent-tokens" element={<AgentTokensPage />} />
        <Route path="/github/callback" element={<GitHubCallbackPage />} />
        <Route path="*" element={<Navigate to="/circulars" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
