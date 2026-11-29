import type { ReactNode } from "react";

import { SaveStoreContext, useSaveStoreState } from "@/features/save/store";

export type AppProvidersProps = {
  children: ReactNode;
};

export function AppProviders({ children }: AppProvidersProps) {
  const saveStore = useSaveStoreState();

  return (
    <SaveStoreContext.Provider value={saveStore}>
      {children}
    </SaveStoreContext.Provider>
  );
}
