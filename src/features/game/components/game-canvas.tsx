import type { RefObject } from "react";

import styles from "./game-canvas.module.css";

export type GameCanvasProps = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
};

export function GameCanvas({ canvasRef }: GameCanvasProps) {
  return (
    <div className={styles.viewport}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        aria-label="게임 플레이 화면"
      />
    </div>
  );
}
