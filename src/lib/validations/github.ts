import { z } from "zod";

export const githubInstallationSchema = z
  .object({
    id: z.string(),
    team_id: z.string(),
    connected_by_id: z.string(),
    github_installation_id: z.number(),
    account_login: z.string(),
    account_type: z.string(),
    avatar_url: z.string().nullable(),
    repository_selection: z.string(),
    is_active: z.boolean(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .transform((raw) => ({
    id: raw.id,
    teamId: raw.team_id,
    connectedById: raw.connected_by_id,
    githubInstallationId: raw.github_installation_id,
    accountLogin: raw.account_login,
    accountType: raw.account_type,
    avatarUrl: raw.avatar_url,
    repositorySelection: raw.repository_selection,
    isActive: raw.is_active,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }));
export type GitHubInstallation = z.infer<typeof githubInstallationSchema>;

export const githubInstallUrlSchema = z
  .object({
    install_url: z.url(),
  })
  .transform((raw) => ({
    installUrl: raw.install_url,
  }));

export const githubAvailableRepoSchema = z
  .object({
    github_repo_id: z.number(),
    full_name: z.string(),
    default_branch: z.string(),
    private: z.boolean(),
    html_url: z.string().nullable(),
    already_connected: z.boolean(),
  })
  .transform((raw) => ({
    githubRepoId: raw.github_repo_id,
    fullName: raw.full_name,
    defaultBranch: raw.default_branch,
    isPrivate: raw.private,
    htmlUrl: raw.html_url,
    alreadyConnected: raw.already_connected,
  }));
export type GitHubAvailableRepo = z.infer<typeof githubAvailableRepoSchema>;

export const connectedRepositorySchema = z
  .object({
    id: z.string(),
    team_id: z.string(),
    installation_id: z.string(),
    connected_by_id: z.string(),
    github_repo_id: z.number(),
    full_name: z.string(),
    default_branch: z.string(),
    private: z.boolean(),
    html_url: z.string().nullable(),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .transform((raw) => ({
    id: raw.id,
    teamId: raw.team_id,
    installationId: raw.installation_id,
    connectedById: raw.connected_by_id,
    githubRepoId: raw.github_repo_id,
    fullName: raw.full_name,
    defaultBranch: raw.default_branch,
    isPrivate: raw.private,
    htmlUrl: raw.html_url,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }));
export type ConnectedRepository = z.infer<typeof connectedRepositorySchema>;

export const updateRepositoryFormSchema = z.object({
  defaultBranch: z.string().trim().min(1, "Default branch is required").max(120),
});
export type UpdateRepositoryFormValues = z.infer<typeof updateRepositoryFormSchema>;
