import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon, Loader2Icon, SendIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { useTeamRole } from "@/hooks/use-team-role";
import { getSafeErrorMessage } from "@/lib/format";
import type { ParameterProposal } from "@/lib/validations/circular";

type ProposalActionMode = "submit" | "approve" | "reject" | "apply";

const SCOPE_LABELS: Record<string, string> = {
  maker_checker_db: "Database parameter",
  code_and_db: "Code and database",
  code_only: "Code rule",
};

const DIALOG_COPY: Record<
  ProposalActionMode,
  { title: string; description: string; submitLabel: string; pendingLabel: string }
> = {
  submit: {
    title: "Submit parameter proposal",
    description: "Confirm or adjust the proposed parameter value and send it for checker review.",
    submitLabel: "Submit for review",
    pendingLabel: "Submitting",
  },
  approve: {
    title: "Approve parameter proposal",
    description: "Verify the proposed value against regulatory requirements before approval.",
    submitLabel: "Approve change",
    pendingLabel: "Approving",
  },
  reject: {
    title: "Reject parameter proposal",
    description: "Return this proposal to draft with review notes for the analyst.",
    submitLabel: "Reject change",
    pendingLabel: "Rejecting",
  },
  apply: {
    title: "Mark parameter applied",
    description: "Confirm this approved parameter update has been applied in the target system.",
    submitLabel: "Confirm applied",
    pendingLabel: "Saving",
  },
};

