import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  DownloadIcon,
  ExternalLinkIcon,
  FileTextIcon,
  GitBranchIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/status-badge";
import { UploadCircularDialog } from "@/components/upload-circular-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/hooks/use-api";
import { useTeamRole } from "@/hooks/use-team-role";
import { formatShortDate, getSafeErrorMessage } from "@/lib/format";
import {
  CIRCULAR_STATUS_LABELS,
  circularStatuses,
  type CircularStatus,
} from "@/lib/validations/circular";

type FilterValue = "all" | CircularStatus;

const STATUS_TABS: ReadonlyArray<{ value: FilterValue; label: string }> = [
  { value: "all", label: "All" },
  ...circularStatuses.map((value) => ({
    value,
    label: CIRCULAR_STATUS_LABELS[value],
  })),
];

export function CircularsPage() {
  const api = useApi();
  const navigate = useNavigate();
  const { canEditCirculars } = useTeamRole();

  const [statusFilter, setStatusFilter] = useState<FilterValue>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);

  const {
    data: circulars = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["circulars", statusFilter],
    queryFn: () => api.listCirculars(statusFilter === "all" ? undefined : statusFilter),
  });

  const filteredCirculars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return circulars;
    }
    return circulars.filter((item) => {
      const haystacks = [
        item.title,
        item.regulator ?? "",
        item.referenceNumber ?? "",
        item.file?.filename ?? "",
        item.sourceUrl ?? "",
      ];
      return haystacks.some((value) => value.toLowerCase().includes(q));
    });
  }, [circulars, searchQuery]);

  async function handleDownload(fileId: string) {
    try {
      const { downloadUrl } = await api.getDownloadUrl(fileId);
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(getSafeErrorMessage(err, "Could not generate download link."));
    }
  }

  return (
    <AppShell
      crumbs={[{ label: "Circulars" }]}
      actions={
        canEditCirculars ? (
          <Button size="sm" onClick={() => setUploadOpen(true)}>
            <PlusIcon className="size-3.5" aria-hidden="true" />
            <span>Upload circular</span>
          </Button>
        ) : null
      }
    >
      <div className="grid gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="font-sans text-xl font-bold tracking-tight">Regulatory circulars</h1>
          <p className="text-xs text-muted-foreground">
            Upload regulatory circulars, track affected repositories, and inspect pull requests.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as FilterValue)}
          >
            <TabsList className="h-8 flex-wrap">
              {STATUS_TABS.map((tab) => (
                <TabsTrigger key={tab.value} value={tab.value} className="h-6 px-2.5 text-xs">
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="relative w-full sm:w-64">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search circulars"
              placeholder="Filter by title, ref, or file"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>

        {isError ? (
          <Card className="rounded-xl shadow-none">
            <CardContent className="py-8 text-center text-xs text-destructive">
              {getSafeErrorMessage(error, "Failed to load regulatory circulars.")}
            </CardContent>
          </Card>
        ) : isLoading ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="grid grid-cols-6 gap-4 border-b border-border px-4 py-2.5">
              <Skeleton className="h-3.5 w-20 rounded-sm" />
              <Skeleton className="h-3.5 w-16 rounded-sm" />
              <Skeleton className="h-3.5 w-24 rounded-sm" />
              <Skeleton className="h-3.5 w-12 rounded-sm" />
              <Skeleton className="h-3.5 w-14 rounded-sm" />
              <Skeleton className="ml-auto h-3.5 w-14 rounded-sm" />
            </div>
            <div className="divide-y divide-border">
              {[0, 1, 2].map((row) => (
                <div key={row} className="grid grid-cols-6 items-center gap-4 px-4 py-3.5">
                  <Skeleton className="h-4 w-36 rounded-sm" />
                  <Skeleton className="h-5 w-14 rounded-md" />
                  <Skeleton className="h-4 w-28 rounded-sm" />
                  <Skeleton className="h-4 w-8 rounded-sm" />
                  <Skeleton className="h-5 w-16 rounded-md" />
                  <Skeleton className="ml-auto h-4 w-16 rounded-sm" />
                </div>
              ))}
            </div>
          </div>
        ) : filteredCirculars.length === 0 ? (
          <Card className="rounded-xl border-dashed shadow-none">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted/50">
                <FileTextIcon className="size-4 text-muted-foreground" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">No regulatory circulars found</p>
                <p className="text-xs text-muted-foreground">
                  {searchQuery || statusFilter !== "all"
                    ? "Try clearing your search or status filter."
                    : "Upload your first regulatory circular PDF to get started."}
                </p>
              </div>
              {canEditCirculars && !searchQuery && statusFilter === "all" ? (
                <Button size="sm" onClick={() => setUploadOpen(true)}>
                  <PlusIcon className="size-3.5" aria-hidden="true" />
                  <span>Upload circular</span>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Regulatory circulars table"
            className="overflow-x-auto rounded-xl border border-border bg-card"
          >
            <Table>
              <TableCaption className="sr-only">
                Team regulatory circulars and processing status
              </TableCaption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className="h-9 text-xs">
                    Circular
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Regulator
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Document
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Repos
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-xs">
                    Status
                  </TableHead>
                  <TableHead scope="col" className="h-9 text-right text-xs">
                    Created
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="[&_tr:last-child]:border-b [&_tr:last-child]:border-border">
                {filteredCirculars.map((circular) => (
                  <TableRow key={circular.id}>
                    <TableCell className="max-w-xs py-2.5">
                      <Link
                        to={`/circulars/${circular.id}`}
                        className="block truncate text-sm font-medium text-foreground hover:underline"
                      >
                        {circular.title}
                      </Link>
                      {circular.referenceNumber ? (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {circular.referenceNumber}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="py-2.5">
                      {circular.regulator ? (
                        <Badge variant="outline" className="rounded-md font-mono text-[11px]">
                          {circular.regulator}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">None</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-52 py-2.5">
                      {circular.file && circular.fileId ? (
                        <Button
                          variant="ghost"
                          size="xs"
                          className="max-w-full justify-start gap-1.5 px-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
                          onClick={() => handleDownload(circular.fileId!)}
                        >
                          <DownloadIcon className="size-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{circular.file.filename}</span>
                        </Button>
                      ) : circular.sourceUrl ? (
                        <a
                          href={circular.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={circular.sourceUrl}
                          className="inline-flex max-w-full items-center gap-1.5 px-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                        >
                          <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {(() => {
                              try {
                                return new URL(circular.sourceUrl).hostname;
                              } catch {
                                return circular.sourceUrl;
                              }
                            })()}
                          </span>
                        </a>
                      ) : circular.status === "ingesting" ? (
                        <span className="text-xs text-muted-foreground">Fetching from URL...</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Attached document</span>
                      )}
                    </TableCell>
                    <TableCell className="py-2.5">
                      <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-muted-foreground">
                        <GitBranchIcon className="size-3" aria-hidden="true" />
                        <span>{circular.repositories.length}</span>
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5">
                      <StatusBadge status={circular.status} />
                    </TableCell>
                    <TableCell className="py-2.5 text-right font-mono text-xs tabular-nums text-muted-foreground">
                      {formatShortDate(circular.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <UploadCircularDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onCreated={(created) => navigate(`/circulars/${created.id}`)}
      />
    </AppShell>
  );
}
