import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import type { CharacterConfig } from "@/features/characters/types";
import type { SaveOptions } from "@/features/save/types";
import type { StageConfig } from "@/features/stages/types";

import { GameEngine } from "../lib/game-engine";
import type {
  GameEngineCallbacks,
  HudSnapshot,
  LevelUpChoicePayload,
  SpecialCutInPayload,
  SpecialWarningPayload,
} from "../types";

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
