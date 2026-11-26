import { z } from "zod";
import { env } from "@/lib/env";
import {
  circularSchema,
  type Circular,
  type CircularFormValues,
  type CircularStatus,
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
  githubAvailableRepoSchema,
  githubInstallationSchema,
  githubInstallUrlSchema,
  type ConnectedRepository,
  type GitHubAvailableRepo,
  type GitHubInstallation,
} from "@/lib/validations/github";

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
        "Unable to reach the server. Check your internet connection and try again.",
        "network_error",
        0,
      );
    }

    if (!response.ok) {
      let message =
        response.status === 401 || response.status === 403
          ? "You do not have permission to perform this action."
          : response.status >= 500
            ? "Service is temporarily unavailable. Please try again shortly."
            : "Request could not be completed. Please try again.";
      let code = "request_failed";
      try {
        const parsed = errorEnvelopeSchema.safeParse(await response.json());
        if (parsed.success) {
          message = parsed.data.error.message;
          code = parsed.data.error.code;
        }
      } catch {
        // Fallback to safe generic message
      }
      throw new ApiError(message, code, response.status);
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

    createCircular(payload: CircularFormValues & { fileId: string }): Promise<Circular> {
      return request("/circulars", {
        method: "POST",
        body: JSON.stringify({
          title: payload.title,
          regulator: payload.regulator || null,
          reference_number: payload.referenceNumber || null,
          notes: payload.notes || null,
          file_id: payload.fileId,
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

    async getGitHubInstallUrl(): Promise<string> {
      const res = await request("/github/install-url", {
        schema: githubInstallUrlSchema,
      });
      return res.installUrl;
    },

    completeGitHubCallback(payload: {
      githubInstallationId: number;
      state?: string | null;
    }): Promise<GitHubInstallation> {
      return request("/github/installations/callback", {
        method: "POST",
        body: JSON.stringify({
          github_installation_id: payload.githubInstallationId,
          state: payload.state ?? null,
        }),
        schema: githubInstallationSchema,
      });
    },

    listGitHubInstallations(): Promise<GitHubInstallation[]> {
      return request("/github/installations", {
        schema: z.array(githubInstallationSchema),
      });
    },

    listAvailableRepositories(installationId: string): Promise<GitHubAvailableRepo[]> {
      return request(`/github/installations/${installationId}/available-repositories`, {
        schema: z.array(githubAvailableRepoSchema),
      });
    },

    disconnectGitHubInstallation(installationId: string): Promise<void> {
      return request<void>(`/github/installations/${installationId}`, {
        method: "DELETE",
      });
    },

    connectRepository(payload: {
      installationId: string;
      githubRepoId: number;
    }): Promise<ConnectedRepository> {
      return request("/github/repositories", {
        method: "POST",
        body: JSON.stringify({
          installation_id: payload.installationId,
          github_repo_id: payload.githubRepoId,
        }),
        schema: connectedRepositorySchema,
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

    disconnectRepository(repositoryId: string): Promise<void> {
      return request<void>(`/github/repositories/${repositoryId}`, {
        method: "DELETE",
      });
    },
  };
}

function mapUploadStatusError(status: number): ApiError {
  if (status === 403) {
    return new ApiError(
      "Your upload session expired or could not be authorized. Please try uploading again.",
      "upload_forbidden",
      status,
    );
  }
  if (status === 413) {
    return new ApiError(
      "This file exceeds the maximum allowed size. Please upload a smaller document.",
      "file_too_large",
      status,
    );
  }
  if (status >= 500) {
    return new ApiError(
      "Document storage is temporarily unavailable. Please try again in a moment.",
      "storage_unavailable",
      status,
    );
  }
  return new ApiError(
    "Could not finish uploading the file. Please try again.",
    "upload_failed",
    status,
  );
}

export function uploadFileToPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
  contentType?: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.timeout = 120_000;
    xhr.setRequestHeader("Content-Type", contentType || file.type || "application/pdf");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(mapUploadStatusError(xhr.status));
      }
    };

    xhr.onerror = () => {
      reject(
        new ApiError(
          "Unable to upload the file right now. Check your internet connection and try again.",
          "network_error",
          0,
        ),
      );
    };

    xhr.ontimeout = () => {
      reject(
        new ApiError(
          "The upload took too long and timed out. Please check your connection and try again.",
          "upload_timeout",
          0,
        ),
      );
    };

    xhr.onabort = () => {
      reject(new ApiError("The file upload was cancelled.", "upload_aborted", 0));
    };

    xhr.send(file);
  });
}
