import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { formatDateTime, getSafeErrorMessage } from "@/lib/format";
import type { ParameterProposal } from "@/lib/validations/circular";

export type ProposalDialogMode = "details" | "submit" | "approve" | "reject";

const DIALOG_COPY: Record<
  ProposalDialogMode,
  { title: string; description: string; submitLabel?: string; pendingLabel?: string }
> = {
  details: {
    title: "Parameter proposal details",
    description:
      "Approved values are recorded as an audit-ready specification for authorized database personnel.",
  },
  submit: {
    title: "Submit parameter proposal",
    description:
      "Confirm or adjust the proposed parameter value and send it for reviewer sign-off.",
    submitLabel: "Submit for review",
    pendingLabel: "Submitting",
  },
  approve: {
    title: "Approve parameter proposal",
    description:
      "Verify the proposed value against regulatory requirements so authorized personnel can update the database.",
    submitLabel: "Approve proposal",
    pendingLabel: "Approving",
  },
  reject: {
    title: "Reject parameter proposal",
    description: "Return this proposal to draft with review notes for the analyst.",
    submitLabel: "Reject proposal",
    pendingLabel: "Rejecting",
  },
};

function ParameterProposalDialogBody({
  circularId,
  proposal,
  mode,
  onClose,
}: {
  circularId: string;
  proposal: ParameterProposal;
  mode: ProposalDialogMode;
  onClose: () => void;
}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [proposedValue, setProposedValue] = useState(proposal.proposedValue);
  const [note, setNote] = useState("");

  const actionMutation = useMutation({
    mutationFn: async () => {
      if (mode === "details") {
        return null;
      }
      const trimmedNote = note.trim() || undefined;
      if (mode === "submit") {
        return api.submitParameterProposal(circularId, proposal.proposalId, {
          proposedValue: proposedValue.trim() || proposal.proposedValue,
          note: trimmedNote,
        });
      }
      return api.decideParameterProposal(circularId, proposal.proposalId, {
        decision: mode,
        note: trimmedNote,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["circulars"] });
      toast.success("Parameter proposal updated");
      onClose();
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Could not update parameter proposal."));
    },
  });

  const activeCopy = DIALOG_COPY[mode];
  const unitSuffix = proposal.unit ? ` ${proposal.unit}` : "";

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base font-semibold tracking-tight">
          {activeCopy.title}
        </DialogTitle>
        <DialogDescription className="text-xs text-muted-foreground">
          {activeCopy.description}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-y border-border py-3 text-xs">
          <dt className="text-muted-foreground">Parameter</dt>
          <dd className="font-mono font-medium text-foreground">{proposal.parameterKey}</dd>

          <dt className="text-muted-foreground">Status</dt>
          <dd>
            <StatusBadge status={proposal.status} />
          </dd>

          {proposal.serviceOrTable ? (
            <>
              <dt className="text-muted-foreground">Target</dt>
              <dd className="font-mono text-[11px] text-foreground">{proposal.serviceOrTable}</dd>
            </>
          ) : null}

          <dt className="text-muted-foreground">Current</dt>
          <dd className="font-mono tabular-nums text-muted-foreground">
            {`${proposal.currentValue}${unitSuffix}`}
          </dd>

          {mode !== "submit" ? (
            <>
              <dt className="text-muted-foreground">Proposed</dt>
              <dd className="font-mono font-medium tabular-nums text-foreground">
                {`${proposal.proposedValue}${unitSuffix}`}
              </dd>
            </>
          ) : null}

          {proposal.mcpSource ? (
            <>
              <dt className="text-muted-foreground">MCP source</dt>
              <dd className="font-mono text-[11px] text-muted-foreground">{proposal.mcpSource}</dd>
            </>
          ) : null}

          {proposal.rationale ? (
            <>
              <dt className="text-muted-foreground">Rationale</dt>
              <dd className="leading-relaxed text-foreground">{proposal.rationale}</dd>
            </>
          ) : null}

          {proposal.submittedAt || proposal.submissionNote ? (
            <>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd className="text-foreground">
                {proposal.submittedAt ? formatDateTime(proposal.submittedAt) : "Recorded"}
                {proposal.submissionNote ? ` — "${proposal.submissionNote}"` : ""}
              </dd>
            </>
          ) : null}

          {proposal.reviewedAt || proposal.reviewNote ? (
            <>
              <dt className="text-muted-foreground">Reviewed</dt>
              <dd className="text-foreground">
                {proposal.reviewedAt ? formatDateTime(proposal.reviewedAt) : "Recorded"}
                {proposal.reviewNote ? ` — "${proposal.reviewNote}"` : ""}
              </dd>
            </>
          ) : null}
        </dl>

        {mode === "submit" ? (
          <div className="grid gap-1.5">
            <Label htmlFor="maker-proposed-value" required>
              Proposed value
            </Label>
            <Input
              id="maker-proposed-value"
              className="font-mono text-xs"
              value={proposedValue}
              onChange={(event) => setProposedValue(event.target.value)}
            />
          </div>
        ) : null}

        {mode !== "details" ? (
          <div className="grid gap-1.5">
            <Label htmlFor="proposal-note">Audit note</Label>
            <Textarea
              id="proposal-note"
              rows={3}
              placeholder="Optional audit note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
        ) : null}

        <DialogFooter>
          {mode === "details" ? (
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={actionMutation.isPending}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={actionMutation.isPending}
                variant={mode === "reject" ? "destructive" : "default"}
                onClick={() => actionMutation.mutate()}
              >
                {actionMutation.isPending ? (
                  <>
                    <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
                    <span>{activeCopy.pendingLabel}</span>
                  </>
                ) : (
                  activeCopy.submitLabel
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </div>
    </>
  );
}

export function ParameterProposalDialog({
  circularId,
  proposal,
  mode,
  onClose,
}: {
  circularId: string;
  proposal: ParameterProposal | null;
  mode: ProposalDialogMode;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={Boolean(proposal)}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        {proposal ? (
          <ParameterProposalDialogBody
            key={`${proposal.proposalId}-${mode}`}
            circularId={circularId}
            proposal={proposal}
            mode={mode}
            onClose={onClose}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
