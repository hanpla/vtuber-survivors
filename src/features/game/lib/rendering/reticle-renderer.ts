import { PIXEL_OUTLINE_COLOR } from "./canvas-helpers";

const AIM_INDICATOR_OFFSET = 32;
const CROSSHAIR_GAP = 5;
const CROSSHAIR_ARM = 7;

export const renderAimIndicator = (
  ctx: CanvasRenderingContext2D,
  playerScreenX: number,
  playerScreenY: number,
  playerRadius: number,
  aimAngle: number,
  accentColor: string,
): void => {
  const distance = playerRadius + AIM_INDICATOR_OFFSET * 0.55;
  const tipX = Math.round(playerScreenX + Math.cos(aimAngle) * (distance + 8));
  const tipY = Math.round(playerScreenY + Math.sin(aimAngle) * (distance + 8));
  const leftAngle = aimAngle + 2.45;
  const rightAngle = aimAngle - 2.45;
  const baseRadius = 7;

  const leftX = Math.round(
    playerScreenX +
      Math.cos(aimAngle) * distance +
      Math.cos(leftAngle) * baseRadius,
  );
  const leftY = Math.round(
    playerScreenY +
      Math.sin(aimAngle) * distance +
      Math.sin(leftAngle) * baseRadius,
  );
  const rightX = Math.round(
    playerScreenX +
      Math.cos(aimAngle) * distance +
      Math.cos(rightAngle) * baseRadius,
  );
  const rightY = Math.round(
    playerScreenY +
      Math.sin(aimAngle) * distance +
      Math.sin(rightAngle) * baseRadius,
  );

  ctx.save();
  ctx.fillStyle = accentColor;
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(leftX, leftY);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
};

export const renderCrosshair = (
  ctx: CanvasRenderingContext2D,
  mouseScreenX: number,
  mouseScreenY: number,
): void => {
  const x = Math.round(mouseScreenX);
  const y = Math.round(mouseScreenY);

  ctx.save();

  // Dark pixel outline for readability over any tile color
  ctx.fillStyle = PIXEL_OUTLINE_COLOR;
  ctx.fillRect(
    x - CROSSHAIR_GAP - CROSSHAIR_ARM - 1,
    y - 2,
    CROSSHAIR_ARM + 2,
    4,
  );
  ctx.fillRect(x + CROSSHAIR_GAP - 1, y - 2, CROSSHAIR_ARM + 2, 4);
  ctx.fillRect(
    x - 2,
    y - CROSSHAIR_GAP - CROSSHAIR_ARM - 1,
    4,
    CROSSHAIR_ARM + 2,
  );
  ctx.fillRect(x - 2, y + CROSSHAIR_GAP - 1, 4, CROSSHAIR_ARM + 2);
  ctx.fillRect(x - 2, y - 2, 4, 4);

  // Bright pixel crosshair fill
  ctx.fillStyle = "#F2B632";
  ctx.fillRect(x - CROSSHAIR_GAP - CROSSHAIR_ARM, y - 1, CROSSHAIR_ARM, 2);
  ctx.fillRect(x + CROSSHAIR_GAP, y - 1, CROSSHAIR_ARM, 2);
  ctx.fillRect(x - 1, y - CROSSHAIR_GAP - CROSSHAIR_ARM, 2, CROSSHAIR_ARM);
  ctx.fillRect(x - 1, y + CROSSHAIR_GAP, 2, CROSSHAIR_ARM);

  ctx.fillStyle = "#F3F1EA";
  ctx.fillRect(x - 1, y - 1, 2, 2);

  ctx.restore();
};
