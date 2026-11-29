import type {
  ActiveSpecialWarning,
  ResolvedLineRushDirection,
} from "../../types";
import { PIXEL_OUTLINE_COLOR } from "./canvas-helpers";

const WARNING_COLOR = "#FF595E";
const DEFAULT_LINE_RUSH_ROWS = 5;
const EDGE_BAND_THICKNESS = 36;
const ARROW_SIZE = 12;
const ARROW_EDGE_OFFSET = 20;

const drawWarningArrow = (
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  dirX: number,
  dirY: number,
  size: number,
  pulse: number,
): void => {
  const perpX = -dirY;
  const perpY = dirX;
  const tipX = Math.round(centerX + dirX * size);
  const tipY = Math.round(centerY + dirY * size);
  const backX = centerX - dirX * Math.round(size * 0.65);
  const backY = centerY - dirY * Math.round(size * 0.65);
  const wing = Math.round(size * 0.85);

  ctx.globalAlpha = 0.9 * pulse;
  ctx.fillStyle = WARNING_COLOR;
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(
    Math.round(backX + perpX * wing),
    Math.round(backY + perpY * wing),
  );
  ctx.lineTo(
    Math.round(backX - perpX * wing),
    Math.round(backY - perpY * wing),
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};

const renderLineRushWarning = (
  ctx: CanvasRenderingContext2D,
  direction: ResolvedLineRushDirection,
  rows: number | undefined,
  viewportWidth: number,
  viewportHeight: number,
  pulse: number,
): void => {
  const lineCount = Math.max(1, Math.round(rows ?? DEFAULT_LINE_RUSH_ROWS));
  const isHorizontal =
    direction === "left_to_right" || direction === "right_to_left";
  const isLeft = direction === "left_to_right";
  const spanAxisSize = isHorizontal ? viewportHeight : viewportWidth;
  const bandStart = Math.round(spanAxisSize * 0.1);
  const bandLength = Math.round(spanAxisSize * 0.8);

  ctx.save();

  // Danger edge highlight strip
  ctx.fillStyle = WARNING_COLOR;
  ctx.globalAlpha = 0.22 * pulse;
  if (isHorizontal) {
    const edgeX = isLeft ? 0 : viewportWidth - EDGE_BAND_THICKNESS;
    ctx.fillRect(edgeX, bandStart, EDGE_BAND_THICKNESS, bandLength);
  } else {
    ctx.fillRect(bandStart, 0, bandLength, EDGE_BAND_THICKNESS);
  }

  // Dashed rush guide lines across the screen
  ctx.strokeStyle = WARNING_COLOR;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.42 * pulse;
  ctx.setLineDash([12, 10]);

  for (let i = 0; i < lineCount; i += 1) {
    const linePos = Math.round(bandStart + (bandLength * (i + 0.5)) / lineCount);
    ctx.beginPath();
    if (isHorizontal) {
      ctx.moveTo(0, linePos);
      ctx.lineTo(viewportWidth, linePos);
    } else {
      ctx.moveTo(linePos, 0);
      ctx.lineTo(linePos, viewportHeight);
    }
    ctx.stroke();
  }

  ctx.setLineDash([]);

  // Blinking directional arrows along the entry edge
  const dirX = isHorizontal ? (isLeft ? 1 : -1) : 0;
  const dirY = isHorizontal ? 0 : 1;
  const fixedEdgeCoord = isHorizontal
    ? isLeft
      ? ARROW_EDGE_OFFSET
      : viewportWidth - ARROW_EDGE_OFFSET
    : ARROW_EDGE_OFFSET;

  for (let i = 0; i < lineCount; i += 1) {
    const linePos = Math.round(bandStart + (bandLength * (i + 0.5)) / lineCount);
    const arrowX = isHorizontal ? fixedEdgeCoord : linePos;
    const arrowY = isHorizontal ? linePos : fixedEdgeCoord;
    drawWarningArrow(ctx, arrowX, arrowY, dirX, dirY, ARROW_SIZE, pulse);
  }

  ctx.restore();
};

const renderCircleSiegeWarning = (
  ctx: CanvasRenderingContext2D,
  playerScreenX: number,
  playerScreenY: number,
  radius: number,
  pulse: number,
): void => {
  ctx.save();
  ctx.strokeStyle = WARNING_COLOR;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.55 * pulse;
  ctx.setLineDash([14, 10]);

  ctx.beginPath();
  ctx.arc(playerScreenX, playerScreenY, Math.round(radius), 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
};

export const renderSpecialWarnings = (
  ctx: CanvasRenderingContext2D,
  warnings: readonly ActiveSpecialWarning[],
  viewportWidth: number,
  viewportHeight: number,
  playerScreenX: number,
  playerScreenY: number,
  elapsedSeconds: number,
): void => {
  const pulse = 0.35 + 0.65 * Math.abs(Math.sin(elapsedSeconds * 10));

  for (const warning of warnings) {
    if (warning.pattern === "line_rush") {
      renderLineRushWarning(
        ctx,
        warning.direction ?? "left_to_right",
        warning.rows,
        viewportWidth,
        viewportHeight,
        pulse,
      );
    } else {
      renderCircleSiegeWarning(
        ctx,
        playerScreenX,
        playerScreenY,
        warning.radius ?? 380,
        pulse,
      );
    }
  }
};
