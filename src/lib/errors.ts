export const AppErrorCode = {
  // Auth & Permissions
  AUTHENTICATION_REQUIRED: "authentication_required",
  INVALID_AUTHENTICATION_TOKEN: "invalid_authentication_token",
  AUTHENTICATION_SERVICE_UNAVAILABLE: "authentication_service_unavailable",
  FORBIDDEN: "forbidden",

  // Validation & Conflicts
  VALIDATION_FAILED: "validation_failed",
  INVALID_REQUEST: "invalid_request",
  CONFLICT: "conflict",
  FILENAME_REQUIRED: "filename_required",
  INVALID_FILE_STATE: "invalid_file_state",
  CIRCULAR_TARGETS_REQUIRED: "circular_targets_required",

  // Resources
  NOT_FOUND: "not_found",
  TEAM_NOT_FOUND: "team_not_found",
  FILE_NOT_FOUND: "file_not_found",
  CIRCULAR_NOT_FOUND: "circular_not_found",
  COMPLIANCE_REPORT_NOT_FOUND: "compliance_report_not_found",
  PROPOSAL_NOT_FOUND: "proposal_not_found",
  GITHUB_INSTALLATION_NOT_FOUND: "github_installation_not_found",
  GITHUB_INSTALLATION_CONFLICT: "github_installation_conflict",
  REPOSITORY_NOT_FOUND: "repository_not_found",
  REPOSITORY_ALREADY_CONNECTED: "repository_already_connected",
  MCP_SERVER_NOT_FOUND: "mcp_server_not_found",
  MCP_SERVER_CONFLICT: "mcp_server_conflict",
  MCP_UNSAFE_URL: "mcp_unsafe_url",
  MCP_ENCRYPTION_UNAVAILABLE: "mcp_encryption_unavailable",
  MCP_AUTH_FAILED: "mcp_auth_failed",
  MCP_CONNECTION_FAILED: "mcp_connection_failed",

  // Agent Tokens
  AGENT_TOKEN_NOT_FOUND: "agent_token_not_found",

  // Infrastructure & Dependencies
  DEPENDENCY_UNAVAILABLE: "dependency_unavailable",
  EXTERNAL_SERVICE_FAILED: "external_service_failed",
  STORAGE_UNAVAILABLE: "storage_unavailable",
  STORAGE_OPERATION_FAILED: "storage_operation_failed",
  INTERNAL_OPERATION_FAILED: "internal_operation_failed",

  // Client Transport & Direct Upload
  NETWORK_ERROR: "network_error",
  UPLOAD_TIMEOUT: "upload_timeout",
  UPLOAD_ABORTED: "upload_aborted",
  UPLOAD_FORBIDDEN: "upload_forbidden",
  FILE_TOO_LARGE: "file_too_large",
  UPLOAD_FAILED: "upload_failed",
  REQUEST_FAILED: "request_failed",
} as const;

export type KnownAppErrorCode = (typeof AppErrorCode)[keyof typeof AppErrorCode];

