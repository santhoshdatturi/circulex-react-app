import { z } from "zod";

const decimalSchema = z.union([z.string(), z.number()]).transform((value) => {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : 0;
});

export const ec2UsageBreakdownSchema = z
  .object({
    total_compute_seconds: z.number(),
    total_billable_seconds: z.number(),
    compute_cost_usd: decimalSchema,
    ebs_cost_usd: decimalSchema,
    total_ec2_cost_usd: decimalSchema,
  })
  .transform((raw) => ({
    totalComputeSeconds: raw.total_compute_seconds,
    totalBillableSeconds: raw.total_billable_seconds,
    computeCostUsd: raw.compute_cost_usd,
    ebsCostUsd: raw.ebs_cost_usd,
    totalEc2CostUsd: raw.total_ec2_cost_usd,
  }));
export type Ec2UsageBreakdown = z.infer<typeof ec2UsageBreakdownSchema>;

export const aiUsageBreakdownSchema = z
  .object({
    total_calls: z.number(),
    total_input_tokens: z.number(),
    total_output_tokens: z.number(),
    total_cached_input_tokens: z.number(),
    total_tokens: z.number(),
    total_ai_cost_usd: decimalSchema,
  })
  .transform((raw) => ({
    totalCalls: raw.total_calls,
    totalInputTokens: raw.total_input_tokens,
    totalOutputTokens: raw.total_output_tokens,
    totalCachedInputTokens: raw.total_cached_input_tokens,
    totalTokens: raw.total_tokens,
    totalAiCostUsd: raw.total_ai_cost_usd,
  }));
export type AiUsageBreakdown = z.infer<typeof aiUsageBreakdownSchema>;

export const aiAgentUsageBreakdownSchema = z
  .object({
    stage: z.string(),
    calls: z.number(),
    input_tokens: z.number(),
    output_tokens: z.number(),
    cached_input_tokens: z.number(),
    total_tokens: z.number(),
    models_used: z.array(z.string()).default([]),
    estimated_cost_usd: decimalSchema,
  })
  .transform((raw) => ({
    stage: raw.stage,
    calls: raw.calls,
    inputTokens: raw.input_tokens,
    outputTokens: raw.output_tokens,
    cachedInputTokens: raw.cached_input_tokens,
    totalTokens: raw.total_tokens,
    modelsUsed: raw.models_used,
    estimatedCostUsd: raw.estimated_cost_usd,
  }));
export type AiAgentUsageBreakdown = z.infer<typeof aiAgentUsageBreakdownSchema>;

export const circularUsageSchema = z
  .object({
    circular_id: z.string(),
    circular_deleted: z.boolean(),
    circular_title: z.string().nullable(),
    ec2: ec2UsageBreakdownSchema,
    ai: aiUsageBreakdownSchema,
    agents: z.array(aiAgentUsageBreakdownSchema).default([]),
    total_cost_usd: decimalSchema,
    outstanding_cost_usd: decimalSchema,
    settled_cost_usd: decimalSchema,
  })
  .transform((raw) => ({
    circularId: raw.circular_id,
    circularDeleted: raw.circular_deleted,
    circularTitle: raw.circular_title,
    ec2: raw.ec2,
    ai: raw.ai,
    agents: raw.agents,
    totalCostUsd: raw.total_cost_usd,
    outstandingCostUsd: raw.outstanding_cost_usd,
    settledCostUsd: raw.settled_cost_usd,
  }));
export type CircularUsage = z.infer<typeof circularUsageSchema>;

export const circularBillingSummaryItemSchema = z
  .object({
    circular_id: z.string(),
    circular_deleted: z.boolean(),
    circular_title: z.string().nullable(),
    ec2_compute_cost_usd: decimalSchema,
    ebs_cost_usd: decimalSchema,
    ai_cost_usd: decimalSchema,
    total_tokens: z.number(),
    total_cost_usd: decimalSchema,
    outstanding_cost_usd: decimalSchema,
    settled_cost_usd: decimalSchema,
  })
  .transform((raw) => ({
    circularId: raw.circular_id,
    circularDeleted: raw.circular_deleted,
    circularTitle: raw.circular_title,
    ec2ComputeCostUsd: raw.ec2_compute_cost_usd,
    ebsCostUsd: raw.ebs_cost_usd,
    aiCostUsd: raw.ai_cost_usd,
    totalTokens: raw.total_tokens,
    totalCostUsd: raw.total_cost_usd,
    outstandingCostUsd: raw.outstanding_cost_usd,
    settledCostUsd: raw.settled_cost_usd,
  }));
export type CircularBillingSummaryItem = z.infer<typeof circularBillingSummaryItemSchema>;

export const teamUsageSummarySchema = z
  .object({
    team_id: z.string(),
    ec2_compute_cost_usd: decimalSchema,
    ebs_cost_usd: decimalSchema,
    ai_cost_usd: decimalSchema,
    a2a_ai_cost_usd: decimalSchema.optional().default(0),
    total_tokens: z.number(),
    a2a_tokens: z.number().optional().default(0),
    total_cost_usd: decimalSchema,
    outstanding_cost_usd: decimalSchema,
    settled_cost_usd: decimalSchema,
    has_outstanding_bills: z.boolean(),
    circulars: z.array(circularBillingSummaryItemSchema).default([]),
  })
  .transform((raw) => ({
    teamId: raw.team_id,
    ec2ComputeCostUsd: raw.ec2_compute_cost_usd,
    ebsCostUsd: raw.ebs_cost_usd,
    aiCostUsd: raw.ai_cost_usd,
    a2aAiCostUsd: raw.a2a_ai_cost_usd,
    totalTokens: raw.total_tokens,
    a2aTokens: raw.a2a_tokens,
    totalCostUsd: raw.total_cost_usd,
    outstandingCostUsd: raw.outstanding_cost_usd,
    settledCostUsd: raw.settled_cost_usd,
    hasOutstandingBills: raw.has_outstanding_bills,
    circulars: raw.circulars,
  }));
export type TeamUsageSummary = z.infer<typeof teamUsageSummarySchema>;

export const settleTeamBillsSchema = z
  .object({
    team_id: z.string(),
    settled_intervals: z.number(),
    settled_sandboxes: z.number(),
    settled_ai_events: z.number(),
    settled_a2a_events: z.number().optional().default(0),
    settled_amount_usd: decimalSchema,
    remaining_outstanding_cost_usd: decimalSchema,
  })
  .transform((raw) => ({
    teamId: raw.team_id,
    settledIntervals: raw.settled_intervals,
    settledSandboxes: raw.settled_sandboxes,
    settledAiEvents: raw.settled_ai_events,
    settledA2aEvents: raw.settled_a2a_events,
    settledAmountUsd: raw.settled_amount_usd,
    remainingOutstandingCostUsd: raw.remaining_outstanding_cost_usd,
  }));
export type SettleTeamBillsResponse = z.infer<typeof settleTeamBillsSchema>;
