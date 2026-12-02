import { ASSET_PATHS, ASSET_SPECS, BGM_KEY } from "@/lib/asset-manifest";

import type { StageConfig } from "../types";

export const STAGE_1: StageConfig = {
  id: "stage_1",
  name: "Stage 1",
  subtitle: "햇살 공원 라이브 (빠른 템포)",
  durationSeconds: 180,
  tileColors: ["#7EB86A", "#74AE61"],
  backgroundVisual: {
    tileSize: ASSET_SPECS.STAGE_TILE.width,
    tileUrls: [
      `${ASSET_PATHS.TILES_PARK}/grass-01.png`,
      `${ASSET_PATHS.TILES_PARK}/grass-02.png`,
      `${ASSET_PATHS.TILES_PARK}/grass-03.png`,
      `${ASSET_PATHS.TILES_PARK}/grass-04.png`,
    ],
    propUrls: [
      `${ASSET_PATHS.TILES_PARK}/prop-daisy.png`,
      `${ASSET_PATHS.TILES_PARK}/prop-dandelion.png`,
      `${ASSET_PATHS.TILES_PARK}/prop-clover.png`,
      `${ASSET_PATHS.TILES_PARK}/prop-pebbles.png`,
      `${ASSET_PATHS.TILES_PARK}/prop-paver.png`,
      `${ASSET_PATHS.TILES_PARK}/prop-leaves.png`,
    ],
    thumbnailUrl: `${ASSET_PATHS.TILES_PARK}/stage-1-preview.png`,
  },
  bgmKey: BGM_KEY.STAGE_1,
  normalWaves: [
    {
      startTime: 0,
      endTime: 45,
      spawnInterval: 0.9,
      maxEnemies: 35,
      spawnTable: [{ enemyId: "mob_1", weight: 100 }],
    },
    {
      startTime: 45,
      endTime: 90,
      spawnInterval: 0.65,
      maxEnemies: 60,
      spawnTable: [
        { enemyId: "mob_1", weight: 60 },
        { enemyId: "mob_2", weight: 40 },
      ],
    },
    {
      startTime: 90,
      endTime: 150,
      spawnInterval: 0.45,
      maxEnemies: 95,
      spawnTable: [
        { enemyId: "mob_1", weight: 40 },
        { enemyId: "mob_2", weight: 35 },
        { enemyId: "mob_3", weight: 25 },
      ],
    },
    {
      startTime: 150,
      endTime: 180,
      spawnInterval: 0.3,
      maxEnemies: 130,
      spawnTable: [
        { enemyId: "mob_1", weight: 30 },
        { enemyId: "mob_2", weight: 35 },
        { enemyId: "mob_3", weight: 35 },
      ],
    },
  ],
  specialEvents: [
    {
      triggerTime: 30,
      warningLeadTime: 2.0,
      warningText: "WARNING! 직선 돌진 무리 접근 중!",
      pattern: "line_rush",
      enemyId: "mob_rush",
      count: 18,
      statMultiplier: {
        hp: 0.8,
        speed: 2.2,
      },
      patternParams: {
        direction: "left_to_right",
        rows: 2,
      },
    },
    {
      triggerTime: 65,
      warningLeadTime: 2.0,
      warningText: "WARNING! 원형 포위 무리 출현 임박!",
      pattern: "circle_siege",
      enemyId: "mob_siege",
      count: 24,
      statMultiplier: {
        hp: 3.0,
        speed: 0.55,
      },
      patternParams: {
        radius: 380,
      },
    },
    {
      triggerTime: 105,
      warningLeadTime: 2.0,
      warningText: "WARNING! 강화 직선 돌진 무리 접근 중!",
      pattern: "line_rush",
      enemyId: "mob_rush",
      count: 28,
      statMultiplier: {
        hp: 1.2,
        speed: 2.4,
      },
      patternParams: {
        direction: "right_to_left",
        rows: 3,
      },
    },
    {
      triggerTime: 140,
      warningLeadTime: 2.0,
      warningText: "WARNING! 고체력 원형 포위망 형성!",
      pattern: "circle_siege",
      enemyId: "mob_siege",
      count: 32,
      statMultiplier: {
        hp: 4.0,
        speed: 0.5,
      },
      patternParams: {
        radius: 380,
      },
    },
  ],
};