export const ERROR_MESSAGES: Record<KnownAppErrorCode, string> = {
  [AppErrorCode.AUTHENTICATION_REQUIRED]: "Please sign in to continue.",
  [AppErrorCode.INVALID_AUTHENTICATION_TOKEN]: "Your session has expired. Please sign in again.",
  [AppErrorCode.AUTHENTICATION_SERVICE_UNAVAILABLE]:
    "Authentication is temporarily unavailable. Please try again shortly.",
  [AppErrorCode.FORBIDDEN]: "You do not have permission to perform this action.",

  [AppErrorCode.VALIDATION_FAILED]: "Please check the entered details and try again.",
  [AppErrorCode.INVALID_REQUEST]: "The request could not be processed. Please try again.",
  [AppErrorCode.CONFLICT]: "This request conflicts with existing data. Refresh and try again.",
  [AppErrorCode.FILENAME_REQUIRED]: "Please choose a valid file before uploading.",
  [AppErrorCode.INVALID_FILE_STATE]:
    "This uploaded file is unavailable or has already been linked.",
  [AppErrorCode.CIRCULAR_TARGETS_REQUIRED]:
    "Select at least one repository or connect an active MCP server.",

  [AppErrorCode.NOT_FOUND]: "The requested item could not be found.",
  [AppErrorCode.TEAM_NOT_FOUND]: "Your active team workspace could not be found.",
  [AppErrorCode.FILE_NOT_FOUND]: "The requested document could not be found.",
  [AppErrorCode.CIRCULAR_NOT_FOUND]: "This regulatory circular could not be found.",
  [AppErrorCode.COMPLIANCE_REPORT_NOT_FOUND]:
    "Compliance report details are not ready for this circular yet.",
  [AppErrorCode.PROPOSAL_NOT_FOUND]: "The selected parameter proposal could not be found.",
  [AppErrorCode.GITHUB_INSTALLATION_NOT_FOUND]:
    "The selected GitHub connection could not be found.",
  [AppErrorCode.GITHUB_INSTALLATION_CONFLICT]:
    "This GitHub installation is already connected to another team.",
  [AppErrorCode.REPOSITORY_NOT_FOUND]: "The selected repository could not be found.",
  [AppErrorCode.REPOSITORY_ALREADY_CONNECTED]: "This repository is already connected to your team.",
  [AppErrorCode.MCP_SERVER_NOT_FOUND]: "This MCP server connection could not be found.",
  [AppErrorCode.MCP_SERVER_CONFLICT]: "An MCP server with this name already exists in your team.",
  [AppErrorCode.MCP_UNSAFE_URL]: "Please enter a valid external HTTPS endpoint URL.",
  [AppErrorCode.MCP_ENCRYPTION_UNAVAILABLE]:
    "Credential storage is temporarily unavailable. Please try again shortly.",
  [AppErrorCode.MCP_AUTH_FAILED]:
    "Authentication with the remote MCP server failed. Check your credentials.",
  [AppErrorCode.MCP_CONNECTION_FAILED]:
    "Could not reach the remote MCP server. Check the endpoint URL and firewall settings.",
  [AppErrorCode.AGENT_TOKEN_NOT_FOUND]: "This agent token could not be found.",

  [AppErrorCode.DEPENDENCY_UNAVAILABLE]:
    "A connected service is temporarily unavailable. Please try again shortly.",
  [AppErrorCode.EXTERNAL_SERVICE_FAILED]:
    "Could not communicate with an external service. Please try again shortly.",
  [AppErrorCode.STORAGE_UNAVAILABLE]:
    "Document storage is temporarily unavailable. Please try again in a moment.",
  [AppErrorCode.STORAGE_OPERATION_FAILED]:
    "Could not complete the document storage request. Please try again.",
  [AppErrorCode.INTERNAL_OPERATION_FAILED]:
    "Something went wrong on our side. Please try again later.",

  [AppErrorCode.NETWORK_ERROR]:
    "Unable to complete the request right now. Check your internet connection and try again.",
  [AppErrorCode.UPLOAD_TIMEOUT]:
    "The upload took too long and timed out. Please check your connection and try again.",
  [AppErrorCode.UPLOAD_ABORTED]: "The file upload was cancelled.",
  [AppErrorCode.UPLOAD_FORBIDDEN]:
    "Your upload session expired or could not be authorized. Please try uploading again.",
  [AppErrorCode.FILE_TOO_LARGE]:
    "This file exceeds the maximum allowed size. Please upload a smaller document.",
  [AppErrorCode.UPLOAD_FAILED]: "Could not finish uploading the file. Please try again.",
  [AppErrorCode.REQUEST_FAILED]: "Something went wrong. Please try again.",
};

const HTTP_STATUS_MESSAGES: Record<number, string> = {
  400: ERROR_MESSAGES[AppErrorCode.VALIDATION_FAILED],
  401: ERROR_MESSAGES[AppErrorCode.INVALID_AUTHENTICATION_TOKEN],
  403: ERROR_MESSAGES[AppErrorCode.FORBIDDEN],
  404: ERROR_MESSAGES[AppErrorCode.NOT_FOUND],
  409: ERROR_MESSAGES[AppErrorCode.CONFLICT],
  413: ERROR_MESSAGES[AppErrorCode.FILE_TOO_LARGE],
  422: ERROR_MESSAGES[AppErrorCode.VALIDATION_FAILED],
  429: "Too many requests right now. Please wait a moment and try again.",
  500: ERROR_MESSAGES[AppErrorCode.INTERNAL_OPERATION_FAILED],
  502: ERROR_MESSAGES[AppErrorCode.EXTERNAL_SERVICE_FAILED],
  503: ERROR_MESSAGES[AppErrorCode.DEPENDENCY_UNAVAILABLE],
  504: "The server took too long to respond. Please try again shortly.",
};

function lookupCodeMessage(code: string | undefined): string | undefined {
  if (!code) {
    return undefined;
  }
  const entries: ReadonlyArray<[string, string]> = Object.entries(ERROR_MESSAGES);
  for (const [key, value] of entries) {
    if (key === code) {
      return value;
    }
  }
  return undefined;
}

export function resolveSafeErrorMessage(
  code?: string,
  status?: number,
  fallback = "Something went wrong. Please try again.",
): string {
  if (code && code !== AppErrorCode.REQUEST_FAILED) {
    const known = lookupCodeMessage(code);
    if (known) {
      return known;
    }
  }
  if (typeof status === "number") {
    const statusMessage = HTTP_STATUS_MESSAGES[status];
    if (statusMessage) {
      return statusMessage;
    }
    if (status >= 500) {
      return ERROR_MESSAGES[AppErrorCode.INTERNAL_OPERATION_FAILED];
    }
    if (status >= 400) {
      return ERROR_MESSAGES[AppErrorCode.INVALID_REQUEST];
    }
  }
  return lookupCodeMessage(code) ?? fallback;
}

