import { PixelButton } from "@/components/common/pixel-button";
import { ScreenHeader } from "@/components/layout/screen-header";
import { CharacterDetailPanel } from "@/features/characters/components/character-detail-panel";
import { CharacterRosterGrid } from "@/features/characters/components/character-roster-grid";
import {
  CHARACTER_ROSTER_SLOTS,
  getCharacterById,
  getDefaultCharacter,
} from "@/features/characters/registry";
import { useSaveStore } from "@/features/save/store";

import styles from "./character-select-page.module.css";

export type CharacterSelectPageProps = {
  onBack: () => void;
};

export function CharacterSelectPage({ onBack }: CharacterSelectPageProps) {
  const { save, selectCharacter } = useSaveStore();
  const selectedCharacter =
    getCharacterById(save.selectedCharacterId) ?? getDefaultCharacter();

  return (
    <section className="screen-container">
      <ScreenHeader
        title="캐릭터 선택"
        subtitle="출격할 버튜버를 선택하세요. 변경 사항은 자동으로 저장됩니다."
        action={
          <PixelButton variant="secondary" onClick={onBack}>
            뒤로가기
          </PixelButton>
        }
      />

      <div className={styles.layout}>
        <CharacterDetailPanel character={selectedCharacter} />
        <CharacterRosterGrid
          slots={CHARACTER_ROSTER_SLOTS}
          selectedCharacterId={selectedCharacter.id}
          onSelectCharacter={selectCharacter}
        />
      </div>
    </section>
  );
}
