import {
  CheckCircle2Icon,
  CircleAlertIcon,
  ClockIcon,
  FileUpIcon,
  GitMergeIcon,
  GitPullRequestIcon,
  Loader2Icon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CircularRepoStatus, CircularStatus } from "@/lib/validations/circular";

type AnyStatus = CircularStatus | CircularRepoStatus;

const STATUS_META: Record<
  AnyStatus,
  {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive";
    icon: typeof ClockIcon;
    spin?: boolean;
  }
> = {
  uploaded: {
    label: "Uploaded",
    variant: "secondary",
    icon: FileUpIcon,
  },
  pending: {
    label: "Pending",
    variant: "secondary",
    icon: ClockIcon,
  },
  queued: {
    label: "Queued",
    variant: "outline",
    icon: ClockIcon,
  },
  in_progress: {
    label: "In progress",
    variant: "outline",
    icon: Loader2Icon,
    spin: true,
  },
  processing: {
    label: "Processing",
    variant: "outline",
    icon: Loader2Icon,
    spin: true,
  },
  pr_open: {
    label: "PR open",
    variant: "default",
    icon: GitPullRequestIcon,
  },
  merged: {
    label: "Merged",
    variant: "secondary",
    icon: GitMergeIcon,
  },
  failed: {
    label: "Failed",
    variant: "destructive",
    icon: CircleAlertIcon,
  },
};

export function StatusBadge({ status }: { status: AnyStatus }) {
  const meta = STATUS_META[status] ?? {
    label: status,
    variant: "outline" as const,
    icon: CheckCircle2Icon,
  };
  const Icon = meta.icon;

  return (
    <Badge
      variant={meta.variant}
      className="gap-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium"
    >
      <Icon className={`size-3 ${meta.spin ? "animate-spin" : ""}`} aria-hidden="true" />
      <span>{meta.label}</span>
    </Badge>
  );
}
