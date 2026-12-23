import { useOrganization } from "@clerk/react";

export const teamRoles = ["org:admin", "org:analyst", "org:reviewer", "org:member"] as const;

export type TeamRole = (typeof teamRoles)[number];

export const TEAM_ROLE_LABELS: Record<TeamRole, string> = {
  "org:admin": "Admin",
  "org:analyst": "Analyst",
  "org:reviewer": "Reviewer",
  "org:member": "Member",
};

function normalizeRole(rawRole: string | null | undefined): TeamRole {
  if (!rawRole) {
    return "org:member";
  }
  const prefixed = rawRole.startsWith("org:") ? rawRole : `org:${rawRole}`;
  for (const role of teamRoles) {
    if (role === prefixed) {
      return role;
    }
  }
  return "org:member";
}

export function useTeamRole() {
  const { membership } = useOrganization();
  const role = normalizeRole(membership?.role);

  return {
    role,
    isAdmin: role === "org:admin",
    canEditCirculars: role === "org:admin" || role === "org:analyst",
    canReviewProposals: role === "org:admin" || role === "org:reviewer",
  };
}
