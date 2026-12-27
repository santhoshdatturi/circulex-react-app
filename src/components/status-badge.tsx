import {
  CheckCircle2Icon,
  CircleAlertIcon,
  ClockIcon,
  FileUpIcon,
  GitMergeIcon,
  GitPullRequestClosedIcon,
  GitPullRequestIcon,
  Loader2Icon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  CIRCULAR_STATUS_LABELS,
  type CircularRepoStatus,
  type CircularStatus,
  type ParameterProposalStatus,
} from "@/lib/validations/circular";

type AnyStatus = CircularStatus | CircularRepoStatus | ParameterProposalStatus;

const STATUS_META: Record<
  AnyStatus,
  {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive";
    icon: typeof ClockIcon;
    spin?: boolean;
  }
> = {
  ingesting: {
    label: CIRCULAR_STATUS_LABELS.ingesting,
    variant: "outline",
    icon: Loader2Icon,
    spin: true,
  },
  uploaded: {
    label: CIRCULAR_STATUS_LABELS.uploaded,
    variant: "secondary",
    icon: FileUpIcon,
  },
  pending: {
    label: "Pending",
    variant: "secondary",
    icon: ClockIcon,
  },
  queued: {
    label: CIRCULAR_STATUS_LABELS.queued,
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
    label: CIRCULAR_STATUS_LABELS.processing,
    variant: "outline",
    icon: Loader2Icon,
    spin: true,
  },
  awaiting_review: {
    label: CIRCULAR_STATUS_LABELS.awaiting_review,
    variant: "outline",
    icon: ClockIcon,
  },
  pr_open: {
    label: CIRCULAR_STATUS_LABELS.pr_open,
    variant: "default",
    icon: GitPullRequestIcon,
  },
  partially_merged: {
    label: CIRCULAR_STATUS_LABELS.partially_merged,
    variant: "outline",
    icon: GitMergeIcon,
  },
  merged: {
    label: CIRCULAR_STATUS_LABELS.merged,
    variant: "secondary",
    icon: GitMergeIcon,
  },
  closed: {
    label: CIRCULAR_STATUS_LABELS.closed,
    variant: "secondary",
    icon: GitPullRequestClosedIcon,
  },
  timed_out: {
    label: CIRCULAR_STATUS_LABELS.timed_out,
    variant: "destructive",
    icon: ClockIcon,
  },
  failed: {
    label: CIRCULAR_STATUS_LABELS.failed,
    variant: "destructive",
    icon: CircleAlertIcon,
  },
  pending_submission: {
    label: "Draft",
    variant: "secondary",
    icon: ClockIcon,
  },
  pending_review: {
    label: "In review",
    variant: "outline",
    icon: ClockIcon,
  },
  approved: {
    label: "Approved",
    variant: "default",
    icon: CheckCircle2Icon,
  },
  rejected: {
    label: "Rejected",
    variant: "destructive",
    icon: CircleAlertIcon,
  },
  applied: {
    label: "Applied",
    variant: "secondary",
    icon: CheckCircle2Icon,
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
