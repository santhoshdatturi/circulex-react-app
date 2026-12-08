import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { ApiError, createApiClient, uploadFileToPresignedUrl } from "@/lib/api";
import { AppErrorCode, ERROR_MESSAGES, resolveSafeErrorMessage } from "@/lib/errors";
import { getSafeErrorMessage } from "@/lib/format";

interface UploadProgressLike {
  lengthComputable: boolean;
  loaded: number;
  total: number;
}

interface MockXhrInstance {
  method: string;
  url: string;
  timeout: number;
  status: number;
  headers: Record<string, string>;
  sentBody: File | null;
  upload: {
    onprogress: ((event: UploadProgressLike) => void) | null;
  };
  onload: (() => void) | null;
  onerror: (() => void) | null;
  ontimeout: (() => void) | null;
  onabort: (() => void) | null;
  open: (method: string, url: string) => void;
  setRequestHeader: (name: string, value: string) => void;
  send: (body: File) => void;
}

const TECHNICAL_JARGON = /\b(s3|cors|xhr|http|403|413|500|503|presigned)\b/i;

function installMockXhr() {
  const instances: MockXhrInstance[] = [];

  class MockXMLHttpRequest implements MockXhrInstance {
    method = "";
    url = "";
    timeout = 0;
    status = 0;
    headers: Record<string, string> = {};
    sentBody: File | null = null;
    upload: {
      onprogress: ((event: UploadProgressLike) => void) | null;
    } = { onprogress: null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    ontimeout: (() => void) | null = null;
    onabort: (() => void) | null = null;

    constructor() {
      instances.push(this);
    }

    open(method: string, url: string) {
      this.method = method;
      this.url = url;
    }

    setRequestHeader(name: string, value: string) {
      this.headers[name] = value;
    }

    send(body: File) {
      this.sentBody = body;
    }
  }

  vi.stubGlobal("XMLHttpRequest", MockXMLHttpRequest);
  return instances;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("uploadFileToPresignedUrl", () => {
  it("uploads via PUT with aligned Content-Type and reports progress", async () => {
    const instances = installMockXhr();
    const progressValues: number[] = [];
    const file = new File(["pdf bytes"], "circular.pdf", { type: "" });

    const promise = uploadFileToPresignedUrl(
      "https://storage.example.com/upload",
      file,
      (percent) => progressValues.push(percent),
      "application/pdf",
    );

    const xhr = instances[0];
    expect(xhr).toBeDefined();
    if (!xhr) {
      return;
    }

    expect(xhr.method).toBe("PUT");
    expect(xhr.url).toBe("https://storage.example.com/upload");
    expect(xhr.headers["Content-Type"]).toBe("application/pdf");
    expect(xhr.timeout).toBe(120_000);

    xhr.upload.onprogress?.({
      lengthComputable: true,
      loaded: 50,
      total: 100,
    });
    xhr.status = 200;
    xhr.onload?.();

    await expect(promise).resolves.toBeUndefined();
    expect(progressValues).toEqual([50]);
  });

  it.each([
    { trigger: "onerror" as const, status: 0, expectedCode: "network_error" },
    { trigger: "ontimeout" as const, status: 0, expectedCode: "upload_timeout" },
    { trigger: "onabort" as const, status: 0, expectedCode: "upload_aborted" },
    { trigger: "onload" as const, status: 403, expectedCode: "upload_forbidden" },
    { trigger: "onload" as const, status: 413, expectedCode: "file_too_large" },
    { trigger: "onload" as const, status: 503, expectedCode: "storage_unavailable" },
  ])(
    "returns a helpful non-technical message on $trigger (status $status)",
    async ({ trigger, status, expectedCode }) => {
      const instances = installMockXhr();
      const file = new File(["content"], "policy.pdf", { type: "application/pdf" });

      const promise = uploadFileToPresignedUrl("https://storage.example.com/upload", file);
      const xhr = instances[0];
      expect(xhr).toBeDefined();
      if (!xhr) {
        return;
      }

      xhr.status = status;
      xhr[trigger]?.();

      let captured: unknown;
      try {
        await promise;
      } catch (err) {
        captured = err;
      }

      expect(captured).toBeInstanceOf(ApiError);
      if (captured instanceof ApiError) {
        expect(captured.code).toBe(expectedCode);
        expect(getSafeErrorMessage(captured)).not.toMatch(TECHNICAL_JARGON);
      }
    },
  );
});

describe("createApiClient network and storage errors", () => {
  it("converts fetch failure into a helpful network message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const api = createApiClient(async () => "token");

    let captured: unknown;
    try {
      await api.createUploadUrl({
        filename: "policy.pdf",
        mimeType: "application/pdf",
      });
    } catch (err) {
      captured = err;
    }

    expect(captured).toBeInstanceOf(ApiError);
    if (captured instanceof ApiError) {
      expect(captured.code).toBe("network_error");
      expect(getSafeErrorMessage(captured)).toBe(ERROR_MESSAGES[AppErrorCode.NETWORK_ERROR]);
    }
  });

  it("maps error codes and suppresses raw backend secret-leaking messages", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: "dependency_unavailable",
              message: "GitHub App private key file was not found at /etc/secrets/key.pem",
            },
          }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    const api = createApiClient(async () => "token");

    let captured: unknown;
    try {
      await api.getGitHubInstallUrl();
    } catch (err) {
      captured = err;
    }

    expect(captured).toBeInstanceOf(ApiError);
    expect(getSafeErrorMessage(captured)).toBe(ERROR_MESSAGES[AppErrorCode.DEPENDENCY_UNAVAILABLE]);
    expect(getSafeErrorMessage(captured)).not.toMatch(/private key|pem|secrets/i);
  });

  it("maps unknown backend codes via HTTP status codes cleanly", () => {
    expect(resolveSafeErrorMessage("unmapped_code", 403)).toBe(
      ERROR_MESSAGES[AppErrorCode.FORBIDDEN],
    );
    expect(resolveSafeErrorMessage("unmapped_code", 404)).toBe(
      ERROR_MESSAGES[AppErrorCode.NOT_FOUND],
    );
    expect(resolveSafeErrorMessage("unmapped_code", 502)).toBe(
      ERROR_MESSAGES[AppErrorCode.EXTERNAL_SERVICE_FAILED],
    );
  });

  it("maps MCP error codes cleanly and validates MCP test response", async () => {
    expect(resolveSafeErrorMessage(AppErrorCode.MCP_UNSAFE_URL)).toBe(
      ERROR_MESSAGES[AppErrorCode.MCP_UNSAFE_URL],
    );
    expect(resolveSafeErrorMessage(AppErrorCode.MCP_AUTH_FAILED)).toBe(
      ERROR_MESSAGES[AppErrorCode.MCP_AUTH_FAILED],
    );

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            server: {
              id: "srv-1",
              team_id: "org-1",
              created_by_id: "usr-1",
              name: "Core Banking MCP",
              url: "https://mcp.bank.example.com/mcp",
              transport: "streamable_http",
              auth_type: "oauth_client_credentials",
              auth_metadata: {
                token_url: "https://auth.bank.example.com/oauth/token",
                client_id: "circulex-ec2",
                secret_hint: "••••7890",
              },
              is_active: true,
              status: "connected",
              last_error_code: null,
              last_tested_at: "2026-12-08T07:00:00Z",
              created_at: "2026-12-08T06:55:00Z",
              updated_at: "2026-12-08T07:00:00Z",
            },
            server_name: "bank-core-mcp",
            server_version: "1.2.0",
            tools: [{ name: "list_policies", description: "List compliance rules" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const api = createApiClient(async () => "token");
    const result = await api.testMcpServer("srv-1");
    expect(result.server.status).toBe("connected");
    expect(result.server.authMetadata.secretHint).toBe("••••7890");
    expect(result.serverName).toBe("bank-core-mcp");
    expect(result.tools).toEqual([{ name: "list_policies", description: "List compliance rules" }]);
  });
});
