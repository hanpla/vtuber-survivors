import type { CameraState } from "../types";
import { randomSigned } from "./math";

const CAMERA_FOLLOW_SPEED = 10;

export const createCameraState = (
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
): CameraState => ({
  x,
  y,
  viewportWidth,
  viewportHeight,
  shakeTimer: 0,
  shakeDuration: 0,
  shakeIntensity: 0,
  shakeOffsetX: 0,
  shakeOffsetY: 0,
});

export const resizeCamera = (
  camera: CameraState,
  viewportWidth: number,
  viewportHeight: number,
): void => {
  camera.viewportWidth = viewportWidth;
  camera.viewportHeight = viewportHeight;
};

export const clearCameraShake = (camera: CameraState): void => {
  camera.shakeTimer = 0;
  camera.shakeOffsetX = 0;
  camera.shakeOffsetY = 0;
};

export const triggerCameraShake = (
  camera: CameraState,
  intensity: number,
  durationSeconds: number,
  isScreenShakeEnabled: boolean,
): void => {
  if (!isScreenShakeEnabled || intensity <= 0 || durationSeconds <= 0) {
    return;
  }

  if (intensity >= camera.shakeIntensity || camera.shakeTimer <= 0) {
    camera.shakeIntensity = intensity;
    camera.shakeDuration = durationSeconds;
    camera.shakeTimer = durationSeconds;
  }
};

export const updateCamera = (
  camera: CameraState,
  targetX: number,
  targetY: number,
  unscaledDt: number,
  isScreenShakeEnabled: boolean,
): void => {
  const followFactor = 1 - Math.exp(-CAMERA_FOLLOW_SPEED * unscaledDt);
  camera.x += (targetX - camera.x) * followFactor;
  camera.y += (targetY - camera.y) * followFactor;

  if (camera.shakeTimer > 0 && isScreenShakeEnabled) {
    camera.shakeTimer = Math.max(0, camera.shakeTimer - unscaledDt);
    const progress =
      camera.shakeDuration > 0 ? camera.shakeTimer / camera.shakeDuration : 0;
    const currentMagnitude = camera.shakeIntensity * progress;
    camera.shakeOffsetX = Math.round(randomSigned() * currentMagnitude);
    camera.shakeOffsetY = Math.round(randomSigned() * currentMagnitude);
  } else {
    camera.shakeOffsetX = 0;
    camera.shakeOffsetY = 0;
  }
};
