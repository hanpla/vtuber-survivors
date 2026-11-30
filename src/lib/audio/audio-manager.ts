import {
  getBgmAssetUrl,
  getSfxAssetUrl,
  SFX_KEY,
  type BgmKey,
  type SfxKey,
} from "../asset-manifest";
import { getPreloadedAudioBuffer } from "../asset-preloader";
import type {
  AudioVolumeOptions,
  PlayBgmOptions,
  PlaySfxOptions,
} from "./audio-types";

type AudioBufferCacheEntry =
  | { status: "loaded"; buffer: AudioBuffer }
  | { status: "error" };

type ActiveBgmTrack = {
  key: BgmKey;
  source: AudioBufferSourceNode;
  gain: GainNode;
};

type WebkitAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

const DEFAULT_VOLUMES: AudioVolumeOptions = {
  masterVolume: 0.8,
  bgmVolume: 0.7,
  sfxVolume: 0.85,
};

const GAIN_RAMP_TIME_CONSTANT = 0.015;
const DEFAULT_BGM_FADE_SECONDS = 0.35;
const BGM_DUCK_FACTOR = 0.35;
const MAX_CONCURRENT_SFX_VOICES = 18;

const XP_COMBO_WINDOW_MS = 450;
const XP_PITCH_STEP = 0.045;
const XP_MAX_PITCH = 1.55;

const SFX_MIN_INTERVAL_MS: Record<SfxKey, number> = {
  [SFX_KEY.THROW]: 40,
  [SFX_KEY.HIT]: 45,
  [SFX_KEY.CRIT]: 50,
  [SFX_KEY.KILL]: 50,
  [SFX_KEY.XP]: 35,
  [SFX_KEY.LEVEL_UP]: 120,
  [SFX_KEY.WARNING]: 150,
  [SFX_KEY.SPECIAL_CUTIN]: 150,
  [SFX_KEY.BARRAGE_IMPACT]: 55,
  [SFX_KEY.PLAYER_HIT]: 80,
  [SFX_KEY.UI_CLICK]: 25,
  [SFX_KEY.UI_CONFIRM]: 25,
};

const clamp01 = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
};

const toPerceptualGain = (normalizedVolume: number): number => {
  const clamped = clamp01(normalizedVolume);
  if (clamped <= 0) {
    return 0;
  }
  return Math.pow(clamped, 1.5);
};

const resolveAudioContextConstructor = (): typeof AudioContext | null => {
  if (typeof window === "undefined") {
    return null;
  }
  if (typeof window.AudioContext === "function") {
    return window.AudioContext;
  }
  const webkitCtor = (window as WebkitAudioWindow).webkitAudioContext;
  return typeof webkitCtor === "function" ? webkitCtor : null;
};

const getNowMs = (): number =>
  typeof performance !== "undefined" ? performance.now() : Date.now();

export class AudioManager {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private volumes: AudioVolumeOptions = { ...DEFAULT_VOLUMES };
  private isBgmDucked = false;
  private isUnlocked = false;
  private wasSuspendedByVisibility = false;

  private readonly bufferCache = new Map<string, AudioBufferCacheEntry>();
  private readonly inFlightLoads = new Map<string, Promise<AudioBuffer | null>>();

  private activeBgm: ActiveBgmTrack | null = null;
  private currentBgmKey: BgmKey | null = null;
  private pendingBgm: { key: BgmKey; options?: PlayBgmOptions } | null = null;
  private bgmRequestSeq = 0;

  private readonly lastSfxPlayedAt = new Map<SfxKey, number>();
  private readonly activeSfxSources = new Set<AudioBufferSourceNode>();
  private xpComboCount = 0;
  private lastXpPickupAt = 0;

  public applyVolumes(nextVolumes: AudioVolumeOptions): void {
    this.volumes = {
      masterVolume: clamp01(nextVolumes.masterVolume),
      bgmVolume: clamp01(nextVolumes.bgmVolume),
      sfxVolume: clamp01(nextVolumes.sfxVolume),
    };
    this.syncGainNodes();
  }

