import type { CameraState, Vec2 } from "../types";

export type InputManagerCallbacks = {
  onSpecialTrigger?: () => void;
  onPauseToggle?: () => void;
  onFocusLost?: () => void;
};

const MOVEMENT_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

const PREVENT_DEFAULT_CODES = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
]);

export class InputManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: InputManagerCallbacks;
  private readonly pressedKeys = new Set<string>();
  private mouseScreenX: number;
  private mouseScreenY: number;
  private hasMouseMoved = false;
  private isDestroyed = false;

  constructor(canvas: HTMLCanvasElement, callbacks: InputManagerCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    const rect = canvas.getBoundingClientRect();
    this.mouseScreenX = Math.round(rect.width * 0.5 + 80);
    this.mouseScreenY = Math.round(rect.height * 0.5);

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleWindowBlur);
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    window.addEventListener("mousemove", this.handleMouseMove);
    this.canvas.addEventListener("mousedown", this.handleMouseDown);
    this.canvas.addEventListener("contextmenu", this.handleContextMenu);
  }

  public getMovementVector(): Vec2 {
    let x = 0;
    let y = 0;

    if (this.pressedKeys.has("KeyA") || this.pressedKeys.has("ArrowLeft")) {
      x -= 1;
    }
    if (this.pressedKeys.has("KeyD") || this.pressedKeys.has("ArrowRight")) {
      x += 1;
    }
    if (this.pressedKeys.has("KeyW") || this.pressedKeys.has("ArrowUp")) {
      y -= 1;
    }
    if (this.pressedKeys.has("KeyS") || this.pressedKeys.has("ArrowDown")) {
      y += 1;
    }

    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }

    return { x, y };
  }

  public getMouseScreenPosition(): Vec2 {
    return {
      x: this.mouseScreenX,
      y: this.mouseScreenY,
    };
  }

  public getMouseWorldPosition(camera: CameraState): Vec2 {
    if (!this.hasMouseMoved) {
      this.mouseScreenX = Math.round(camera.viewportWidth * 0.5 + 80);
      this.mouseScreenY = Math.round(camera.viewportHeight * 0.5);
    }

    return {
      x: camera.x - camera.viewportWidth * 0.5 + this.mouseScreenX,
      y: camera.y - camera.viewportHeight * 0.5 + this.mouseScreenY,
    };
  }

  public clearKeys(): void {
    this.pressedKeys.clear();
  }

  public destroy(): void {
    if (this.isDestroyed) {
      return;
    }
    this.isDestroyed = true;

    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleWindowBlur);
    document.removeEventListener(
      "visibilitychange",
      this.handleVisibilityChange,
    );
    window.removeEventListener("mousemove", this.handleMouseMove);
    this.canvas.removeEventListener("mousedown", this.handleMouseDown);
    this.canvas.removeEventListener("contextmenu", this.handleContextMenu);
    this.pressedKeys.clear();
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (PREVENT_DEFAULT_CODES.has(event.code)) {
      event.preventDefault();
    }

    if (MOVEMENT_CODES.has(event.code)) {
      this.pressedKeys.add(event.code);
      return;
    }

    if (event.repeat) {
      return;
    }

    if (event.code === "Space") {
      this.callbacks.onSpecialTrigger?.();
      return;
    }

    if (event.code === "Escape") {
      this.callbacks.onPauseToggle?.();
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    if (MOVEMENT_CODES.has(event.code)) {
      this.pressedKeys.delete(event.code);
    }
  };

  private readonly handleWindowBlur = (): void => {
    this.pressedKeys.clear();
    this.callbacks.onFocusLost?.();
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.pressedKeys.clear();
      this.callbacks.onFocusLost?.();
    }
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = event.clientX - rect.left;
    this.mouseScreenY = event.clientY - rect.top;
    this.hasMouseMoved = true;
  };

  private readonly handleMouseDown = (event: MouseEvent): void => {
    if (event.button === 2) {
      event.preventDefault();
      this.callbacks.onSpecialTrigger?.();
    }
  };

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
