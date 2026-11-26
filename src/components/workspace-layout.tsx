import { useState } from "react";
import { Outlet } from "react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { WorkspaceHeaderContext } from "@/hooks/use-workspace-header";

export function WorkspaceLayout() {
  const [headerSlotEl, setHeaderSlotEl] = useState<HTMLDivElement | null>(null);

  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-1.5 focus:text-xs focus:font-medium focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>

      <AppSidebar />

      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2.5 border-b border-border bg-background/90 px-4 backdrop-blur-sm">
          <SidebarTrigger className="size-7 shrink-0 text-muted-foreground hover:text-foreground" />
          <Separator orientation="vertical" className="h-4 data-vertical:self-center" />
          <div
            ref={setHeaderSlotEl}
            className="flex min-w-0 flex-1 items-center justify-between gap-3"
          />
        </header>

        <WorkspaceHeaderContext.Provider value={headerSlotEl}>
          <div id="main-content" tabIndex={-1} className="flex-1 px-6 py-6 outline-none">
            <div className="mx-auto w-full max-w-6xl">
              <Outlet />
            </div>
          </div>
        </WorkspaceHeaderContext.Provider>
      </SidebarInset>
    </SidebarProvider>
  );
}
