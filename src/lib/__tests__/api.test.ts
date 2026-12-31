import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { ApiError, createApiClient, uploadFileToPresignedUrl } from "@/lib/api";
import {
  AppErrorCode,
  ERROR_MESSAGES,
  resolveCircularFailureMessage,
  resolveLiveStageLabel,
  resolveSafeErrorMessage,
} from "@/lib/errors";
import { formatDuration, formatTokens, formatUsd, getSafeErrorMessage } from "@/lib/format";
import { circularSchema, complianceReportSchema } from "@/lib/validations/circular";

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
    expect(resolveSafeErrorMessage(AppErrorCode.CIRCULAR_TARGETS_REQUIRED)).toBe(
      ERROR_MESSAGES[AppErrorCode.CIRCULAR_TARGETS_REQUIRED],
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

  it("parses team usage summary, settle bills, and circular usage responses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            team_id: "org-1",
            ec2_compute_cost_usd: "1.250000",
            ebs_cost_usd: "0.050000",
            ai_cost_usd: "0.425000",
            a2a_ai_cost_usd: "0.005000",
            total_tokens: 15900,
            a2a_tokens: 500,
            total_cost_usd: "1.725000",
            outstanding_cost_usd: "1.725000",
            settled_cost_usd: "0.000000",
            has_outstanding_bills: true,
            circulars: [
              {
                circular_id: "circ-1",
                circular_deleted: false,
                circular_title: "RBI KYC Update",
                ec2_compute_cost_usd: "1.250000",
                ebs_cost_usd: "0.050000",
                ai_cost_usd: "0.420000",
                total_tokens: 15400,
                total_cost_usd: "1.720000",
                outstanding_cost_usd: "1.720000",
                settled_cost_usd: "0.000000",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            team_id: "org-1",
            settled_intervals: 2,
            settled_sandboxes: 1,
            settled_ai_events: 6,
            settled_a2a_events: 1,
            settled_amount_usd: "1.725000",
            remaining_outstanding_cost_usd: "0.000000",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            circular_id: "circ-1",
            circular_deleted: false,
            circular_title: "RBI KYC Update",
            ec2: {
              total_compute_seconds: 3600,
              total_billable_seconds: 3600,
              compute_cost_usd: "1.250000",
              ebs_cost_usd: "0.050000",
              total_ec2_cost_usd: "1.300000",
            },
            ai: {
              total_calls: 5,
              total_input_tokens: 10000,
              total_output_tokens: 5400,
              total_cached_input_tokens: 2000,
              total_tokens: 15400,
              total_ai_cost_usd: "0.420000",
            },
            agents: [
              {
                stage: "interpreter",
                calls: 2,
                input_tokens: 4000,
                output_tokens: 1400,
                cached_input_tokens: 500,
                total_tokens: 5400,
                models_used: ["gpt-4.1-mini"],
                estimated_cost_usd: "0.120000",
              },
              {
                stage: "coding_goose",
                calls: 3,
                input_tokens: 6000,
                output_tokens: 4000,
                cached_input_tokens: 1500,
                total_tokens: 10000,
                models_used: ["anthropic/claude-sonnet-4"],
                estimated_cost_usd: "0.300000",
              },
            ],
            total_cost_usd: "1.720000",
            outstanding_cost_usd: "0.000000",
            settled_cost_usd: "1.720000",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);
    const api = createApiClient(async () => "token");

    const summary = await api.getTeamUsageSummary();
    expect(summary.totalCostUsd).toBe(1.725);
    expect(summary.a2aAiCostUsd).toBe(0.005);
    expect(summary.a2aTokens).toBe(500);
    expect(summary.hasOutstandingBills).toBe(true);
    expect(summary.circulars[0]?.circularTitle).toBe("RBI KYC Update");

    const settled = await api.settleTeamBills();
    expect(settled.settledAmountUsd).toBe(1.725);
    expect(settled.settledIntervals).toBe(2);
    expect(settled.settledA2aEvents).toBe(1);

    const circularUsage = await api.getCircularUsage("circ-1");
    expect(circularUsage.ec2.totalEc2CostUsd).toBe(1.3);
    expect(circularUsage.ai.totalTokens).toBe(15400);
    expect(circularUsage.agents).toHaveLength(2);
    expect(circularUsage.agents[0]).toEqual({
      stage: "interpreter",
      calls: 2,
      inputTokens: 4000,
      outputTokens: 1400,
      cachedInputTokens: 500,
      totalTokens: 5400,
      modelsUsed: ["gpt-4.1-mini"],
      estimatedCostUsd: 0.12,
    });

    expect(formatUsd(1.72)).toBe("$1.72");
    expect(formatUsd(0.0042)).toBe("$0.0042");
    expect(formatDuration(3660)).toBe("1h 1m");
    expect(formatTokens(15400)).toBe("15,400");
  });

  it("parses circular error fields, live stage, and resolves safe failure labels", () => {
    const parsed = circularSchema.parse({
      id: "circ-1",
      team_id: "org-1",
      uploaded_by_id: "usr-1",
      file_id: null,
      source_url: "https://rbi.org.in/doc.pdf",
      title: "RBI Circular",
      regulator: "RBI",
      reference_number: null,
      notes: null,
      status: "failed",
      error_code: "url_unreachable",
      error_message: "Could not reach or download the circular from the provided URL.",
      failed_at: "2026-12-27T10:00:00Z",
      live_stage: null,
      live_stage_detail: null,
      temporal_workflow_id: "circular-ingest-circ-1",
      repositories: [
        {
          id: "cr-1",
          circular_id: "circ-1",
          repository_id: "repo-1",
          branch_name: null,
          pr_number: null,
          pr_url: null,
          status: "failed",
          error_code: "verification_failed",
          error_message: "Automated verification checks failed for org/repo.",
          created_at: "2026-12-27T09:50:00Z",
          updated_at: "2026-12-27T10:00:00Z",
        },
      ],
      created_at: "2026-12-27T09:50:00Z",
      updated_at: "2026-12-27T10:00:00Z",
    });

    expect(parsed.errorCode).toBe("url_unreachable");
    expect(parsed.errorMessage).toBe(
      "Could not reach or download the circular from the provided URL.",
    );
    expect(parsed.failedAt).toBe("2026-12-27T10:00:00Z");
    expect(parsed.repositories[0]?.errorCode).toBe("verification_failed");
    expect(parsed.repositories[0]?.errorMessage).toBe(
      "Automated verification checks failed for org/repo.",
    );
    expect(resolveCircularFailureMessage(null, "sandbox_boot_timeout")).toBe(
      "The analysis sandbox timed out while starting up. Please retry.",
    );
    expect(resolveLiveStageLabel("running_coding_agent", "attempt=1")).toBe(
      "Implementing required code changes (Attempt 1)",
    );
  });

  it("parses compliance report with obligation mappings and proposals", () => {
    const report = complianceReportSchema.parse({
      circular_id: "circ-1",
      report_available: true,
      change_scope: "code_and_db",
      summary: "Lowered cool-off cap and updated gateway limit.",
      impact_analysis: "Applies to UPI new-payee transfers.",
      clause_references: ["4.1"],
      obligation_mappings: [
        {
          clause_id: "4.1",
          bank_policy_ref: "UPI-301",
          mcp_source: "payments__get_policy_detail",
          current_rule_summary: "50,000 INR",
          required_change: "25,000 INR",
        },
      ],
      parameter_proposals: [
        {
          proposal_id: "prop-1",
          clause_id: "4.1",
          bank_policy_ref: "UPI-301",
          mcp_source: "payments__get_policy_detail",
          policy_id: "UPI-301",
          service_or_table: "limits.max_amount_inr",
          parameter_key: "UPI_NEW_PAYEE_CAP_INR",
          current_value: "50000",
          proposed_value: "25000",
          unit: "INR",
          rationale: "Matches Clause 4.1.",
          status: "pending_submission",
        },
      ],
    });

    expect(report.clauseReferences).toEqual(["4.1"]);
    expect(report.obligationMappings[0]?.mcpSource).toBe("payments__get_policy_detail");
    expect(report.parameterProposals[0]?.mcpSource).toBe("payments__get_policy_detail");
    expect("changeOverview" in report).toBe(false);
    expect("parameterChanges" in report).toBe(false);
    expect("verificationResults" in report).toBe(false);
  });

  it("fetches raw markdown implementation spec via api client", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("# Regulatory Compliance Implementation Task\n\n- **4.1**: Update cap", {
          status: 200,
          headers: { "Content-Type": "text/markdown; charset=utf-8" },
        }),
      ),
    );

    const api = createApiClient(async () => "tok-1");
    const spec = await api.getCircularImplementationSpec("circ-1");
    expect(spec).toContain("Update cap");
  });
});
