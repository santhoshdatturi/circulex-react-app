import { z } from "zod";

export const mcpTransports = ["streamable_http"] as const;
export const mcpTransportSchema = z.enum(mcpTransports);
export type McpTransport = z.infer<typeof mcpTransportSchema>;

export const mcpAuthTypes = ["none", "bearer", "api_key", "oauth_client_credentials"] as const;
export const mcpAuthTypeSchema = z.enum(mcpAuthTypes);
export type McpAuthType = z.infer<typeof mcpAuthTypeSchema>;

export const mcpServerStatuses = ["untested", "connected", "failed"] as const;
export const mcpServerStatusSchema = z.enum(mcpServerStatuses);
export type McpServerStatus = z.infer<typeof mcpServerStatusSchema>;

export const mcpAuthMetadataSchema = z
  .object({
    token_hint: z.string().optional(),
    header_name: z.string().optional(),
    key_hint: z.string().optional(),
    token_url: z.string().optional(),
    client_id: z.string().optional(),
    scope: z.string().optional(),
    audience: z.string().optional(),
    secret_hint: z.string().optional(),
  })
  .transform((raw) => ({
    tokenHint: raw.token_hint,
    headerName: raw.header_name,
    keyHint: raw.key_hint,
    tokenUrl: raw.token_url,
    clientId: raw.client_id,
    scope: raw.scope,
    audience: raw.audience,
    secretHint: raw.secret_hint,
  }));
export type McpAuthMetadata = z.infer<typeof mcpAuthMetadataSchema>;

export const mcpServerSchema = z
  .object({
    id: z.string(),
    team_id: z.string(),
    created_by_id: z.string(),
    name: z.string(),
    url: z.string(),
    transport: mcpTransportSchema,
    auth_type: mcpAuthTypeSchema,
    auth_metadata: mcpAuthMetadataSchema,
    is_active: z.boolean(),
    status: mcpServerStatusSchema,
    last_error_code: z.string().nullable(),
    last_tested_at: z.string().nullable(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .transform((raw) => ({
    id: raw.id,
    teamId: raw.team_id,
    createdById: raw.created_by_id,
    name: raw.name,
    url: raw.url,
    transport: raw.transport,
    authType: raw.auth_type,
    authMetadata: raw.auth_metadata,
    isActive: raw.is_active,
    status: raw.status,
    lastErrorCode: raw.last_error_code,
    lastTestedAt: raw.last_tested_at,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }));
export type McpServer = z.infer<typeof mcpServerSchema>;

export const mcpToolInfoSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
});
export type McpToolInfo = z.infer<typeof mcpToolInfoSchema>;

export const mcpServerTestResponseSchema = z
  .object({
    server: mcpServerSchema,
    server_name: z.string().nullable(),
    server_version: z.string().nullable(),
    tools: z.array(mcpToolInfoSchema),
  })
  .transform((raw) => ({
    server: raw.server,
    serverName: raw.server_name,
    serverVersion: raw.server_version,
    tools: raw.tools,
  }));
export type McpServerTestResponse = z.infer<typeof mcpServerTestResponseSchema>;

export const mcpServerFormSchema = z.object({
  name: z.string().trim().max(120, "Name must be 120 characters or less"),
  url: z.string().trim().min(1, "Endpoint URL is required").max(2048),
  authType: mcpAuthTypeSchema,
  isActive: z.boolean(),
  token: z.string().max(4096),
  headerName: z.string().trim().max(120),
  apiKey: z.string().max(4096),
  tokenUrl: z.string().trim().max(2048),
  clientId: z.string().trim().max(512),
  clientSecret: z.string().max(4096),
  scope: z.string().trim().max(512),
  audience: z.string().trim().max(512),
});
export type McpServerFormValues = z.infer<typeof mcpServerFormSchema>;
