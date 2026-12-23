import { OrganizationSwitcher, UserButton } from "@clerk/react";
import { FileTextIcon, GitBranchIcon, PlugIcon, ReceiptIcon } from "lucide-react";
import { Link, useLocation } from "react-router";
import { BrandLogo } from "@/components/brand-logo";
import { BrandWordmark } from "@/components/brand-wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useTeamRole, type TeamRole } from "@/hooks/use-team-role";

const NAV_ITEMS = [
  {
    title: "Circulars",
    to: "/circulars",
    icon: FileTextIcon,
    matchPrefix: "/circulars",
  },
  {
    title: "Repositories",
    to: "/repositories",
    icon: GitBranchIcon,
    matchPrefix: "/repositories",
  },
  {
    title: "MCP Servers",
    to: "/mcp-servers",
    icon: PlugIcon,
    matchPrefix: "/mcp-servers",
  },
  {
    title: "Usage & Billing",
    to: "/usage",
    icon: ReceiptIcon,
    matchPrefix: "/usage",
  },
] as const;

const ROLE_LABELS: Record<TeamRole, string> = {
  "org:admin": "Admin",
  "org:analyst": "Analyst",
  "org:reviewer": "Reviewer",
  "org:member": "Member",
};

export function AppSidebar() {
  const { pathname } = useLocation();
  const { role } = useTeamRole();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex h-12 shrink-0 flex-row items-center justify-between gap-2 overflow-hidden border-b border-sidebar-border px-3 py-0">
        <Link
          to="/circulars"
          aria-label="Circulex"
          className="flex min-w-0 items-center gap-2 text-sidebar-foreground"
        >
          <BrandLogo className="size-6 shrink-0" aria-hidden="true" />
          <BrandWordmark
            className="text-sidebar-foreground group-data-[collapsible=icon]:hidden"
            aria-hidden="true"
          />
        </Link>
        <Badge
          variant="outline"
          className="shrink-0 rounded-md px-1.5 py-0 font-mono text-[10px] uppercase tracking-wider group-data-[collapsible=icon]:hidden"
        >
          {ROLE_LABELS[role]}
        </Badge>
      </SidebarHeader>

      <SidebarContent>
        <div className="px-2.5 pt-2.5 group-data-[collapsible=icon]:hidden">
          <OrganizationSwitcher
            hidePersonal
            afterSelectOrganizationUrl="/circulars"
            afterCreateOrganizationUrl="/circulars"
            appearance={{
              elements: {
                rootBox: "w-full",
                organizationSwitcherTrigger:
                  "w-full justify-between rounded-md border border-sidebar-border bg-background/60 px-2.5 py-1.5 text-xs hover:bg-sidebar-accent",
              },
            }}
          />
        </div>

        <SidebarGroup>
          <SidebarGroupLabel className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Workspace
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.to ||
                  pathname.startsWith(`${item.matchPrefix}/`) ||
                  (item.to === "/circulars" && pathname === "/");
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      render={<Link to={item.to} />}
                    >
                      <Icon aria-hidden="true" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border px-2.5 py-2">
        <div className="flex h-8 items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center overflow-hidden">
            <UserButton
              showName
              appearance={{
                elements: {
                  rootBox: "w-full",
                  userButtonTrigger:
                    "w-full justify-start rounded-md px-0 py-1 hover:bg-sidebar-accent",
                  userButtonOuterIdentifier:
                    "truncate text-xs font-medium text-sidebar-foreground group-data-[collapsible=icon]:hidden",
                },
              }}
            />
          </div>
          <div className="flex h-8 shrink-0 items-center gap-1.5 group-data-[collapsible=icon]:hidden">
            <Separator orientation="vertical" className="h-4 data-vertical:self-center" />
            <ThemeToggle />
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
