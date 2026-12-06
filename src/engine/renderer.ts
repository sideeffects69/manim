/**
 * High-DPI HTML5 Canvas renderer for Manim scenes.
 */

import { hexToRgba, MANIM_COLORS } from './colors';
import {
  FRAME_HEIGHT,
  FRAME_WIDTH,
  manimToCanvas,
  partialPoints,
  PolylineShape,
  TextElement,
  Vec2,
} from './geometry';

export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  scale: number; // pixels per Manim unit
}

export function createRenderContext(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): RenderContext {
  return {
    ctx,
    width,
    height,
    scale: height / FRAME_HEIGHT,
  };
}

export function clearStage(rc: RenderContext, backgroundColor: string): void {
  const { ctx, width, height } = rc;
  ctx.save();
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function drawCoordinateOverlay(rc: RenderContext): void {
  const { ctx, width, height } = rc;
  const maxX = Math.ceil(FRAME_WIDTH / 2);
  const maxY = Math.ceil(FRAME_HEIGHT / 2);

  ctx.save();
  // Minor grid
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(88, 196, 221, 0.12)';
  ctx.beginPath();
  for (let x = -maxX; x <= maxX; x++) {
    const p1 = manimToCanvas({ x, y: -maxY }, width, height);
    const p2 = manimToCanvas({ x, y: maxY }, width, height);
    ctx.moveTo(p1.cx, p1.cy);
    ctx.lineTo(p2.cx, p2.cy);
  }
  for (let y = -maxY; y <= maxY; y++) {
    const p1 = manimToCanvas({ x: -maxX, y }, width, height);
    const p2 = manimToCanvas({ x: maxX, y }, width, height);
    ctx.moveTo(p1.cx, p1.cy);
    ctx.lineTo(p2.cx, p2.cy);
  }
  ctx.stroke();

  // Primary axes
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const xStart = manimToCanvas({ x: -maxX, y: 0 }, width, height);
  const xEnd = manimToCanvas({ x: maxX, y: 0 }, width, height);
  ctx.moveTo(xStart.cx, xStart.cy);
  ctx.lineTo(xEnd.cx, xEnd.cy);

  const yStart = manimToCanvas({ x: 0, y: -maxY }, width, height);
  const yEnd = manimToCanvas({ x: 0, y: maxY }, width, height);
  ctx.moveTo(yStart.cx, yStart.cy);
  ctx.lineTo(yEnd.cx, yEnd.cy);
  ctx.stroke();

  // Integer tick labels
  ctx.font = `500 ${Math.max(10, Math.round(rc.scale * 0.17))}px "IBM Plex Mono", monospace`;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let x = -6; x <= 6; x++) {
    if (x === 0) continue;
    const p = manimToCanvas({ x, y: 0 }, width, height);
    ctx.fillText(String(x), p.cx, p.cy + 6);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let y = -3; y <= 3; y++) {
    if (y === 0) continue;
    const p = manimToCanvas({ x: 0, y }, width, height);
    ctx.fillText(String(y), p.cx - 8, p.cy);
  }
  ctx.restore();
}

export function drawPolyline(
  rc: RenderContext,
  shape: PolylineShape,
  drawProportion = 1
): void {
  const { ctx, width, height, scale } = rc;
  if (shape.points.length < 2 || drawProportion <= 0) return;

  const isPartial = drawProportion < 0.999;
  const pts = isPartial
    ? partialPoints(shape.points, drawProportion, shape.closed)
    : shape.points;
  if (pts.length < 2) return;

  ctx.save();
  ctx.beginPath();
  const first = manimToCanvas(pts[0], width, height);
  ctx.moveTo(first.cx, first.cy);

  for (let i = 1; i < pts.length; i++) {
    const p = manimToCanvas(pts[i], width, height);
    ctx.lineTo(p.cx, p.cy);
  }

  if (shape.closed && !isPartial) {
    ctx.closePath();
  }

  // Fill appears smoothly as drawProportion finishes
  if (shape.style.fillOpacity > 0 && shape.closed) {
    const fillFactor = isPartial ? Math.max(0, (drawProportion - 0.5) * 2) : 1;
    if (fillFactor > 0) {
      ctx.fillStyle = hexToRgba(shape.style.fillColor, shape.style.fillOpacity * fillFactor);
      ctx.fill();
    }
  }

  if (shape.style.strokeWidth > 0 && shape.style.strokeOpacity > 0) {
    ctx.strokeStyle = hexToRgba(shape.style.strokeColor, shape.style.strokeOpacity);
    // Manim default stroke_width = 4 corresponds to ~0.04 Manim units
    ctx.lineWidth = Math.max(0.75, (shape.style.strokeWidth / 100) * scale);
    ctx.lineJoin = shape.style.lineJoin ?? 'round';
    ctx.lineCap = shape.style.lineCap ?? 'round';
    ctx.stroke();
  }

  ctx.restore();
}

