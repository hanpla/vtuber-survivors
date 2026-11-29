import type { SkillSlotSnapshot } from "@/features/skills/types";

export type CompletedRunData = {
  stageId: string;
  characterId: string;
  isCleared: boolean;
  survivalSeconds: number;
  kills: number;
  level: number;
  specialUses: number;
  weapons: readonly SkillSlotSnapshot[];
  passives: readonly SkillSlotSnapshot[];
  isNewRecord: boolean;
  previousBestSurvivalSeconds: number;
};
