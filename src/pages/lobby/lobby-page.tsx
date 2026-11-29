import { LobbyView } from "@/features/lobby/components/lobby-view";

export type LobbyPageProps = {
  onOpenStageSelect: () => void;
  onOpenCharacterSelect: () => void;
  onOpenOptions: () => void;
};

export function LobbyPage({
  onOpenStageSelect,
  onOpenCharacterSelect,
  onOpenOptions,
}: LobbyPageProps) {
  return (
    <LobbyView
      onOpenStageSelect={onOpenStageSelect}
      onOpenCharacterSelect={onOpenCharacterSelect}
      onOpenOptions={onOpenOptions}
    />
  );
}
