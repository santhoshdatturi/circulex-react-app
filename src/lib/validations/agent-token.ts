import { z } from "zod";
import { teamRoles } from "@/hooks/use-team-role";

export const ADMIN_MINTABLE_ROLES = ["org:admin", "org:analyst", "org:reviewer"] as const;

export const AGENT_TOKEN_EXPIRY_PRESETS = [
  { value: "3600", label: "1 hour" },
  { value: "86400", label: "24 hours" },
  { value: "604800", label: "7 days" },
  { value: "2592000", label: "30 days" },
  { value: "7776000", label: "90 days" },
  { value: "31536000", label: "1 year" },
  { value: "custom", label: "Custom (days)" },
] as const;

export const EXPIRY_PRESET_LABELS: Record<string, string> = Object.fromEntries(
  AGENT_TOKEN_EXPIRY_PRESETS.map((preset) => [preset.value, preset.label]),
);

export const agentTokenSchema = z
  .object({
    id: z.string().uuid(),
    team_id: z.string(),
    created_by_id: z.string(),
    name: z.string(),
    role: z.enum(teamRoles),
    token_preview: z.string(),
    expires_at: z.string(),
    last_used_at: z.string().nullable(),
    revoked_at: z.string().nullable(),
    created_at: z.string(),
  })
  .transform((raw) => ({
    id: raw.id,
    teamId: raw.team_id,
    createdById: raw.created_by_id,
    name: raw.name,
    role: raw.role,
    tokenPreview: raw.token_preview,
    expiresAt: raw.expires_at,
    lastUsedAt: raw.last_used_at,
    revokedAt: raw.revoked_at,
    createdAt: raw.created_at,
  }));

export type AgentToken = z.infer<typeof agentTokenSchema>;

export const agentTokenCreateResponseSchema = z
  .object({
    token: agentTokenSchema,
    access_token: z.string(),
  })
  .transform((raw) => ({
    token: raw.token,
    accessToken: raw.access_token,
  }));

export type AgentTokenCreateResponse = z.infer<typeof agentTokenCreateResponseSchema>;

export const agentTokenFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Token name is required.")
      .max(120, "Token name must be 120 characters or fewer."),
    role: z.enum(teamRoles),
    expiryPreset: z.string().min(1),
    customDays: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.expiryPreset === "custom") {
      const parsed = Number(values.customDays);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
        ctx.addIssue({
          code: "custom",
          path: ["customDays"],
          message: "Enter a whole number of days between 1 and 365.",
        });
      }
    }
  });

export type AgentTokenFormValues = z.infer<typeof agentTokenFormSchema>;

export function resolveExpirySeconds(values: AgentTokenFormValues): number {
  if (values.expiryPreset === "custom") {
    return Number(values.customDays) * 86400;
  }
  return Number(values.expiryPreset);
}