export function ComplianceReportPanel({ circularId }: { circularId: string }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const { canEditCirculars, canReviewProposals } = useTeamRole();

  const [selectedProposal, setSelectedProposal] = useState<ParameterProposal | null>(null);
  const [actionMode, setActionMode] = useState<ProposalActionMode>("submit");
  const [proposedValue, setProposedValue] = useState("");
  const [note, setNote] = useState("");

  const {
    data: report,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["circulars", "report", circularId],
    queryFn: () => api.getCircularReport(circularId),
    enabled: Boolean(circularId),
  });

  const actionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedProposal) {
        return null;
      }
      const trimmedNote = note.trim() || undefined;
      if (actionMode === "submit") {
        return api.submitParameterProposal(circularId, selectedProposal.proposalId, {
          proposedValue: proposedValue.trim() || selectedProposal.proposedValue,
          note: trimmedNote,
        });
      }
      if (actionMode === "approve" || actionMode === "reject") {
        return api.decideParameterProposal(circularId, selectedProposal.proposalId, {
          decision: actionMode,
          note: trimmedNote,
        });
      }
      return api.applyParameterProposal(circularId, selectedProposal.proposalId, {
        note: trimmedNote,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["circulars"] });
      toast.success("Parameter proposal updated");
      setSelectedProposal(null);
      setNote("");
    },
    onError: (err) => {
      toast.error(getSafeErrorMessage(err, "Could not update parameter proposal."));
    },
  });

  function openAction(proposal: ParameterProposal, mode: ProposalActionMode) {
    setSelectedProposal(proposal);
    setActionMode(mode);
    setProposedValue(proposal.proposedValue);
    setNote("");
  }

  if (isLoading) {
    return <Skeleton className="h-44 w-full rounded-xl border border-border" />;
  }

  if (isError || !report || !report.reportAvailable) {
    return (
      <Card className="rounded-xl shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">
            Parameter proposals and compliance report
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="py-2 text-xs text-muted-foreground">
            Compliance mapping and parameter proposals will appear here once analysis completes.
          </p>
        </CardContent>
      </Card>
    );
  }

  const activeCopy = DIALOG_COPY[actionMode];

  return (
    <>
      {report.impactAnalysis || report.summary ? (
        <Card className="rounded-xl shadow-none">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
            <CardTitle className="text-sm font-medium">Compliance analysis summary</CardTitle>
            <Badge variant="outline" className="rounded-md font-mono text-[11px]">
              {SCOPE_LABELS[report.changeScope] ?? report.changeScope}
            </Badge>
          </CardHeader>
          <CardContent className="grid gap-3 text-xs leading-relaxed text-muted-foreground">
            {report.summary ? <p>{report.summary}</p> : null}
            {report.impactAnalysis ? (
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-foreground">
                <p className="mb-1 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  Impact assessment
                </p>
                <p className="whitespace-pre-line text-xs leading-relaxed">
                  {report.impactAnalysis}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card className="rounded-xl shadow-none">
        <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontalIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <CardTitle className="text-sm font-medium">Maker-checker parameter proposals</CardTitle>
          </div>
          <Badge variant="outline" className="rounded-md font-mono text-[11px] tabular-nums">
            {report.parameterProposals.length}
          </Badge>
        </CardHeader>
        <CardContent>
          {report.parameterProposals.length === 0 ? (
            <p className="py-3 text-xs text-muted-foreground">
              No configurable parameter proposals were flagged for this circular.
            </p>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Parameter proposals table"
              className="overflow-x-auto rounded-md border border-border"
            >
              <Table>
                <TableCaption className="sr-only">
                  Maker-checker parameter change proposals
                </TableCaption>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col" className="h-9 text-xs">
                      Policy and key
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      System or table
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Current
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Proposed
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Status
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-right text-xs">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="[&_tr:last-child]:border-b [&_tr:last-child]:border-border">
                  {report.parameterProposals.map((proposal) => {
                    const unitSuffix = proposal.unit ? ` ${proposal.unit}` : "";
                    return (
                      <TableRow key={proposal.proposalId}>
                        <TableCell className="py-2.5">
                          <div className="font-mono text-xs font-medium">
                            {proposal.parameterKey}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {proposal.policyId}
                          </div>
                        </TableCell>
                        <TableCell className="py-2.5 font-mono text-xs text-muted-foreground">
                          {proposal.serviceOrTable || "General config"}
                        </TableCell>
                        <TableCell className="py-2.5 font-mono text-xs tabular-nums text-muted-foreground">
                          {`${proposal.currentValue}${unitSuffix}`}
                        </TableCell>
                        <TableCell className="py-2.5 font-mono text-xs font-medium tabular-nums">
                          {`${proposal.proposedValue}${unitSuffix}`}
                        </TableCell>
                        <TableCell className="py-2.5">
                          <StatusBadge status={proposal.status} />
                        </TableCell>
                        <TableCell className="py-2.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {canEditCirculars &&
                            (proposal.status === "pending_maker" ||
                              proposal.status === "rejected") ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openAction(proposal, "submit")}
                              >
                                <SendIcon className="size-3" aria-hidden="true" />
                                <span>Submit</span>
                              </Button>
                            ) : null}
                            {canReviewProposals && proposal.status === "pending_checker" ? (
                              <>
                                <Button size="sm" onClick={() => openAction(proposal, "approve")}>
                                  <CheckIcon className="size-3" aria-hidden="true" />
                                  <span>Approve</span>
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openAction(proposal, "reject")}
                                >
                                  <XIcon className="size-3" aria-hidden="true" />
                                  <span>Reject</span>
                                </Button>
                              </>
                            ) : null}
                            {canEditCirculars && proposal.status === "approved" ? (
                              <Button size="sm" onClick={() => openAction(proposal, "apply")}>
                                <CheckIcon className="size-3" aria-hidden="true" />
                                <span>Mark applied</span>
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {report.parameterChanges.length > 0 ? (
        <Card className="rounded-xl shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Observed code value updates</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              tabIndex={0}
              role="region"
              aria-label="Observed code updates table"
              className="overflow-x-auto rounded-md border border-border"
            >
              <Table>
                <TableCaption className="sr-only">
                  Observed parameter and rule updates in connected repositories
                </TableCaption>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col" className="h-9 text-xs">
                      File
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Parameter
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Previous
                    </TableHead>
                    <TableHead scope="col" className="h-9 text-xs">
                      Updated
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="[&_tr:last-child]:border-b [&_tr:last-child]:border-border">
                  {report.parameterChanges.map((change, idx) => (
                    <TableRow key={`${change.repository}-${change.filePath}-${idx}`}>
                      <TableCell className="py-2.5 font-mono text-xs text-muted-foreground">
                        {change.filePath}
                      </TableCell>
                      <TableCell className="py-2.5 font-mono text-xs font-medium">
                        {change.parameterOrRule}
                      </TableCell>
                      <TableCell className="py-2.5 font-mono text-xs tabular-nums text-muted-foreground">
                        {change.previousValue}
                      </TableCell>
                      <TableCell className="py-2.5 font-mono text-xs font-medium tabular-nums">
                        {change.newValue}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Dialog
        open={Boolean(selectedProposal)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedProposal(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold tracking-tight">
              {activeCopy.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {activeCopy.description}
            </DialogDescription>
          </DialogHeader>

          {selectedProposal ? (
            <div className="grid gap-4">
              <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <span className="text-muted-foreground">Parameter</span>
                <span className="font-mono font-medium">{selectedProposal.parameterKey}</span>
                <span className="text-muted-foreground">Current</span>
                <span className="font-mono tabular-nums">
                  {selectedProposal.currentValue}
                  {selectedProposal.unit ? ` ${selectedProposal.unit}` : ""}
                </span>
                {actionMode !== "submit" ? (
                  <>
                    <span className="text-muted-foreground">Proposed</span>
                    <span className="font-mono font-medium tabular-nums">
                      {selectedProposal.proposedValue}
                      {selectedProposal.unit ? ` ${selectedProposal.unit}` : ""}
                    </span>
                  </>
                ) : null}
              </div>

              {actionMode === "submit" ? (
                <div className="grid gap-1.5">
                  <Label htmlFor="maker-proposed-value">Proposed value</Label>
                  <Input
                    id="maker-proposed-value"
                    className="font-mono text-xs"
                    value={proposedValue}
                    onChange={(event) => setProposedValue(event.target.value)}
                  />
                </div>
              ) : null}

              <div className="grid gap-1.5">
                <Label htmlFor="proposal-note">Review note</Label>
                <Textarea
                  id="proposal-note"
                  rows={3}
                  placeholder="Optional audit note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSelectedProposal(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={actionMutation.isPending}
                  variant={actionMode === "reject" ? "destructive" : "default"}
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
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