export const CIRCULAR_FAILURE_MESSAGES: Record<string, string> = {
  url_invalid: "Invalid or disallowed public URL. Provide an external HTTPS URL.",
  url_unreachable: "Could not reach or download the circular from the provided URL.",
  url_unsupported_format: "Unsupported document format at the provided URL.",
  url_empty_content: "The provided URL did not contain readable circular text.",
  url_ingestion_failed: "Could not fetch or process the circular from the provided URL.",
  sandbox_provision_failed: "Could not provision the analysis sandbox. Please retry.",
  sandbox_boot_timeout: "The analysis sandbox timed out while starting up. Please retry.",
  sandbox_unexpected_stop: "The analysis sandbox stopped responding unexpectedly. Please retry.",
  processing_timeout: "Circular processing exceeded the allowed time limit. Please retry.",
  document_download_failed: "Could not download the circular document for analysis.",
  document_parse_failed: "Could not extract readable text from the circular document.",
  circular_interpretation_failed: "Failed to parse regulatory obligations from the circular.",
  policy_mapping_failed: "Failed to map circular obligations against bank policies.",
  repo_token_unavailable:
    "GitHub access token unavailable. Verify repository connection and retry.",
  repo_clone_failed: "Could not clone or prepare the target repository.",
  coding_agent_failed: "Automated code generation failed while implementing circular changes.",
  verification_failed: "Automated changes failed verification checks.",
  no_changes_produced:
    "Analysis completed without producing repository changes or parameter proposals.",
  git_push_failed: "Failed to push compliance changes to the target repository.",
  pr_creation_failed: "Failed to open a pull request on the target repository.",
  report_upload_failed: "Failed to save the generated compliance report.",
  pr_feedback_failed: "Could not apply PR review feedback. Post a new review comment to retry.",
  processing_failed: "Circular processing failed unexpectedly. Please retry.",
};

export const LIVE_STAGE_LABELS: Record<string, string> = {
  fetching_url: "Fetching and validating source circular",
  provisioning_sandbox: "Provisioning isolated analysis sandbox",
  booting_sandbox: "Booting sandbox and starting compliance worker",
  resuming_sandbox: "Waking sandbox to apply PR review feedback",
  stopping_sandbox: "Pausing sandbox while awaiting PR review",
  recording_pull_requests: "Recording opened pull requests",
  starting_pipeline: "Preparing compliance pipeline",
  initializing: "Initializing compliance pipeline",
  fetching_circular: "Downloading circular document",
  interpreting_circular: "Extracting regulatory obligations",
  mapping_obligations: "Mapping obligations to policies and MCP sources",
  preparing_repositories: "Cloning target repositories and setting up toolchains",
  running_coding_agent: "Implementing required code changes",
  verifying_repositories: "Running repository checks and tests",
  verifying_code_changes: "Auditing compliance changes",
  pushing_and_opening_prs: "Pushing branches and opening pull requests",
  refreshing_tokens: "Refreshing repository access tokens",
  applying_pr_feedback: "Applying PR review feedback",
  verifying_feedback: "Running checks on PR feedback changes",
  verifying_feedback_code: "Auditing PR feedback changes",
};

export function resolveCircularFailureMessage(
  errorMessage?: string | null,
  errorCode?: string | null,
  fallback = "Circular processing failed. Please retry.",
): string | null {
  const trimmed = errorMessage?.trim();
  if (trimmed) {
    return trimmed;
  }
  if (errorCode && Object.hasOwn(CIRCULAR_FAILURE_MESSAGES, errorCode)) {
    return CIRCULAR_FAILURE_MESSAGES[errorCode] ?? fallback;
  }
  return errorCode ? fallback : null;
}

export function formatLiveStageDetail(detail?: string | null): string | null {
  const cleanDetail = detail?.trim();
  if (!cleanDetail) {
    return null;
  }
  const attemptMatch = /^attempt=(\d+)$/i.exec(cleanDetail);
  if (attemptMatch) {
    return `Attempt ${attemptMatch[1]}`;
  }
  return cleanDetail;
}

export function resolveLiveStageLabel(
  stage?: string | null,
  detail?: string | null,
): string | null {
  if (!stage) {
    return null;
  }
  const base =
    (Object.hasOwn(LIVE_STAGE_LABELS, stage) ? LIVE_STAGE_LABELS[stage] : undefined) ??
    "Processing regulatory circular";
  const formattedDetail = formatLiveStageDetail(detail);
  return formattedDetail ? `${base} (${formattedDetail})` : base;
}
