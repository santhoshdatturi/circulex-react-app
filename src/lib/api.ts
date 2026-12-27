import { z } from "zod";
import type { TeamRole } from "@/hooks/use-team-role";
import { env } from "@/lib/env";
import { AppErrorCode, ERROR_MESSAGES, resolveSafeErrorMessage } from "@/lib/errors";
import {
  agentTokenCreateResponseSchema,
  agentTokenSchema,
  type AgentToken,
  type AgentTokenCreateResponse,
} from "@/lib/validations/agent-token";
import {
  circularSchema,
  complianceReportSchema,
  parameterProposalSchema,
  type Circular,
  type CircularFormValues,
  type CircularStatus,
  type ComplianceReport,
  type ParameterProposal,
} from "@/lib/validations/circular";
import {
  downloadUrlResponseSchema,
  uploadUrlResponseSchema,
  type DownloadUrlResponse,
  type StorageScope,
  type UploadUrlResponse,
} from "@/lib/validations/file";
import {
  connectedRepositorySchema,
  githubInstallationSchema,
  githubInstallUrlSchema,
  type ConnectedRepository,
  type GitHubInstallation,
} from "@/lib/validations/github";
import {
  mcpServerSchema,
  mcpServerTestResponseSchema,
  type McpAuthType,
  type McpServer,
  type McpServerTestResponse,
  type McpTransport,
} from "@/lib/validations/mcp";
import {
  circularUsageSchema,
  settleTeamBillsSchema,
  teamUsageSummarySchema,
  type CircularUsage,
  type SettleTeamBillsResponse,
  type TeamUsageSummary,
} from "@/lib/validations/usage";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type TokenGetter = () => Promise<string | null>;