  public setBgmDucked(isDucked: boolean): void {
    if (this.isBgmDucked === isDucked) {
      return;
    }
    this.isBgmDucked = isDucked;
    this.syncGainNodes();
  }

  public attachLifecycleListeners(): () => void {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return () => {};
    }

    const handleFirstGesture = () => {
      void this.unlock().then((unlocked) => {
        if (unlocked) {
          window.removeEventListener("pointerdown", handleFirstGesture, true);
          window.removeEventListener("keydown", handleFirstGesture, true);
        }
      });
    };

    const handleVisibilityChange = () => {
      const ctx = this.context;
      if (ctx === null || ctx.state === "closed") {
        return;
      }

      if (document.hidden) {
        if (ctx.state === "running") {
          this.wasSuspendedByVisibility = true;
          void ctx.suspend().catch(() => {});
        }
      } else if (this.wasSuspendedByVisibility) {
        this.wasSuspendedByVisibility = false;
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
      }
    };

    window.addEventListener("pointerdown", handleFirstGesture, true);
    window.addEventListener("keydown", handleFirstGesture, true);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pointerdown", handleFirstGesture, true);
      window.removeEventListener("keydown", handleFirstGesture, true);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }

  public async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (ctx === null) {
      return false;
    }

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }

    if (ctx.state === "running") {
      this.isUnlocked = true;
      this.syncGainNodes();

      if (this.pendingBgm !== null) {
        const queued = this.pendingBgm;
        this.pendingBgm = null;
        void this.playBgm(queued.key, queued.options);
      }

      return true;
    }

    return false;
  }

  public async preloadBgm(key: BgmKey): Promise<boolean> {
    const buffer = await this.loadAudioBuffer(getBgmAssetUrl(key));
    return buffer !== null;
  }

  public async preloadSfx(keys: readonly SfxKey[]): Promise<void> {
    const uniqueKeys = Array.from(new Set(keys));
    await Promise.all(
      uniqueKeys.map((key) => this.loadAudioBuffer(getSfxAssetUrl(key))),
    );
  }

  public async playBgm(
    key: BgmKey,
    options?: PlayBgmOptions,
  ): Promise<void> {
    const restartIfSame = options?.restartIfSame ?? false;
    if (
      !restartIfSame &&
      this.currentBgmKey === key &&
      this.activeBgm !== null
    ) {
      return;
    }

    const ctx = this.context;
    if (ctx === null || ctx.state !== "running" || !this.isUnlocked) {
      this.pendingBgm = { key, options };
      return;
    }

    this.pendingBgm = null;
    const requestSeq = ++this.bgmRequestSeq;
    const url = getBgmAssetUrl(key);
    const buffer = await this.loadAudioBuffer(url);

    if (buffer === null || requestSeq !== this.bgmRequestSeq) {
      return;
    }

    if (this.context === null || this.bgmGain === null) {
      return;
    }

    const fadeSeconds = Math.max(
      0,
      options?.fadeSeconds ?? DEFAULT_BGM_FADE_SECONDS,
    );
    const now = this.context.currentTime;

    if (this.activeBgm !== null) {
      this.fadeOutAndStopTrack(this.activeBgm, fadeSeconds, now);
      this.activeBgm = null;
    }

    const shouldLoop = options?.loop ?? true;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = shouldLoop;

    const trackGain = this.context.createGain();
    if (fadeSeconds > 0) {
      trackGain.gain.setValueAtTime(0, now);
      trackGain.gain.linearRampToValueAtTime(1, now + fadeSeconds);
    } else {
      trackGain.gain.setValueAtTime(1, now);
    }

    source.connect(trackGain);
    trackGain.connect(this.bgmGain);
    source.start(now);

    const nextTrack: ActiveBgmTrack = {
      key,
      source,
      gain: trackGain,
    };

    if (!shouldLoop) {
      source.onended = () => {
        if (this.activeBgm === nextTrack) {
          this.activeBgm = null;
          this.currentBgmKey = null;
        }
        source.disconnect();
        trackGain.disconnect();
      };
    }

    this.activeBgm = nextTrack;
    this.currentBgmKey = key;
  }

  public stopBgm(fadeSeconds = DEFAULT_BGM_FADE_SECONDS): void {
    this.pendingBgm = null;
    this.currentBgmKey = null;
    this.bgmRequestSeq += 1;

    if (this.activeBgm === null || this.context === null) {
      return;
    }

    this.fadeOutAndStopTrack(
      this.activeBgm,
      Math.max(0, fadeSeconds),
      this.context.currentTime,
    );
    this.activeBgm = null;
  }

  public playSfx(key: SfxKey, options?: PlaySfxOptions): void {
    if (this.volumes.masterVolume <= 0 || this.volumes.sfxVolume <= 0) {
      return;
    }

    const ctx = this.context;
    if (ctx === null || this.sfxGain === null || ctx.state !== "running") {
      return;
    }

    const nowMs = getNowMs();
    const minInterval = SFX_MIN_INTERVAL_MS[key];
    const lastPlayed = this.lastSfxPlayedAt.get(key) ?? -Infinity;
    if (nowMs - lastPlayed < minInterval) {
      return;
    }

    if (this.activeSfxSources.size >= MAX_CONCURRENT_SFX_VOICES) {
      return;
    }

    const url = getSfxAssetUrl(key);
    const cached = this.bufferCache.get(url);
    if (cached === undefined) {
      void this.loadAudioBuffer(url);
      return;
    }
    if (cached.status === "error") {
      return;
    }

    this.lastSfxPlayedAt.set(key, nowMs);

    const source = ctx.createBufferSource();
    source.buffer = cached.buffer;

    const baseRate = options?.playbackRate ?? 1;
    const jitter = options?.jitter ?? 0;
    const jitterFactor =
      jitter > 0 ? 1 + (Math.random() * 2 - 1) * jitter : 1;
    const resolvedRate = Math.min(2.5, Math.max(0.5, baseRate * jitterFactor));
    source.playbackRate.setValueAtTime(resolvedRate, ctx.currentTime);

    const voiceGain = ctx.createGain();
    const volumeScale = Math.min(1.5, Math.max(0, options?.volumeScale ?? 1));
    voiceGain.gain.setValueAtTime(volumeScale, ctx.currentTime);

    source.connect(voiceGain);
    voiceGain.connect(this.sfxGain);

    this.activeSfxSources.add(source);
    source.onended = () => {
      this.activeSfxSources.delete(source);
      source.disconnect();
      voiceGain.disconnect();
    };

    source.start(ctx.currentTime);
  }

  public playXpPickupSfx(): void {
    const nowMs = getNowMs();
    if (nowMs - this.lastXpPickupAt <= XP_COMBO_WINDOW_MS) {
      this.xpComboCount += 1;
    } else {
      this.xpComboCount = 0;
    }
    this.lastXpPickupAt = nowMs;

    const playbackRate = Math.min(
      XP_MAX_PITCH,
      1 + this.xpComboCount * XP_PITCH_STEP,
    );

    this.playSfx(SFX_KEY.XP, {
      playbackRate,
      jitter: 0.015,
    });
  }

  public dispose(): void {
    this.stopBgm(0);

    for (const source of this.activeSfxSources) {
      try {
        source.stop();
      } catch {
        // Already stopped
      }
      source.disconnect();
    }
    this.activeSfxSources.clear();

    if (this.context !== null && this.context.state !== "closed") {
      void this.context.close().catch(() => {});
    }

    this.context = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.isUnlocked = false;
    this.wasSuspendedByVisibility = false;
    this.bufferCache.clear();
    this.inFlightLoads.clear();
  }

  private ensureContext(): AudioContext | null {
    if (this.context !== null && this.context.state !== "closed") {
      return this.context;
    }

    const AudioContextCtor = resolveAudioContextConstructor();
    if (AudioContextCtor === null) {
      return null;
    }

    const ctx = new AudioContextCtor();
    const masterGain = ctx.createGain();
    const bgmGain = ctx.createGain();
    const sfxGain = ctx.createGain();

    bgmGain.connect(masterGain);
    sfxGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.context = ctx;
    this.masterGain = masterGain;
    this.bgmGain = bgmGain;
    this.sfxGain = sfxGain;

    this.syncGainNodes(true);
    return ctx;
  }

  private syncGainNodes(isImmediate = false): void {
    const ctx = this.context;
    if (
      ctx === null ||
      this.masterGain === null ||
      this.bgmGain === null ||
      this.sfxGain === null
    ) {
      return;
    }

    const now = ctx.currentTime;
    const masterTarget = toPerceptualGain(this.volumes.masterVolume);
    const duckFactor = this.isBgmDucked ? BGM_DUCK_FACTOR : 1;
    const bgmTarget = toPerceptualGain(this.volumes.bgmVolume) * duckFactor;
    const sfxTarget = toPerceptualGain(this.volumes.sfxVolume);

    if (isImmediate) {
      this.masterGain.gain.setValueAtTime(masterTarget, now);
      this.bgmGain.gain.setValueAtTime(bgmTarget, now);
      this.sfxGain.gain.setValueAtTime(sfxTarget, now);
      return;
    }

    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(
      masterTarget,
      now,
      GAIN_RAMP_TIME_CONSTANT,
    );

    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(
      bgmTarget,
      now,
      GAIN_RAMP_TIME_CONSTANT,
    );

    this.sfxGain.gain.cancelScheduledValues(now);
    this.sfxGain.gain.setTargetAtTime(
      sfxTarget,
      now,
      GAIN_RAMP_TIME_CONSTANT,
    );
  }

  private fadeOutAndStopTrack(
    track: ActiveBgmTrack,
    fadeSeconds: number,
    now: number,
  ): void {
    track.gain.gain.cancelScheduledValues(now);
    track.gain.gain.setValueAtTime(track.gain.gain.value, now);

    track.source.onended = () => {
      track.source.disconnect();
      track.gain.disconnect();
    };

    if (fadeSeconds > 0) {
      track.gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
      try {
        track.source.stop(now + fadeSeconds + 0.02);
      } catch {
        track.source.disconnect();
        track.gain.disconnect();
      }
    } else {
      track.gain.gain.setValueAtTime(0, now);
      try {
        track.source.stop(now);
      } catch {
        track.source.disconnect();
        track.gain.disconnect();
      }
    }
  }

  private async loadAudioBuffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(url);
    if (cached !== undefined) {
      return cached.status === "loaded" ? cached.buffer : null;
    }

    const existingPromise = this.inFlightLoads.get(url);
    if (existingPromise !== undefined) {
      return existingPromise;
    }

    const ctx = this.ensureContext();
    if (ctx === null || typeof fetch !== "function") {
      return null;
    }

    const loadPromise = (async (): Promise<AudioBuffer | null> => {
      try {
        let arrayBuffer: ArrayBuffer;
        const preloaded = getPreloadedAudioBuffer(url);
        if (preloaded !== null) {
          arrayBuffer = preloaded.slice(0);
        } else {
          const response = await fetch(url);
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          arrayBuffer = await response.arrayBuffer();
        }

        if (arrayBuffer.byteLength === 0) {
          throw new Error("Empty audio payload");
        }

        const decoded = await ctx.decodeAudioData(arrayBuffer);
        this.bufferCache.set(url, { status: "loaded", buffer: decoded });
        return decoded;
      } catch (error) {
        this.bufferCache.set(url, { status: "error" });
        const reason =
          error instanceof Error ? error.message : "Unknown decode error";
        console.warn(`[AudioManager] Failed to load audio "${url}": ${reason}`);
        return null;
      } finally {
        this.inFlightLoads.delete(url);
      }
    })();

    this.inFlightLoads.set(url, loadPromise);
    return loadPromise;
  }
}

export const audioManager = new AudioManager();
