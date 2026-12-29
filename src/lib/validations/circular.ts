import { z } from "zod";
import { storedFileSchema } from "./file";

export const circularStatuses = [
  "ingesting",
  "uploaded",
  "queued",
  "processing",
  "awaiting_review",
  "pr_open",
  "partially_merged",
  "merged",
  "closed",
  "timed_out",
  "failed",
] as const;
export const circularStatusSchema = z.enum(circularStatuses);
export type CircularStatus = z.infer<typeof circularStatusSchema>;

export function isActiveCircularStatus(status: CircularStatus): boolean {
  return status === "ingesting" || status === "queued" || status === "processing";
}

export const CIRCULAR_STATUS_LABELS: Record<CircularStatus, string> = {
  ingesting: "Fetching URL",
  uploaded: "Uploaded",
  queued: "Queued",
  processing: "Processing",
  awaiting_review: "Awaiting review",
  pr_open: "PR open",
  partially_merged: "Partially merged",
  merged: "Merged",
  closed: "Closed",
  timed_out: "Timed out",
  failed: "Failed",
};

export const circularRepoStatuses = [
  "pending",
  "in_progress",
  "pr_open",
  "merged",
  "closed",
  "failed",
] as const;
export const circularRepoStatusSchema = z.enum(circularRepoStatuses);
export type CircularRepoStatus = z.infer<typeof circularRepoStatusSchema>;

