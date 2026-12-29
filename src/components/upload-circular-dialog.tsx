import { useRef, useState, type DragEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2Icon,
  CircleAlertIcon,
  FileTextIcon,
  GitBranchIcon,
  Link2Icon,
  Loader2Icon,
  RotateCwIcon,
  UploadCloudIcon,
  XIcon,
} from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { ApiError, uploadFileToPresignedUrl } from "@/lib/api";
import { AppErrorCode } from "@/lib/errors";
import { formatBytes, getSafeErrorMessage } from "@/lib/format";
import type { Circular, CircularFormValues } from "@/lib/validations/circular";

type FileUploadStatus = "idle" | "uploading" | "uploaded" | "error";
type IngestionMode = "file" | "url";

const dialogFormSchema = z.object({
  title: z.string().trim().max(255),
  regulator: z.string().trim().max(120),
  referenceNumber: z.string().trim().max(120),
  notes: z.string().trim().max(2000),
  repositoryIds: z.array(z.string()),
});

interface UploadCircularDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (circular: Circular) => void;
}

export function UploadCircularDialog({ open, onOpenChange, onCreated }: UploadCircularDialogProps) {
  const api = useApi();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const pendingFileIdRef = useRef<string | null>(null);
  const uploadSeqRef = useRef(0);

  const [mode, setMode] = useState<IngestionMode>("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedFileId, setUploadedFileId] = useState<string | null>(null);
  const [fileUploadStatus, setFileUploadStatus] = useState<FileUploadStatus>("idle");
  const [fileError, setFileError] = useState<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [targetError, setTargetError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const { data: repositories = [], isLoading: reposLoading } = useQuery({
    queryKey: ["github", "repositories"],
    queryFn: () => api.listConnectedRepositories(),
    enabled: open,
  });

  const { data: mcpServers = [], isLoading: mcpLoading } = useQuery({
    queryKey: ["mcp-servers"],
    queryFn: () => api.listMcpServers(),
    enabled: open,
  });

  const hasActiveMcp = mcpServers.some((server) => server.isActive);

  const form = useForm<CircularFormValues>({
    resolver: zodResolver(dialogFormSchema),
    mode: "onChange",
    defaultValues: {
      title: "",
      regulator: "",
      referenceNumber: "",
      notes: "",
      repositoryIds: [],
    },
  });

  function cleanupPendingUpload() {
    uploadSeqRef.current += 1;
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;

    const pendingFileId = pendingFileIdRef.current;
    pendingFileIdRef.current = null;
    if (pendingFileId) {
      void api.deleteFile(pendingFileId).catch(() => {
        // Best-effort cleanup of unsubmitted draft upload
      });
    }
  }

  async function startFileUpload(file: File) {
    cleanupPendingUpload();
    const seq = uploadSeqRef.current;
    const controller = new AbortController();
    uploadAbortRef.current = controller;

    setUploadedFileId(null);
    setFileError(null);
    setFileUploadStatus("uploading");

    const mimeType = file.type || "application/pdf";

    try {
      const { fileId, uploadUrl } = await api.createUploadUrl({
        filename: file.name,
        mimeType,
        scope: "circulars",
      });

      if (seq !== uploadSeqRef.current || controller.signal.aborted) {
        void api.deleteFile(fileId).catch(() => {});
        return;
      }

      pendingFileIdRef.current = fileId;

      await uploadFileToPresignedUrl(uploadUrl, file, undefined, mimeType, controller.signal);

      if (seq !== uploadSeqRef.current || controller.signal.aborted) {
        return;
      }

      uploadAbortRef.current = null;
      setUploadedFileId(fileId);
      setFileUploadStatus("uploaded");
    } catch (error) {
      if (
        seq !== uploadSeqRef.current ||
        (error instanceof ApiError && error.code === AppErrorCode.UPLOAD_ABORTED)
      ) {
        return;
      }

      const pendingFileId = pendingFileIdRef.current;
      pendingFileIdRef.current = null;
      if (pendingFileId) {
        void api.deleteFile(pendingFileId).catch(() => {});
      }

      uploadAbortRef.current = null;
      setUploadedFileId(null);
      setFileUploadStatus("error");
      setFileError(getSafeErrorMessage(error));
    }
  }

  function applySelectedFile(file: File | undefined) {
    if (!file || form.formState.isSubmitting) {
      return;
    }
    setSelectedFile(file);
    setSubmitError(null);
    if (!form.getValues("title").trim()) {
      const stripped = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      form.setValue("title", stripped, { shouldValidate: true });
    }
    void startFileUpload(file);
  }

  function handleRemoveFile() {
    cleanupPendingUpload();
    setSelectedFile(null);
    setUploadedFileId(null);
    setFileUploadStatus("idle");
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    applySelectedFile(event.dataTransfer.files?.[0]);
  }

  function resetDialogState() {
    cleanupPendingUpload();
    form.reset();
    setMode("file");
    setSelectedFile(null);
    setUploadedFileId(null);
    setFileUploadStatus("idle");
    setFileError(null);
    setSourceUrl("");
    setUrlError(null);
    setTargetError(null);
    setSubmitError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function onSubmit(values: CircularFormValues) {
    setSubmitError(null);
    setFileError(null);
    setUrlError(null);
    setTargetError(null);

    if (!reposLoading && !mcpLoading && !hasActiveMcp && values.repositoryIds.length === 0) {
      setTargetError("Select at least one repository or connect an active MCP server.");
      return;
    }

    if (mode === "file") {
      if (!values.title.trim()) {
        form.setError("title", { message: "Title is required" });
        return;
      }
      if (!selectedFile) {
        setFileError("Select a regulatory circular file to upload.");
        return;
      }
      if (fileUploadStatus === "uploading") {
        return;
      }
      if (!uploadedFileId) {
        setFileError("Wait for the document upload to finish or retry uploading the file.");
        return;
      }

      try {
        const created = await api.createCircular({
          ...values,
          fileId: uploadedFileId,
        });
        pendingFileIdRef.current = null;

        await queryClient.invalidateQueries({ queryKey: ["circulars"] });
        toast.success("Regulatory circular registered");
        resetDialogState();
        onOpenChange(false);
        onCreated?.(created);
      } catch (error) {
        setSubmitError(getSafeErrorMessage(error));
      }
      return;
    }

    const trimmedUrl = sourceUrl.trim();
    if (!trimmedUrl) {
      setUrlError("Enter a public URL for the regulatory circular.");
      return;
    }

    try {
      const created = await api.createCircular({
        ...values,
        title: values.title.trim() || undefined,
        sourceUrl: trimmedUrl,
      });

      await queryClient.invalidateQueries({ queryKey: ["circulars"] });
      toast.success("Circular URL ingestion started");
      resetDialogState();
      onOpenChange(false);
      onCreated?.(created);
    } catch (error) {
      setSubmitError(getSafeErrorMessage(error));
    }
  }

  const isUploadingFile = fileUploadStatus === "uploading";
  const isSubmitting = form.formState.isSubmitting;
  const hasFormErrors = Object.keys(form.formState.errors).length > 0;
  const titleValue = useWatch({ control: form.control, name: "title" }) ?? "";
  const canSubmit =
    mode === "file"
      ? !isUploadingFile &&
        !isSubmitting &&
        Boolean(uploadedFileId) &&
        Boolean(titleValue.trim()) &&
        !hasFormErrors
      : !isSubmitting && Boolean(sourceUrl.trim()) && !hasFormErrors;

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
            Upload a regulatory circular and select target repositories or connect an active MCP
            server.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
          {submitError ? (
            <Alert variant="destructive">
              <CircleAlertIcon className="size-4" aria-hidden="true" />
              <AlertTitle>{mode === "url" ? "URL submission failed" : "Upload failed"}</AlertTitle>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <Tabs
            value={mode}
            onValueChange={(next) => {
              if (isSubmitting) {
                return;
              }
              setMode(next as IngestionMode);
              setSubmitError(null);
              setFileError(null);
              setUrlError(null);
              setTargetError(null);
              form.clearErrors("title");
            }}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="file" className="gap-1.5 text-xs">
                <UploadCloudIcon className="size-3.5" aria-hidden="true" />
                <span>Upload file</span>
              </TabsTrigger>
              <TabsTrigger value="url" className="gap-1.5 text-xs">
                <Link2Icon className="size-3.5" aria-hidden="true" />
                <span>Public URL</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {mode === "file" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="circular-file-input" required>
                Document file
              </Label>
              <Input
                ref={fileInputRef}
                id="circular-file-input"
                type="file"
                accept=".pdf,.doc,.docx,.txt,.md"
                className="sr-only"
                onChange={(event) => applySelectedFile(event.target.files?.[0])}
              />
              {selectedFile ? (
                <div className="flex h-36 flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 px-4 text-center">
                  <div className="flex size-8 items-center justify-center rounded-md border border-border bg-background">
                    <FileTextIcon
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="w-full max-w-sm space-y-0.5">
                    <p className="truncate text-xs font-medium">{selectedFile.name}</p>
                    <div className="flex items-center justify-center gap-2 font-mono text-[11px] text-muted-foreground">
                      <span>{formatBytes(selectedFile.size)}</span>
                      <span>•</span>
                      {fileUploadStatus === "uploading" ? (
                        <span className="inline-flex items-center gap-1 text-foreground">
                          <Loader2Icon className="size-3 animate-spin" aria-hidden="true" />
                          <span>Uploading...</span>
                        </span>
                      ) : fileUploadStatus === "uploaded" ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2Icon className="size-3" aria-hidden="true" />
                          <span>Uploaded</span>
                        </span>
                      ) : fileUploadStatus === "error" ? (
                        <span className="text-destructive">Upload failed</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {fileUploadStatus === "error" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={isSubmitting}
                        onClick={() => void startFileUpload(selectedFile)}
                      >
                        <RotateCwIcon className="size-3" aria-hidden="true" />
                        <span>Retry</span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={isSubmitting}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Replace file
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-label="Remove selected file"
                      disabled={isSubmitting}
                      onClick={handleRemoveFile}
                    >
                      <XIcon className="size-3" aria-hidden="true" />
                      <span>Remove</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`flex h-36 flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 text-center transition-colors ${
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
          ) : (
            <div className="grid gap-1.5">
              <Label htmlFor="circular-source-url" required>
                Public URL
              </Label>
              <Input
                id="circular-source-url"
                type="url"
                placeholder="https://www.rbi.org.in/..."
                className="font-mono text-xs"
                disabled={isSubmitting}
                value={sourceUrl}
                onChange={(event) => {
                  setSourceUrl(event.target.value);
                  setUrlError(null);
                  setSubmitError(null);
                }}
              />
              <p className="text-[11px] text-muted-foreground">
                Circulex will fetch and archive the public webpage or PDF in the background.
              </p>
              {urlError ? <p className="text-xs text-destructive">{urlError}</p> : null}
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="circular-title" required={mode === "file"}>
              Title
            </Label>
            <Input
              id="circular-title"
              placeholder={
                mode === "url"
                  ? "Auto-detected from page or URL if left blank"
                  : "RBI Master Direction on KYC Updates"
              }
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
              placeholder="Key compliance scope or DB parameter context"
              disabled={isSubmitting}
              {...form.register("notes")}
            />
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label required={!hasActiveMcp}>Target repositories</Label>
              <span className="font-mono text-[11px] text-muted-foreground">
                {hasActiveMcp
                  ? "Optional (active MCP server connected)"
                  : "Required unless an active MCP server is connected"}
              </span>
            </div>
            {reposLoading ? (
              <p className="text-xs text-muted-foreground">Loading repositories</p>
            ) : repositories.length === 0 ? (
              <p className="rounded-md border border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                {hasActiveMcp
                  ? "No repositories installed. Analysis will run against your active MCP server(s)."
                  : "No repositories installed and no active MCP server connected."}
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
                                  setTargetError(null);
                                  setSubmitError(null);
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
            {targetError ? <p className="text-xs text-destructive">{targetError}</p> : null}
          </div>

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
            <Button type="submit" disabled={!canSubmit}>
              {isSubmitting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
                  <span>Submitting</span>
                </>
              ) : (
                <span>{mode === "url" ? "Ingest URL" : "Upload circular"}</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
