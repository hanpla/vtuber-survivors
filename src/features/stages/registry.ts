import { ALL_ENEMIES } from "./data/enemies";
import { STAGE_1 } from "./data/stage-1";
import type { EnemyConfig, StageConfig } from "./types";

export const ENEMY_CATALOG: readonly EnemyConfig[] = ALL_ENEMIES;

const ENEMY_MAP = new Map<string, EnemyConfig>(
  ENEMY_CATALOG.map((enemy) => [enemy.id, enemy]),
);

export const STAGE_CATALOG: readonly StageConfig[] = [STAGE_1];

const STAGE_MAP = new Map<string, StageConfig>(
  STAGE_CATALOG.map((stage) => [stage.id, stage]),
);

export const getEnemyById = (id: string): EnemyConfig | undefined =>
  ENEMY_MAP.get(id);

export const getStageById = (id: string): StageConfig | undefined =>
  STAGE_MAP.get(id);

export const getDefaultStage = (): StageConfig => STAGE_1;

export const resolveStageById = (id: string): StageConfig =>
  getStageById(id) ?? getDefaultStage();