export function drawDot(
  rc: RenderContext,
  pos: Vec2,
  radius = 0.08,
  color: string = MANIM_COLORS.WHITE,
  opacity = 1
): void {
  if (opacity <= 0) return;
  const { ctx, width, height, scale } = rc;
  const p = manimToCanvas(pos, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.cx, p.cy, Math.max(2, radius * scale), 0, Math.PI * 2);
  ctx.fillStyle = hexToRgba(color, opacity);
  ctx.fill();
  ctx.restore();
}

export function drawTextElement(rc: RenderContext, el: TextElement): void {
  if (el.opacity <= 0) return;
  const { ctx, width, height, scale } = rc;
  const p = manimToCanvas({ x: el.x, y: el.y }, width, height);
  const pxSize = Math.max(12, (el.fontSize / 48) * scale * 0.48);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity));
  ctx.fillStyle = el.color;
  ctx.textAlign = el.align ?? 'center';
  ctx.textBaseline = 'middle';

  const fontFamily = el.isMath
    ? 'Georgia, "Times New Roman", serif'
    : '"Plus Jakarta Sans", system-ui, sans-serif';
  const fontStyle = el.italic ? 'italic ' : '';
  ctx.font = `${fontStyle}500 ${pxSize}px ${fontFamily}`;

  // Optional left-to-right Write clip reveal
  if (el.revealProgress !== undefined && el.revealProgress < 0.999) {
    const metrics = ctx.measureText(el.text);
    const totalW = metrics.width + pxSize * 0.5;
    let startX = p.cx - totalW / 2;
    if (el.align === 'left') startX = p.cx - 4;
    if (el.align === 'right') startX = p.cx - totalW + 4;
    ctx.beginPath();
    ctx.rect(startX, p.cy - pxSize * 1.2, totalW * Math.max(0, el.revealProgress), pxSize * 2.4);
    ctx.clip();
  }

  ctx.fillText(el.text, p.cx, p.cy);
  ctx.restore();
}

/**
 * Renders the iconic Basel Problem equation cleanly on canvas:
 *   ∞
 *   Σ  1 / n²  =  π² / 6
 *  n=1
 */
export function drawBaselFormula(
  rc: RenderContext,
  center: Vec2,
  opacity: number,
  scaleFactor = 1,
  color: string = MANIM_COLORS.WHITE
): void {
  if (opacity <= 0) return;
  const { ctx, width, height, scale } = rc;
  const p = manimToCanvas(center, width, height);
  const unit = scale * scaleFactor;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textBaseline = 'middle';

  // Summation symbol
  ctx.font = `400 ${unit * 0.72}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = 'center';
  ctx.fillText('∑', p.cx - unit * 1.18, p.cy);

  // Upper bound ∞
  ctx.font = `italic 400 ${unit * 0.25}px Georgia, "Times New Roman", serif`;
  ctx.fillText('∞', p.cx - unit * 1.18, p.cy - unit * 0.48);

  // Lower bound n=1
  ctx.fillText('n = 1', p.cx - unit * 1.18, p.cy + unit * 0.48);

  // Fraction 1 / n^2
  const frac1X = p.cx - unit * 0.45;
  ctx.font = `400 ${unit * 0.36}px Georgia, "Times New Roman", serif`;
  ctx.fillText('1', frac1X, p.cy - unit * 0.24);
  ctx.font = `italic 400 ${unit * 0.36}px Georgia, "Times New Roman", serif`;
  ctx.fillText('n²', frac1X, p.cy + unit * 0.25);

  ctx.lineWidth = Math.max(1.5, unit * 0.025);
  ctx.beginPath();
  ctx.moveTo(frac1X - unit * 0.26, p.cy);
  ctx.lineTo(frac1X + unit * 0.26, p.cy);
  ctx.stroke();

  // Equals sign
  ctx.font = `400 ${unit * 0.42}px Georgia, "Times New Roman", serif`;
  ctx.fillText('=', p.cx + unit * 0.24, p.cy);

  // Fraction π^2 / 6
  const frac2X = p.cx + unit * 0.92;
  ctx.font = `italic 400 ${unit * 0.36}px Georgia, "Times New Roman", serif`;
  ctx.fillText('π²', frac2X, p.cy - unit * 0.24);
  ctx.font = `400 ${unit * 0.36}px Georgia, "Times New Roman", serif`;
  ctx.fillText('6', frac2X, p.cy + unit * 0.25);

  ctx.beginPath();
  ctx.moveTo(frac2X - unit * 0.26, p.cy);
  ctx.lineTo(frac2X + unit * 0.26, p.cy);
  ctx.stroke();

  ctx.restore();
}
