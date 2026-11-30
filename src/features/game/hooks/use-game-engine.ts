import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import type { CharacterConfig } from "@/features/characters/types";
import type { SaveOptions } from "@/features/save/types";
import type { StageConfig } from "@/features/stages/types";
import { SFX_KEY, type SfxKey } from "@/lib/asset-manifest";
import { audioManager } from "@/lib/audio/audio-manager";

import { GameEngine } from "../lib/game-engine";
import type {
  GameAudioEvent,
  GameEngineCallbacks,
  HudSnapshot,
  LevelUpChoicePayload,
  SpecialCutInPayload,
  SpecialWarningPayload,
} from "../types";

const COMBAT_SFX_KEYS: readonly SfxKey[] = [
  SFX_KEY.THROW,
  SFX_KEY.HIT,
  SFX_KEY.CRIT,
  SFX_KEY.KILL,
  SFX_KEY.XP,
  SFX_KEY.LEVEL_UP,
  SFX_KEY.WARNING,
  SFX_KEY.SPECIAL_CUTIN,
  SFX_KEY.BARRAGE_IMPACT,
  SFX_KEY.PLAYER_HIT,
];

const dispatchGameAudioEvent = (event: GameAudioEvent): void => {
  switch (event) {
    case "xp":
      audioManager.playXpPickupSfx();
      return;
    case "throw":
      audioManager.playSfx(SFX_KEY.THROW, { volumeScale: 0.55, jitter: 0.06 });
      return;
    case "hit":
      audioManager.playSfx(SFX_KEY.HIT, { volumeScale: 0.55, jitter: 0.08 });
      return;
    case "crit":
      audioManager.playSfx(SFX_KEY.CRIT, {
        volumeScale: 0.85,
        playbackRate: 1.08,
        jitter: 0.05,
      });
      return;
    case "kill":
      audioManager.playSfx(SFX_KEY.KILL, { volumeScale: 0.65, jitter: 0.07 });
      return;
    case "player_hit":
      audioManager.playSfx(SFX_KEY.PLAYER_HIT, { volumeScale: 0.9 });
      return;
    case "level_up":
      audioManager.playSfx(SFX_KEY.LEVEL_UP, { volumeScale: 0.95 });
      return;
    case "warning":
      audioManager.playSfx(SFX_KEY.WARNING, { volumeScale: 0.9 });
      return;
    case "special_cutin":
      audioManager.playSfx(SFX_KEY.SPECIAL_CUTIN, { volumeScale: 1.0 });
      return;
    case "barrage_impact":
      audioManager.playSfx(SFX_KEY.BARRAGE_IMPACT, {
        volumeScale: 0.72,
        jitter: 0.09,
      });
      return;
  }
};

export type UseGameEngineParams = {
  character: CharacterConfig;
  stage: StageConfig;
  options: SaveOptions;
  isPauseBlocked?: boolean;
  callbacks?: Omit<GameEngineCallbacks, "onHudUpdate">;
};

export type UseGameEngineResult = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  hudSnapshot: HudSnapshot | null;
  specialWarning: SpecialWarningPayload | null;
  specialCutIn: SpecialCutInPayload | null;
  levelUpPayload: LevelUpChoicePayload | null;
  selectLevelUpChoice: (choiceId: string) => void;
  pause: () => void;
  resume: () => void;
  togglePause: () => void;
};

export const useGameEngine = ({
  character,
  stage,
  options,
  isPauseBlocked = false,
  callbacks,
}: UseGameEngineParams): UseGameEngineResult => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const callbacksRef = useRef(callbacks);
  const optionsRef = useRef(options);
  const isPauseBlockedRef = useRef(isPauseBlocked);

  const [hudSnapshot, setHudSnapshot] = useState<HudSnapshot | null>(null);
  const [specialWarning, setSpecialWarning] =
    useState<SpecialWarningPayload | null>(null);
  const [specialCutIn, setSpecialCutIn] = useState<SpecialCutInPayload | null>(
    null,
  );
  const [levelUpPayload, setLevelUpPayload] =
    useState<LevelUpChoicePayload | null>(null);

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    isPauseBlockedRef.current = isPauseBlocked;
  }, [isPauseBlocked]);

  useEffect(() => {
    optionsRef.current = options;
    engineRef.current?.updateOptions(options);
  }, [options]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) {
      return;
    }

    const engine = new GameEngine({
      canvas,
      character,
      stage,
      options: optionsRef.current,
      callbacks: {
        onHudUpdate: (snapshot) => {
          setHudSnapshot(snapshot);
        },
        onLevelUp: (payload) => {
          setLevelUpPayload(payload);
          callbacksRef.current?.onLevelUp?.(payload);
        },
        onSpecialWarning: (payload) => {
          setSpecialWarning(payload);
          callbacksRef.current?.onSpecialWarning?.(payload);
        },
        onSpecialCutIn: (payload) => {
          setSpecialCutIn(payload);
          callbacksRef.current?.onSpecialCutIn?.(payload);
        },
        onAudioEvent: (event) => {
          dispatchGameAudioEvent(event);
          callbacksRef.current?.onAudioEvent?.(event);
        },
        onGameEnd: (result) => {
          setSpecialWarning(null);
          setSpecialCutIn(null);
          setLevelUpPayload(null);
          callbacksRef.current?.onGameEnd?.(result);
        },
        onPauseToggle: () => {
          if (isPauseBlockedRef.current) {
            return;
          }
          if (callbacksRef.current?.onPauseToggle !== undefined) {
            callbacksRef.current.onPauseToggle();
          } else {
            engine.togglePause();
          }
        },
      },
    });

    engineRef.current = engine;

    const syncCanvasSize = () => {
      const parent = canvas.parentElement;
      const width = parent ? parent.clientWidth : window.innerWidth;
      const height = parent ? parent.clientHeight : window.innerHeight;
      engine.resize(width, height);
    };

    syncCanvasSize();
    void audioManager.preloadSfx(COMBAT_SFX_KEYS);
    engine.start();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement !== null) {
      resizeObserver = new ResizeObserver(() => {
        syncCanvasSize();
      });
      resizeObserver.observe(canvas.parentElement);
    }

    window.addEventListener("resize", syncCanvasSize);

    return () => {
      window.removeEventListener("resize", syncCanvasSize);
      resizeObserver?.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, [character, stage]);

  const selectLevelUpChoice = useCallback((choiceId: string) => {
    setLevelUpPayload(null);
    engineRef.current?.selectLevelUpChoice(choiceId);
  }, []);

  const pause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    engineRef.current?.resume();
  }, []);

  const togglePause = useCallback(() => {
    if (isPauseBlockedRef.current) {
      return;
    }
    engineRef.current?.togglePause();
  }, []);

  return {
    canvasRef,
    hudSnapshot,
    specialWarning,
    specialCutIn,
    levelUpPayload,
    selectLevelUpChoice,
    pause,
    resume,
    togglePause,
  };
};
