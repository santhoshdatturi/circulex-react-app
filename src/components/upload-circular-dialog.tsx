import { useRef, useState, type DragEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CircleAlertIcon,
  FileTextIcon,
  GitBranchIcon,
  Loader2Icon,
  UploadCloudIcon,
  XIcon,
} from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { uploadFileToPresignedUrl } from "@/lib/api";
import { formatBytes, getSafeErrorMessage } from "@/lib/format";
import {
  circularFormSchema,
  type Circular,
  type CircularFormValues,
} from "@/lib/validations/circular";

interface UploadCircularDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (circular: Circular) => void;
}

export function UploadCircularDialog({ open, onOpenChange, onCreated }: UploadCircularDialogProps) {
  const api = useApi();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadPhase, setUploadPhase] = useState<string | null>(null);

  const { data: repositories = [], isLoading: reposLoading } = useQuery({
    queryKey: ["github", "repositories"],
    queryFn: () => api.listConnectedRepositories(),
    enabled: open,
  });

  const form = useForm<CircularFormValues>({
    resolver: zodResolver(circularFormSchema),
    defaultValues: {
      title: "",
      regulator: "",
      referenceNumber: "",
      notes: "",
      repositoryIds: [],
    },
  });

  function applySelectedFile(file: File | undefined) {
    if (!file) {
      return;
    }
    setSelectedFile(file);
    setFileError(null);
    if (!form.getValues("title").trim()) {
      const stripped = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      form.setValue("title", stripped, { shouldValidate: true });
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    applySelectedFile(event.dataTransfer.files?.[0]);
  }

  function resetDialogState() {
    form.reset();
    setSelectedFile(null);
    setFileError(null);
    setSubmitError(null);
    setUploadProgress(null);
    setUploadPhase(null);
  }

  async function onSubmit(values: CircularFormValues) {
    if (!selectedFile) {
      setFileError("Select a regulatory circular file to upload.");
      return;
    }

    setSubmitError(null);
    setFileError(null);

    let createdFileId: string | null = null;
    const mimeType = selectedFile.type || "application/pdf";

    try {
      setUploadPhase("Preparing upload");
      setUploadProgress(10);
      const { fileId, uploadUrl } = await api.createUploadUrl({
        filename: selectedFile.name,
        mimeType,
        scope: "circulars",
      });
      createdFileId = fileId;

      setUploadPhase("Uploading document");
      await uploadFileToPresignedUrl(
        uploadUrl,
        selectedFile,
        (percent) => {
          setUploadProgress(Math.max(15, Math.min(90, percent)));
        },
        mimeType,
      );

      setUploadPhase("Registering circular");
      setUploadProgress(95);
      const created = await api.createCircular({
        ...values,
        fileId,
      });
      createdFileId = null;

      setUploadProgress(100);
      await queryClient.invalidateQueries({ queryKey: ["circulars"] });
      toast.success("Regulatory circular registered");
      resetDialogState();
      onOpenChange(false);
      onCreated?.(created);
    } catch (error) {
      if (createdFileId) {
        await api.deleteFile(createdFileId).catch(() => {
          // Best-effort cleanup of failed draft upload
        });
      }
      setSubmitError(getSafeErrorMessage(error));
      setUploadProgress(null);
      setUploadPhase(null);
    }
  }

  const isSubmitting = form.formState.isSubmitting || uploadPhase !== null;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSubmitting) {
          resetDialogState();
        }
        if (!isSubmitting) {
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold tracking-tight">
            Upload regulatory circular
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Upload your regulatory circular and select which connected bank repositories are in
            scope.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
          {submitError ? (
            <Alert variant="destructive">
              <CircleAlertIcon className="size-4" aria-hidden="true" />
              <AlertTitle>Upload failed</AlertTitle>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-1.5">
            <Label htmlFor="circular-file-input">Document file</Label>
            <Input
              ref={fileInputRef}
              id="circular-file-input"
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md"
              className="sr-only"
              onChange={(event) => applySelectedFile(event.target.files?.[0])}
            />
            {selectedFile ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileTextIcon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{selectedFile.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {formatBytes(selectedFile.size)}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Remove selected file"
                  disabled={isSubmitting}
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) {
                      fileInputRef.current.value = "";
                    }
                  }}
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${
                  isDragging ? "border-ring bg-accent/60" : "border-border bg-muted/20"
                }`}
              >
                <UploadCloudIcon className="size-5 text-muted-foreground" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="text-xs font-medium">Drop PDF or policy document here</p>
                  <p className="text-[11px] text-muted-foreground">
                    PDF, DOCX, TXT, or Markdown up to bucket limits
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose file
                </Button>
              </div>
            )}
            {fileError ? <p className="text-xs text-destructive">{fileError}</p> : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="circular-title">Title</Label>
            <Input
              id="circular-title"
              placeholder="RBI Master Direction on KYC Updates"
              disabled={isSubmitting}
              {...form.register("title")}
            />
            {form.formState.errors.title ? (
              <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="circular-regulator">Regulator</Label>
              <Input
                id="circular-regulator"
                placeholder="RBI, SEBI, MAS, SEC"
                disabled={isSubmitting}
                {...form.register("regulator")}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="circular-ref">Reference number</Label>
              <Input
                id="circular-ref"
                placeholder="RBI/2026/DOR-104"
                className="font-mono text-xs"
                disabled={isSubmitting}
                {...form.register("referenceNumber")}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="circular-notes">Notes</Label>
            <Textarea
              id="circular-notes"
              rows={2}
              placeholder="Key compliance scope or maker-checker context"
              disabled={isSubmitting}
              {...form.register("notes")}
            />
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label>Target repositories</Label>
              <span className="font-mono text-[11px] text-muted-foreground">
                Optional multi-repo scope
              </span>
            </div>
            {reposLoading ? (
              <p className="text-xs text-muted-foreground">Loading connected repositories</p>
            ) : repositories.length === 0 ? (
              <p className="rounded-md border border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                No repositories connected yet. You can still upload and assign repositories later.
              </p>
            ) : (
              <Controller
                control={form.control}
                name="repositoryIds"
                render={({ field }) => (
                  <ScrollArea className="max-h-36 rounded-md border border-border p-2">
                    <div className="grid gap-1.5">
                      {repositories.map((repo) => {
                        const checked = field.value.includes(repo.id);
                        return (
                          <Label
                            key={repo.id}
                            htmlFor={`repo-check-${repo.id}`}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 font-normal hover:bg-muted/50"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <Checkbox
                                id={`repo-check-${repo.id}`}
                                checked={checked}
                                disabled={isSubmitting}
                                onCheckedChange={(next) => {
                                  if (next === true) {
                                    field.onChange([...field.value, repo.id]);
                                  } else {
                                    field.onChange(field.value.filter((id) => id !== repo.id));
                                  }
                                }}
                              />
                              <GitBranchIcon
                                className="size-3.5 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <span className="truncate font-mono text-xs">{repo.fullName}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                              {repo.defaultBranch}
                            </span>
                          </Label>
                        );
                      })}
                    </div>
                  </ScrollArea>
                )}
              />
            )}
          </div>

          {uploadPhase ? (
            <div className="grid gap-1.5 rounded-md border border-border bg-muted/30 px-3 py-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium">
                  <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
                  <span>{uploadPhase}</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {uploadProgress ?? 0}%
                </span>
              </div>
              <Progress value={uploadProgress ?? 0} />
            </div>
          ) : null}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => {
                resetDialogState();
                onOpenChange(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                  <span>Uploading</span>
                </>
              ) : (
                <span>Upload circular</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
