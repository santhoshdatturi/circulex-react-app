import { z } from "zod";
import { storedFileSchema } from "./file";

export const circularStatuses = [
  "uploaded",
  "queued",
  "processing",
  "pr_open",
  "merged",
  "failed",
] as const;
export const circularStatusSchema = z.enum(circularStatuses);
export type CircularStatus = z.infer<typeof circularStatusSchema>;

export const circularRepoStatuses = [
  "pending",
  "in_progress",
  "pr_open",
  "merged",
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
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }));
export type CircularRepository = z.infer<typeof circularRepositorySchema>;

export const circularSchema = z
  .object({
    id: z.string(),
    team_id: z.string(),
    uploaded_by_id: z.string(),
    file_id: z.string(),
    file: storedFileSchema.nullable().optional(),
    title: z.string(),
    regulator: z.string().nullable(),
    reference_number: z.string().nullable(),
    notes: z.string().nullable(),
    status: circularStatusSchema,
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
    title: raw.title,
    regulator: raw.regulator,
    referenceNumber: raw.reference_number,
    notes: raw.notes,
    status: raw.status,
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
