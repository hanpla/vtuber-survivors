export type AudioVolumeOptions = {
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
};

export type PlayBgmOptions = {
  fadeSeconds?: number;
  restartIfSame?: boolean;
  loop?: boolean;
};

export type PlaySfxOptions = {
  playbackRate?: number;
  volumeScale?: number;
  jitter?: number;
};
