export type SaveOptions = {
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
  showDamageNumbers: boolean;
  screenShake: boolean;
};

export type StageRecord = {
  bestSurvivalSeconds: number;
  bestKills: number;
  cleared: boolean;
  clearCount: number;
};

export type RunRecord = {
  playedAt: string;
  stageId: string;
  characterId: string;
  survivalSeconds: number;
  kills: number;
  level: number;
  cleared: boolean;
};

export type SaveData = {
  schemaVersion: 1;
  selectedCharacterId: string;
  options: SaveOptions;
  stageRecords: Record<string, StageRecord>;
  recentRuns: RunRecord[];
};

export type RunResultInput = {
  stageId: string;
  characterId: string;
  survivalSeconds: number;
  kills: number;
  level: number;
  cleared: boolean;
  playedAt?: string;
};

export type RecordRunOutcome = {
  isNewRecord: boolean;
  previousBestSurvivalSeconds: number;
  stageRecord: StageRecord;
  runRecord: RunRecord;
};

export type SaveParseResult =
  | { ok: true; data: SaveData }
  | { ok: false; error: string };

export type SaveActionResult =
  | { ok: true }
  | { ok: false; error: string };