export const circularRepositorySchema = z
  .object({
    id: z.string(),
    circular_id: z.string(),
    repository_id: z.string(),
    branch_name: z.string().nullable(),
    pr_number: z.number().nullable(),
    pr_url: z.string().nullable(),
    status: circularRepoStatusSchema,
    error_code: z.string().nullable().optional(),
    error_message: z.string().nullable().optional(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .transform((raw) => ({
    id: raw.id,
    circularId: raw.circular_id,
    repositoryId: raw.repository_id,
    branchName: raw.branch_name,
    prNumber: raw.pr_number,
    prUrl: raw.pr_url,
    status: raw.status,
    errorCode: raw.error_code ?? null,
    errorMessage: raw.error_message ?? null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }));
export type CircularRepository = z.infer<typeof circularRepositorySchema>;

export const circularSchema = z
  .object({
    id: z.string(),
    team_id: z.string(),
    uploaded_by_id: z.string(),
    file_id: z.string().nullable(),
    file: storedFileSchema.nullable().optional(),
    source_url: z.string().nullable().optional(),
    title: z.string(),
    regulator: z.string().nullable(),
    reference_number: z.string().nullable(),
    notes: z.string().nullable(),
    status: circularStatusSchema,
    error_code: z.string().nullable().optional(),
    error_message: z.string().nullable().optional(),
    failed_at: z.string().nullable().optional(),
    live_stage: z.string().nullable().optional(),
    live_stage_detail: z.string().nullable().optional(),
    report_available: z.boolean().default(false),
    implementation_spec_available: z.boolean().default(false),
    temporal_workflow_id: z.string().nullable(),
    repositories: z.array(circularRepositorySchema).default([]),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .transform((raw) => ({
    id: raw.id,
    teamId: raw.team_id,
    uploadedById: raw.uploaded_by_id,
    fileId: raw.file_id,
    file: raw.file ?? null,
    sourceUrl: raw.source_url ?? null,
    title: raw.title,
    regulator: raw.regulator,
    referenceNumber: raw.reference_number,
    notes: raw.notes,
    status: raw.status,
    errorCode: raw.error_code ?? null,
    errorMessage: raw.error_message ?? null,
    failedAt: raw.failed_at ?? null,
    liveStage: raw.live_stage ?? null,
    liveStageDetail: raw.live_stage_detail ?? null,
    reportAvailable: raw.report_available,
    implementationSpecAvailable: raw.implementation_spec_available,
    temporalWorkflowId: raw.temporal_workflow_id,
    repositories: raw.repositories,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }));
export type Circular = z.infer<typeof circularSchema>;

export const circularFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(255),
  regulator: z.string().trim().max(120),
  referenceNumber: z.string().trim().max(120),
  notes: z.string().trim().max(2000),
  repositoryIds: z.array(z.string()),
});
export type CircularFormValues = z.infer<typeof circularFormSchema>;

export const parameterProposalStatuses = [
  "pending_submission",
  "pending_review",
  "approved",
  "rejected",
] as const;
export const parameterProposalStatusSchema = z.enum(parameterProposalStatuses);
export type ParameterProposalStatus = z.infer<typeof parameterProposalStatusSchema>;

export const parameterProposalSchema = z
  .object({
    proposal_id: z.string(),
    clause_id: z.string().default(""),
    bank_policy_ref: z.string().default(""),
    mcp_source: z.string().nullable().optional(),
    policy_id: z.string(),
    service_or_table: z.string().default(""),
    parameter_key: z.string(),
    current_value: z.string(),
    proposed_value: z.string(),
    unit: z.string().default(""),
    rationale: z.string().default(""),
    status: parameterProposalStatusSchema,
    submitted_value: z.string().nullable().optional(),
    submitted_by_user_id: z.string().nullable().optional(),
    submission_note: z.string().nullable().optional(),
    submitted_at: z.string().nullable().optional(),
    reviewed_by_user_id: z.string().nullable().optional(),
    review_note: z.string().nullable().optional(),
    reviewed_at: z.string().nullable().optional(),
  })
  .transform((raw) => ({
    proposalId: raw.proposal_id,
    clauseId: raw.clause_id,
    bankPolicyRef: raw.bank_policy_ref,
    mcpSource: raw.mcp_source ?? null,
    policyId: raw.policy_id,
    serviceOrTable: raw.service_or_table,
    parameterKey: raw.parameter_key,
    currentValue: raw.current_value,
    proposedValue: raw.proposed_value,
    unit: raw.unit,
    rationale: raw.rationale,
    status: raw.status,
    submittedValue: raw.submitted_value ?? null,
    submittedByUserId: raw.submitted_by_user_id ?? null,
    submissionNote: raw.submission_note ?? null,
    submittedAt: raw.submitted_at ?? null,
    reviewedByUserId: raw.reviewed_by_user_id ?? null,
    reviewNote: raw.review_note ?? null,
    reviewedAt: raw.reviewed_at ?? null,
  }));
export type ParameterProposal = z.infer<typeof parameterProposalSchema>;

export const obligationMappingSchema = z
  .object({
    clause_id: z.string(),
    bank_policy_ref: z.string(),
    mcp_source: z.string().nullable().optional(),
    current_rule_summary: z.string(),
    required_change: z.string(),
  })
  .transform((raw) => ({
    clauseId: raw.clause_id,
    bankPolicyRef: raw.bank_policy_ref,
    mcpSource: raw.mcp_source ?? null,
    currentRuleSummary: raw.current_rule_summary,
    requiredChange: raw.required_change,
  }));
export type ObligationMapping = z.infer<typeof obligationMappingSchema>;

export const reportPullRequestSchema = z
  .object({
    repository_id: z.string(),
    repository_full_name: z.string().default(""),
    branch_name: z.string().nullable().optional(),
    pr_number: z.number().nullable().optional(),
    pr_url: z.string(),
    status: circularRepoStatusSchema,
  })
  .transform((raw) => ({
    repositoryId: raw.repository_id,
    repositoryFullName: raw.repository_full_name,
    branchName: raw.branch_name ?? null,
    prNumber: raw.pr_number ?? null,
    prUrl: raw.pr_url,
    status: raw.status,
  }));
export type ReportPullRequest = z.infer<typeof reportPullRequestSchema>;

export const complianceReportSchema = z
  .object({
    circular_id: z.string(),
    report_available: z.boolean().default(false),
    change_scope: z.string().default("code_only"),
    summary: z.string().default(""),
    impact_analysis: z.string().default(""),
    clause_references: z.array(z.string()).default([]),
    obligation_mappings: z.array(obligationMappingSchema).default([]),
    parameter_proposals: z.array(parameterProposalSchema).default([]),
    pull_requests: z.array(reportPullRequestSchema).default([]),
  })
  .transform((raw) => ({
    circularId: raw.circular_id,
    reportAvailable: raw.report_available,
    changeScope: raw.change_scope,
    summary: raw.summary,
    impactAnalysis: raw.impact_analysis,
    clauseReferences: raw.clause_references,
    obligationMappings: raw.obligation_mappings,
    parameterProposals: raw.parameter_proposals,
    pullRequests: raw.pull_requests,
  }));
export type ComplianceReport = z.infer<typeof complianceReportSchema>;
