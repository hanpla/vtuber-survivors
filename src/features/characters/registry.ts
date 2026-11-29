import { TAMTAMBURIN_CHARACTER } from "./data/tamtamburin";
import type { CharacterConfig, CharacterSlot } from "./types";

export const CHARACTER_ROSTER_SLOT_COUNT = 5;

export const CHARACTER_CATALOG: readonly CharacterConfig[] = [
  TAMTAMBURIN_CHARACTER,
];

const CHARACTER_MAP = new Map<string, CharacterConfig>(
  CHARACTER_CATALOG.map((character) => [character.id, character]),
);

const buildCharacterRosterSlots = (): readonly CharacterSlot[] => {
  const slots: CharacterSlot[] = CHARACTER_CATALOG.map((character, index) =>
    character.unlocked
      ? {
          kind: "unlocked",
          slotIndex: index,
          character,
        }
      : {
          kind: "locked",
          slotIndex: index,
          label: "?",
          hint: "추후 업데이트 예정",
        },
  );

  for (
    let slotIndex = slots.length;
    slotIndex < CHARACTER_ROSTER_SLOT_COUNT;
    slotIndex += 1
  ) {
    slots.push({
      kind: "locked",
      slotIndex,
      label: "?",
      hint: "추후 업데이트 예정",
    });
  }

  return slots;
};

export const CHARACTER_ROSTER_SLOTS: readonly CharacterSlot[] =
  buildCharacterRosterSlots();

export const getCharacterById = (id: string): CharacterConfig | undefined =>
  CHARACTER_MAP.get(id);

export const getDefaultCharacter = (): CharacterConfig =>
  CHARACTER_CATALOG.find((character) => character.unlocked) ??
  TAMTAMBURIN_CHARACTER;

export const resolveCharacterById = (id: string): CharacterConfig => {
  const found = getCharacterById(id);
  return found?.unlocked === true ? found : getDefaultCharacter();
};
