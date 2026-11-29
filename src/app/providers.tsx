import { useEffect } from "react";
import type { ReactNode } from "react";

import { SaveStoreContext, useSaveStoreState } from "@/features/save/store";
import { audioManager } from "@/lib/audio/audio-manager";

export type AppProvidersProps = {
  children: ReactNode;
};

export function AppProviders({ children }: AppProvidersProps) {
  const saveStore = useSaveStoreState();
  const { masterVolume, bgmVolume, sfxVolume } = saveStore.save.options;

  useEffect(() => {
    return audioManager.attachLifecycleListeners();
  }, []);

  useEffect(() => {
    audioManager.applyVolumes({
      masterVolume,
      bgmVolume,
      sfxVolume,
    });
  }, [masterVolume, bgmVolume, sfxVolume]);

  return (
    <SaveStoreContext.Provider value={saveStore}>
      {children}
    </SaveStoreContext.Provider>
  );
}
