import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { RefreshCwIcon } from "lucide-react";
import { Link } from "react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { useWorkspaceHeaderSlot } from "@/hooks/use-workspace-header";

export interface BreadcrumbCrumb {
  label: string;
  to?: string;
}

interface AppShellProps {
  crumbs: BreadcrumbCrumb[];
  actions?: ReactNode;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  children: ReactNode;
}

export function AppShell({
  crumbs,
  actions,
  onRefresh,
  isRefreshing = false,
  children,
}: AppShellProps) {
  const headerSlot = useWorkspaceHeaderSlot();

  const headerContent = (
    <>
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap items-center">
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1;
            return (
              <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1.5">
                {index > 0 ? <BreadcrumbSeparator /> : null}
                <BreadcrumbItem>
                  {isLast || !crumb.to ? (
                    <BreadcrumbPage className="max-w-64 truncate text-xs font-medium">
                      {crumb.label}
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink
                      render={<Link to={crumb.to} />}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      {crumb.label}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </span>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>

      {onRefresh || actions ? (
        <div className="flex shrink-0 items-center gap-2">
          {onRefresh ? (
            <Button variant="outline" size="sm" disabled={isRefreshing} onClick={onRefresh}>
              <RefreshCwIcon
                className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
          ) : null}
          {actions}
        </div>
      ) : null}
    </>
  );

  return (
    <>
      {headerSlot ? createPortal(headerContent, headerSlot) : null}
      {children}
    </>
  );
}