export function createApiClient(getToken: TokenGetter) {
  async function request<T>(
    path: string,
    options: RequestInit & { schema?: z.ZodType<T> } = {},
  ): Promise<T> {
    const token = await getToken();
    const headers = new Headers(options.headers);
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    if (options.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    let response: Response;
    try {
      response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
        ...options,
        headers,
      });
    } catch {
      throw new ApiError(
        ERROR_MESSAGES[AppErrorCode.NETWORK_ERROR] ??
          "Unable to complete the request right now. Check your internet connection and try again.",
        AppErrorCode.NETWORK_ERROR,
        0,
      );
    }

    if (!response.ok) {
      let code: string = AppErrorCode.REQUEST_FAILED;
      try {
        const parsed = errorEnvelopeSchema.safeParse(await response.json());
        if (parsed.success) {
          code = parsed.data.error.code;
        }
      } catch {
        // Fallback to HTTP status mapping
      }
      const safeMessage = resolveSafeErrorMessage(code, response.status);
      throw new ApiError(safeMessage, code, response.status);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const data: unknown = await response.json();
    if (options.schema) {
      return options.schema.parse(data);
    }
    return data as T;
  }

  return {
    syncDevSession(): Promise<void> {
      return request<void>("/auth/session", { method: "POST" });
    },

    createUploadUrl(payload: {
      filename: string;
      mimeType: string;
      scope?: StorageScope;
    }): Promise<UploadUrlResponse> {
      return request("/files/upload-url", {
        method: "POST",
        body: JSON.stringify({
          filename: payload.filename,
          mime_type: payload.mimeType,
          scope: payload.scope ?? "circulars",
        }),
        schema: uploadUrlResponseSchema,
      });
    },

    getDownloadUrl(fileId: string): Promise<DownloadUrlResponse> {
      return request(`/files/${fileId}/download-url`, {
        schema: downloadUrlResponseSchema,
      });
    },

    deleteFile(fileId: string): Promise<void> {
      return request<void>(`/files/${fileId}`, { method: "DELETE" });
    },

    listCirculars(status?: CircularStatus): Promise<Circular[]> {
      const params = new URLSearchParams();
      if (status) {
        params.set("status", status);
      }
      const query = params.toString();
      return request(`/circulars${query ? `?${query}` : ""}`, {
        schema: z.array(circularSchema),
      });
    },

    getCircular(circularId: string): Promise<Circular> {
      return request(`/circulars/${circularId}`, {
        schema: circularSchema,
      });
    },

    createCircular(payload: {
      title?: string;
      regulator: string;
      referenceNumber: string;
      notes: string;
      repositoryIds: string[];
      fileId?: string | null;
      sourceUrl?: string | null;
    }): Promise<Circular> {
      return request("/circulars", {
        method: "POST",
        body: JSON.stringify({
          title: payload.title?.trim() || null,
          regulator: payload.regulator || null,
          reference_number: payload.referenceNumber || null,
          notes: payload.notes || null,
          file_id: payload.fileId ?? null,
          source_url: payload.sourceUrl ?? null,
          repository_ids: payload.repositoryIds,
        }),
        schema: circularSchema,
      });
    },

    updateCircular(circularId: string, payload: CircularFormValues): Promise<Circular> {
      return request(`/circulars/${circularId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: payload.title,
          regulator: payload.regulator || null,
          reference_number: payload.referenceNumber || null,
          notes: payload.notes || null,
          repository_ids: payload.repositoryIds,
        }),
        schema: circularSchema,
      });
    },

    deleteCircular(circularId: string): Promise<void> {
      return request<void>(`/circulars/${circularId}`, { method: "DELETE" });
    },

    retryCircular(circularId: string): Promise<Circular> {
      return request(`/circulars/${circularId}/retry`, {
        method: "POST",
        schema: circularSchema,
      });
    },

    getCircularReport(circularId: string): Promise<ComplianceReport> {
      return request(`/circulars/${circularId}/report`, {
        schema: complianceReportSchema,
      });
    },

    submitParameterProposal(
      circularId: string,
      proposalId: string,
      payload: { proposedValue?: string; note?: string },
    ): Promise<ParameterProposal> {
      return request(
        `/circulars/${circularId}/parameter-proposals/${encodeURIComponent(proposalId)}/submit`,
        {
          method: "POST",
          body: JSON.stringify({
            proposed_value: payload.proposedValue ?? null,
            note: payload.note ?? null,
          }),
          schema: parameterProposalSchema,
        },
      );
    },

    decideParameterProposal(
      circularId: string,
      proposalId: string,
      payload: { decision: "approve" | "reject"; note?: string },
    ): Promise<ParameterProposal> {
      return request(
        `/circulars/${circularId}/parameter-proposals/${encodeURIComponent(proposalId)}/decide`,
        {
          method: "POST",
          body: JSON.stringify({
            decision: payload.decision,
            note: payload.note ?? null,
          }),
          schema: parameterProposalSchema,
        },
      );
    },

    applyParameterProposal(
      circularId: string,
      proposalId: string,
      payload: { note?: string },
    ): Promise<ParameterProposal> {
      return request(
        `/circulars/${circularId}/parameter-proposals/${encodeURIComponent(proposalId)}/apply`,
        {
          method: "POST",
          body: JSON.stringify({
            note: payload.note ?? null,
          }),
          schema: parameterProposalSchema,
        },
      );
    },

    async getGitHubInstallUrl(): Promise<string> {
      const res = await request("/github/install-url", {
        schema: githubInstallUrlSchema,
      });
      return res.installUrl;
    },

    completeGitHubCallback(payload: {
      githubInstallationId: number;
      state?: string | null;
      code?: string | null;
    }): Promise<GitHubInstallation> {
      return request("/github/installations/callback", {
        method: "POST",
        body: JSON.stringify({
          github_installation_id: payload.githubInstallationId,
          state: payload.state ?? null,
          code: payload.code ?? null,
        }),
        schema: githubInstallationSchema,
      });
    },

    listGitHubInstallations(): Promise<GitHubInstallation[]> {
      return request("/github/installations", {
        schema: z.array(githubInstallationSchema),
      });
    },

    syncGitHubInstallation(installationId: string): Promise<ConnectedRepository[]> {
      return request(`/github/installations/${installationId}/sync`, {
        method: "POST",
        schema: z.array(connectedRepositorySchema),
      });
    },

    disconnectGitHubInstallation(installationId: string): Promise<void> {
      return request<void>(`/github/installations/${installationId}`, {
        method: "DELETE",
      });
    },

    listConnectedRepositories(): Promise<ConnectedRepository[]> {
      return request("/github/repositories", {
        schema: z.array(connectedRepositorySchema),
      });
    },

    updateConnectedRepository(
      repositoryId: string,
      payload: { defaultBranch: string },
    ): Promise<ConnectedRepository> {
      return request(`/github/repositories/${repositoryId}`, {
        method: "PATCH",
        body: JSON.stringify({ default_branch: payload.defaultBranch }),
        schema: connectedRepositorySchema,
      });
    },

    listMcpServers(): Promise<McpServer[]> {
      return request("/mcp-servers", {
        schema: z.array(mcpServerSchema),
      });
    },

    createMcpServer(payload: {
      name?: string;
      url: string;
      transport?: McpTransport;
      authType: McpAuthType;
      isActive?: boolean;
      authConfig?: {
        token?: string;
        headerName?: string;
        apiKey?: string;
        tokenUrl?: string;
        clientId?: string;
        clientSecret?: string;
        scope?: string;
        audience?: string;
      };
    }): Promise<McpServer> {
      return request("/mcp-servers", {
        method: "POST",
        body: JSON.stringify({
          name: payload.name || undefined,
          url: payload.url,
          transport: payload.transport ?? "streamable_http",
          auth_type: payload.authType,
          is_active: payload.isActive ?? true,
          auth_config: payload.authConfig
            ? {
                token: payload.authConfig.token || undefined,
                header_name: payload.authConfig.headerName || undefined,
                api_key: payload.authConfig.apiKey || undefined,
                token_url: payload.authConfig.tokenUrl || undefined,
                client_id: payload.authConfig.clientId || undefined,
                client_secret: payload.authConfig.clientSecret || undefined,
                scope: payload.authConfig.scope || undefined,
                audience: payload.authConfig.audience || undefined,
              }
            : undefined,
        }),
        schema: mcpServerSchema,
      });
    },

    updateMcpServer(
      serverId: string,
      payload: {
        name?: string;
        url?: string;
        authType?: McpAuthType;
        isActive?: boolean;
        authConfig?: {
          token?: string;
          headerName?: string;
          apiKey?: string;
          tokenUrl?: string;
          clientId?: string;
          clientSecret?: string;
          scope?: string;
          audience?: string;
        };
      },
    ): Promise<McpServer> {
      return request(`/mcp-servers/${serverId}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.url !== undefined ? { url: payload.url } : {}),
          ...(payload.authType !== undefined ? { auth_type: payload.authType } : {}),
          ...(payload.isActive !== undefined ? { is_active: payload.isActive } : {}),
          ...(payload.authConfig
            ? {
                auth_config: {
                  ...(payload.authConfig.token ? { token: payload.authConfig.token } : {}),
                  ...(payload.authConfig.headerName !== undefined
                    ? { header_name: payload.authConfig.headerName }
                    : {}),
                  ...(payload.authConfig.apiKey ? { api_key: payload.authConfig.apiKey } : {}),
                  ...(payload.authConfig.tokenUrl !== undefined
                    ? { token_url: payload.authConfig.tokenUrl }
                    : {}),
                  ...(payload.authConfig.clientId !== undefined
                    ? { client_id: payload.authConfig.clientId }
                    : {}),
                  ...(payload.authConfig.clientSecret
                    ? { client_secret: payload.authConfig.clientSecret }
                    : {}),
                  ...(payload.authConfig.scope !== undefined
                    ? { scope: payload.authConfig.scope }
                    : {}),
                  ...(payload.authConfig.audience !== undefined
                    ? { audience: payload.authConfig.audience }
                    : {}),
                },
              }
            : {}),
        }),
        schema: mcpServerSchema,
      });
    },

    testMcpServer(serverId: string): Promise<McpServerTestResponse> {
      return request(`/mcp-servers/${serverId}/test`, {
        method: "POST",
        schema: mcpServerTestResponseSchema,
      });
    },

    deleteMcpServer(serverId: string): Promise<void> {
      return request<void>(`/mcp-servers/${serverId}`, {
        method: "DELETE",
      });
    },

    getTeamUsageSummary(): Promise<TeamUsageSummary> {
      return request("/usage/summary", {
        schema: teamUsageSummarySchema,
      });
    },

    settleTeamBills(): Promise<SettleTeamBillsResponse> {
      return request("/usage/settle", {
        method: "POST",
        schema: settleTeamBillsSchema,
      });
    },

    getCircularUsage(circularId: string): Promise<CircularUsage> {
      return request(`/circulars/${circularId}/usage`, {
        schema: circularUsageSchema,
      });
    },

    listAgentTokens(): Promise<AgentToken[]> {
      return request("/agent-tokens", {
        schema: z.array(agentTokenSchema),
      });
    },

    createAgentToken(input: {
      name: string;
      expiresInSeconds: number;
      role?: TeamRole;
    }): Promise<AgentTokenCreateResponse> {
      return request("/agent-tokens", {
        method: "POST",
        body: JSON.stringify({
          name: input.name,
          expires_in_seconds: input.expiresInSeconds,
          ...(input.role ? { role: input.role } : {}),
        }),
        schema: agentTokenCreateResponseSchema,
      });
    },

    revokeAgentToken(tokenId: string): Promise<AgentToken> {
      return request(`/agent-tokens/${tokenId}`, {
        method: "DELETE",
        schema: agentTokenSchema,
      });
    },
  };
}

