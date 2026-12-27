import type { ReactNode } from "react";
import { type LucideIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function SectionHeader({
  id,
  icon: Icon,
  title,
  badge,
  subtitle,
  action,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  badge?: ReactNode;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
          <h2 id={id} className="text-sm font-semibold tracking-tight">
            {title}
          </h2>
          {badge}
        </div>
        {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function SectionEmptyCard({
  icon,
  title,
  description,
  iconBoxClassName = "size-9",
  contentClassName = "gap-2.5 py-5",
}: {
  icon: ReactNode;
  title: string;
  description: string;
  iconBoxClassName?: string;
  contentClassName?: string;
}) {
  return (
    <Card size="sm" className="rounded-xl border-dashed shadow-none">
      <CardContent
        className={`flex flex-col items-center justify-center text-center ${contentClassName}`}
      >
        <div
          className={`flex items-center justify-center rounded-lg border border-border bg-muted/50 ${iconBoxClassName}`}
        >
          {icon}
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function SectionRefreshButton({
  isFetching,
  onRefresh,
}: {
  isFetching: boolean;
  onRefresh: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 px-2 text-xs"
      disabled={isFetching}
      onClick={onRefresh}
    >
      <RefreshCwIcon
        className={`size-3.5 ${isFetching ? "animate-spin" : ""}`}
        aria-hidden="true"
      />
      <span>Refresh</span>
    </Button>
  );
}
