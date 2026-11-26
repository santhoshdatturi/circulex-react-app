import { createContext, useContext } from "react";

export const WorkspaceHeaderContext = createContext<HTMLDivElement | null>(null);

export function useWorkspaceHeaderSlot() {
  return useContext(WorkspaceHeaderContext);
}
