import type { ComponentProps } from "react";
import type { ClerkProvider } from "@clerk/react";

type ClerkLocalization = ComponentProps<typeof ClerkProvider>["localization"];

export const teamLocalization: ClerkLocalization = {
  signIn: {
    start: {
      subtitle: "Access your bank compliance workspace",
      subtitleCombined: "Access your bank compliance workspace",
    },
  },
  formFieldLabel__organizationName: "Team name",
  formFieldLabel__organizationSlug: "Team slug",
  formFieldLabel__organizationDomain: "Team domain",
  formFieldLabel__organizationDomainEmailAddress: "Team email address",
  formFieldInputPlaceholder__organizationName: "Apex Bank Compliance",
  formFieldInputPlaceholder__organizationSlug: "apex-bank",
  formFieldInputPlaceholder__organizationDomain: "bank.example.com",
  organizationSwitcher: {
    personalWorkspace: "Personal account",
    notSelected: "No team selected",
    action__createOrganization: "Create team",
    action__manageOrganization: "Manage team",
    action__openOrganizationSwitcher: "Open team switcher",
    action__closeOrganizationSwitcher: "Close team switcher",
    suggestionsAcceptedLabel: "Team joined",
    membershipListLabel: "Teams",
  },
  organizationProfile: {
    navbar: {
      title: "Team",
      description: "Manage your team.",
      general: "General",
      members: "Members",
    },
    start: {
      headerTitle__general: "General",
      headerTitle__members: "Members",
      profileSection: {
        title: "Team profile",
      },
    },
    profilePage: {
      title: "Team profile",
      successMessage: "Team profile updated.",
      dangerSection: {
        title: "Danger zone",
        leaveOrganization: {
          title: "Leave team",
          messageLine1: "Are you sure you want to leave this team?",
          messageLine2: "You will lose access to this team's circulars and repositories.",
          actionDescription: "Type {{organizationName}} to confirm leaving this team",
          successMessage: "You left the team.",
        },
        deleteOrganization: {
          title: "Delete team",
          messageLine1: "Are you sure you want to delete this team?",
          messageLine2: "Deleting this team removes all member associations permanently.",
          actionDescription: "Type {{organizationName}} to confirm deleting this team",
          successMessage: "Team deleted.",
        },
      },
    },
    invitePage: {
      title: "Invite team members",
      subtitle: "Invite analysts, reviewers, and admins to collaborate on circulars.",
    },
  },
  createOrganization: {
    title: "Create team",
    formButtonSubmit: "Create team",
  },
  organizationList: {
    createOrganization: "Create team",
    titleWithoutPersonal: "Select or create a team",
    action__createOrganization: "Create team",
  },
  taskChooseOrganization: {
    title: "Choose a team",
    subtitle: "Select an active bank team or create a new one to continue",
    createOrganization: {
      title: "Create team",
      subtitle: "Set up a shared compliance workspace for your bank",
      formButtonSubmit: "Create team",
    },
    chooseOrganization: {
      title: "Choose a team",
      subtitle: "Select a team workspace to continue",
      action__createOrganization: "Create team",
    },
  },
};