function buildSafeApiError(code: string, status: number): ApiError {
  return new ApiError(resolveSafeErrorMessage(code, status), code, status);
}

function mapUploadStatusError(status: number): ApiError {
  if (status === 403) {
    return buildSafeApiError(AppErrorCode.UPLOAD_FORBIDDEN, status);
  }
  if (status === 413) {
    return buildSafeApiError(AppErrorCode.FILE_TOO_LARGE, status);
  }
  if (status >= 500) {
    return buildSafeApiError(AppErrorCode.STORAGE_UNAVAILABLE, status);
  }
  return buildSafeApiError(AppErrorCode.UPLOAD_FAILED, status);
}

export function uploadFileToPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
  contentType?: string,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(buildSafeApiError(AppErrorCode.UPLOAD_ABORTED, 0));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.timeout = 120_000;
    xhr.setRequestHeader("Content-Type", contentType || file.type || "application/pdf");

    const handleAbort = () => {
      xhr.abort();
    };
    const cleanup = () => {
      signal?.removeEventListener("abort", handleAbort);
    };
    signal?.addEventListener("abort", handleAbort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(mapUploadStatusError(xhr.status));
      }
    };

    xhr.onerror = () => {
      cleanup();
      reject(buildSafeApiError(AppErrorCode.NETWORK_ERROR, 0));
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(buildSafeApiError(AppErrorCode.UPLOAD_TIMEOUT, 0));
    };

    xhr.onabort = () => {
      cleanup();
      reject(buildSafeApiError(AppErrorCode.UPLOAD_ABORTED, 0));
    };

    xhr.send(file);
  });
}
