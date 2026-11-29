import type { SkillCategory } from "@/features/skills/types";

export type ResultLoadoutSlot = {
  id: string;
  name: string;
  level: number;
  maxLevel: number;
  category: SkillCategory;
};

export type CompletedRunData = {
  stageId: string;
  characterId: string;
  cleared: boolean;
  survivalSeconds: number;
  kills: number;
  level: number;
  specialUses: number;
  weapons: readonly ResultLoadoutSlot[];
  passives: readonly ResultLoadoutSlot[];
  isNewRecord: boolean;
  previousBestSurvivalSeconds: number;
};
