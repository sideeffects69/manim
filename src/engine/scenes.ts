/**
 * Authentic Manim Community example scenes ported from:
 * - example_scenes/basic.py
 * - benchmarks/bench_lissajous.py
 * - manim/utils/rate_functions.py
 */

import { colorMap, interpolateColor, MANIM_COLORS } from './colors';
import {
  applyPointwiseFunction,
  createCirclePoints,
  createLinePoints,
  createPolygonPoints,
  createRegularPolygonPoints,
  createSquarePoints,
  flipPoints,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  interpolatePoints,
  PI,
  rotatePoints,
  scalePoints,
  TAU,
  translatePoints,
  Vec2,
} from './geometry';
import {
  ease_in_out_sine,
  ease_in_sine,
  ease_out_sine,
  getRateFunction,
  RateFunctionName,
  smooth,
  there_and_back,
} from './rateFunctions';
import {
  clearStage,
  drawBaselFormula,
  drawDot,
  drawPolyline,
  drawTextElement,
  RenderContext,
} from './renderer';

export interface SceneSegment {
  label: string;
  start: number;
  end: number;
  kind: 'play' | 'wait';
}

export interface SceneParams {
  rateFunc: RateFunctionName;
  strokeWidth: number;
  primaryColor: string;
  secondaryColor: string;
  amplitude: number; // scene-specific tuning parameter (warp strength, grid count, etc.)
}

export interface ManimSceneDefinition {
  id: string;
  name: string;
  sourceFile: string;
  summary: string;
  duration: number;
  defaultBackground: string;
  defaultParams: SceneParams;
  amplitudeLabel?: string;
  amplitudeMin?: number;
  amplitudeMax?: number;
  amplitudeStep?: number;
  amplitudeUnit?: string;
  segments: SceneSegment[];
  pythonCode: string;
  render: (rc: RenderContext, time: number, params: SceneParams, bgOverride?: string) => void;
}

function segmentAlpha(t: number, start: number, end: number): number {
  if (t <= start) return 0;
  if (t >= end) return 1;
  return (t - start) / (end - start);
}

// ---------------------------------------------------------------------------
// 1. SquareToCircle (README.md & example_scenes/basic.py)
// ---------------------------------------------------------------------------
const squareToCircleScene: ManimSceneDefinition = {
  id: 'square-to-circle',
  name: 'SquareToCircle',
  sourceFile: 'example_scenes/basic.py',
  summary: 'Creates a rotated square, morphs its perimeter into a pink-filled circle via Transform, then fades out.',
  duration: 4.0,
  defaultBackground: '#000000',
  defaultParams: {
    rateFunc: 'smooth',
    strokeWidth: 4.5,
    primaryColor: MANIM_COLORS.WHITE,
    secondaryColor: MANIM_COLORS.PINK,
    amplitude: 1.5,
  },
  amplitudeLabel: 'Geometry Scale',
  amplitudeMin: 0.7,
  amplitudeMax: 2.6,
  amplitudeStep: 0.1,
  amplitudeUnit: 'u',
  segments: [
    { label: 'Create(square)', start: 0.0, end: 1.2, kind: 'play' },
    { label: 'Transform(square, circle)', start: 1.2, end: 2.6, kind: 'play' },
    { label: 'wait(0.4)', start: 2.6, end: 3.0, kind: 'wait' },
    { label: 'FadeOut(square)', start: 3.0, end: 4.0, kind: 'play' },
  ],
  pythonCode: `from manim import *

class SquareToCircle(Scene):
    def construct(self):
        circle = Circle()
        square = Square()
        square.flip(RIGHT)
        square.rotate(-3 * TAU / 8)
        circle.set_fill(PINK, opacity=0.5)

        self.play(Create(square))
        self.play(Transform(square, circle))
        self.play(FadeOut(square))`,
  render: (rc, t, params, bgOverride) => {
    clearStage(rc, bgOverride ?? '#000000');
    const rf = getRateFunction(params.rateFunc);
    const scale = params.amplitude;

    const baseSquare = rotatePoints(
      flipPoints(createSquarePoints(2.0 * scale, 128), { x: 1, y: 0 }),
      (-3 * TAU) / 8
    );
    const baseCircle = createCirclePoints(1.0 * scale, 128);

    if (t < 1.2) {
      const a = rf(segmentAlpha(t, 0, 1.2));
      drawPolyline(
        rc,
        {
          id: 'sq',
          points: baseSquare,
          closed: true,
          style: {
            strokeColor: params.primaryColor,
            strokeWidth: params.strokeWidth,
            strokeOpacity: 1,
            fillColor: params.primaryColor,
            fillOpacity: 0,
          },
        },
        a
      );
    } else if (t < 2.6) {
      const a = rf(segmentAlpha(t, 1.2, 2.6));
      const morphed = interpolatePoints(baseSquare, baseCircle, a, true);
      const strokeColor = interpolateColor(params.primaryColor, params.secondaryColor, a);
      drawPolyline(rc, {
        id: 'morph',
        points: morphed,
        closed: true,
        style: {
          strokeColor,
          strokeWidth: params.strokeWidth,
          strokeOpacity: 1,
          fillColor: params.secondaryColor,
          fillOpacity: 0.5 * a,
        },
      });
    } else if (t < 3.0) {
      drawPolyline(rc, {
        id: 'circle',
        points: baseCircle,
        closed: true,
        style: {
          strokeColor: params.secondaryColor,
          strokeWidth: params.strokeWidth,
          strokeOpacity: 1,
          fillColor: params.secondaryColor,
          fillOpacity: 0.5,
        },
      });
    } else {
      const a = rf(segmentAlpha(t, 3.0, 4.0));
      const opacity = 1 - a;
      drawPolyline(rc, {
        id: 'circle-out',
        points: baseCircle,
        closed: true,
        style: {
          strokeColor: params.secondaryColor,
          strokeWidth: params.strokeWidth,
          strokeOpacity: opacity,
          fillColor: params.secondaryColor,
          fillOpacity: 0.5 * opacity,
        },
      });
    }
  },
};

// ---------------------------------------------------------------------------
// 2. OpeningManim (example_scenes/basic.py)
// ---------------------------------------------------------------------------
const openingManimScene: ManimSceneDefinition = {
  id: 'opening-manim',
  name: 'OpeningManim',
  sourceFile: 'example_scenes/basic.py',
  summary: 'Introduces the Basel problem formula, constructs a NumberPlane, and applies a non-linear sinusoidal grid warp.',
  duration: 10.5,
  defaultBackground: '#000000',
  defaultParams: {
    rateFunc: 'smooth',
    strokeWidth: 3.0,
    primaryColor: MANIM_COLORS.BLUE_D,
    secondaryColor: MANIM_COLORS.YELLOW,
    amplitude: 1.0,
  },
  amplitudeLabel: 'Warp Amplitude',
  amplitudeMin: 0.2,
  amplitudeMax: 2.0,
  amplitudeStep: 0.1,
  amplitudeUnit: 'x',
  segments: [
    { label: 'Write(title) + FadeIn(basel)', start: 0.0, end: 2.0, kind: 'play' },
    { label: 'wait(0.8)', start: 2.0, end: 2.8, kind: 'wait' },
    { label: 'Transform title & FadeOut(basel)', start: 2.8, end: 4.2, kind: 'play' },
    { label: 'Create(NumberPlane)', start: 4.2, end: 6.4, kind: 'play' },
    { label: 'grid.apply_function(sin warp)', start: 6.4, end: 9.4, kind: 'play' },
    { label: 'wait(1.1)', start: 9.4, end: 10.5, kind: 'wait' },
  ],
  pythonCode: `class OpeningManim(Scene):
    def construct(self):
        title = Tex(r"This is some \\LaTeX")
        basel = MathTex(r"\\sum_{n=1}^\\infty \\frac{1}{n^2} = \\frac{\\pi^2}{6}")
        VGroup(title, basel).arrange(DOWN)
        self.play(Write(title), FadeIn(basel, shift=DOWN))
        self.wait()

        grid = NumberPlane()
        grid.prepare_for_nonlinear_transform()
        self.play(Create(grid, run_time=3, lag_ratio=0.1))
        self.play(
            grid.animate.apply_function(
                lambda p: p + np.array([np.sin(p[1]), np.sin(p[0]), 0])
            ),
            run_time=3,
        )
        self.wait()`,
  render: (rc, t, params, bgOverride) => {
    clearStage(rc, bgOverride ?? '#000000');
    const rf = getRateFunction(params.rateFunc);

    // Phase 1 & 2: Title + Basel formula
    if (t < 4.2) {
      const writeA = rf(segmentAlpha(t, 0, 1.5));
      const baselInA = rf(segmentAlpha(t, 0.4, 2.0));
      const exitA = rf(segmentAlpha(t, 2.8, 4.2));

      const titleX = 0 + (-4.3 - 0) * exitA;
      const titleY = 1.05 + (3.25 - 1.05) * exitA;
      const titleText = exitA < 0.5 ? 'This is some LaTeX' : 'That was a transform';

      drawTextElement(rc, {
        id: 'opening-title',
        text: titleText,
        x: titleX,
        y: titleY,
        fontSize: 52 - 8 * exitA,
        color: MANIM_COLORS.WHITE,
        opacity: 1,
        revealProgress: writeA,
      });

      const baselOpacity = baselInA * (1 - exitA);
      const baselY = -0.75 + (1 - baselInA) * 0.45 - exitA * 0.6;
      drawBaselFormula(rc, { x: 0, y: baselY }, baselOpacity, 1.05, params.secondaryColor);
      return;
    }

    // Phase 3+: NumberPlane creation + Non-linear warp
    const createA = rf(segmentAlpha(t, 4.2, 6.4));
    const warpA = rf(segmentAlpha(t, 6.4, 9.4));
    const amp = params.amplitude;
    const warpFn = (p: Vec2): Vec2 => ({
      x: p.x + Math.sin(p.y) * amp,
      y: p.y + Math.sin(p.x) * amp,
    });

    const halfW = 8;
    const halfH = 5;
    let lineIndex = 0;
    const totalLines = (halfW * 2 + 1) + (halfH * 2 + 1);

    // Vertical grid lines
    for (let x = -halfW; x <= halfW; x++) {
      const lagStart = (lineIndex / totalLines) * 0.45;
      const localCreate = Math.max(0, Math.min(1, (createA - lagStart) / (1 - 0.45)));
      const rawPts = createLinePoints({ x, y: -halfH }, { x, y: halfH }, 64);
      const pts = warpA > 0 ? applyPointwiseFunction(rawPts, warpFn, warpA) : rawPts;
      const isAxis = x === 0;
      drawPolyline(
        rc,
        {
          id: `v-${x}`,
          points: pts,
          closed: false,
          style: {
            strokeColor: isAxis ? MANIM_COLORS.WHITE : params.primaryColor,
            strokeWidth: isAxis ? params.strokeWidth * 1.15 : params.strokeWidth * 0.72,
            strokeOpacity: isAxis ? 0.92 : 0.65,
            fillColor: 'transparent',
            fillOpacity: 0,
          },
        },
        localCreate
      );
      lineIndex++;
    }

    // Horizontal grid lines
    for (let y = -halfH; y <= halfH; y++) {
      const lagStart = (lineIndex / totalLines) * 0.45;
      const localCreate = Math.max(0, Math.min(1, (createA - lagStart) / (1 - 0.45)));
      const rawPts = createLinePoints({ x: -halfW, y }, { x: halfW, y }, 80);
      const pts = warpA > 0 ? applyPointwiseFunction(rawPts, warpFn, warpA) : rawPts;
      const isAxis = y === 0;
      drawPolyline(
        rc,
        {
          id: `h-${y}`,
          points: pts,
          closed: false,
          style: {
            strokeColor: isAxis ? MANIM_COLORS.WHITE : params.primaryColor,
            strokeWidth: isAxis ? params.strokeWidth * 1.15 : params.strokeWidth * 0.72,
            strokeOpacity: isAxis ? 0.92 : 0.65,
            fillColor: 'transparent',
            fillOpacity: 0,
          },
        },
        localCreate
      );
      lineIndex++;
    }

    // Caption box top-left
    const caption =
      t < 9.0
        ? 'This is a NumberPlane grid'
        : 'Non-linear function applied: (x + sin y, y + sin x)';
    drawTextElement(rc, {
      id: 'grid-title',
      text: caption,
      x: -6.4,
      y: 3.3,
      fontSize: 36,
      color: MANIM_COLORS.WHITE,
      opacity: 0.95,
      align: 'left',
    });
  },
};

// ---------------------------------------------------------------------------
// 3. LissajousTable (benchmarks/bench_lissajous.py)
// ---------------------------------------------------------------------------
const LISSAJOUS_PALETTE = [
  MANIM_COLORS.GOLD,
  MANIM_COLORS.MAROON,
  MANIM_COLORS.PURPLE,
  MANIM_COLORS.GREEN,
];

const lissajousTableScene: ManimSceneDefinition = {
  id: 'lissajous-table',
  name: 'LissajousTable',
  sourceFile: 'benchmarks/bench_lissajous.py',
  summary: 'Real-time Lissajous curve matrix ported from the Manim rendering benchmark with speed-mapped Bezier colors.',
  duration: 10.0,
  defaultBackground: '#0C2D48',
  defaultParams: {
    rateFunc: 'smooth',
    strokeWidth: 2.6,
    primaryColor: MANIM_COLORS.GOLD,
    secondaryColor: MANIM_COLORS.GREEN,
    amplitude: 5, // number of columns
  },
  amplitudeLabel: 'Matrix Columns',
  amplitudeMin: 3,
  amplitudeMax: 7,
  amplitudeStep: 1,
  amplitudeUnit: ' cols',
  segments: [
    { label: 'FadeIn(row & col circles)', start: 0.0, end: 1.6, kind: 'play' },
    { label: 'Create(projection lines)', start: 1.6, end: 2.6, kind: 'play' },
    { label: 'Trace Lissajous curves', start: 2.6, end: 9.2, kind: 'play' },
    { label: 'wait(0.8)', start: 9.2, end: 10.0, kind: 'wait' },
  ],
  pythonCode: `class DrawLissajousFigures(LissajousTableScene):
    def construct(self):
        self.camera.background_color = "#0C2D48"
        self.set_circle_colors_by_speed()
        self.initiate_paths(stroke_width=2)

        self.play(LaggedStart(*[FadeIn(c) for c in self.row_circles]))
        self.play(Create(VGroup(hor_lines, vert_lines)))

        self.add_circle_updaters()
        self.add_lines_updaters(hor_lines, vert_lines)
        self.add_path_updaters()
        self.wait_until(lambda: self.is_path_traced_once())`,
  render: (rc, t, params, bgOverride) => {
    clearStage(rc, bgOverride ?? '#0C2D48');
    const rf = getRateFunction(params.rateFunc);

    const nCols = Math.max(3, Math.min(7, Math.round(params.amplitude)));
    const nRows = Math.max(2, Math.min(4, Math.round((nCols * 9) / 16) + 1));

    const padX = 0.65;
    const padY = 0.55;
    const usableW = FRAME_WIDTH - 2 * padX;
    const usableH = FRAME_HEIGHT - 2 * padY;
    const cellW = usableW / (nCols + 1);
    const cellH = usableH / (nRows + 1);
    const cellSize = Math.min(cellW, cellH);
    const radius = cellSize * 0.38;

    const totalW = (nCols + 1) * cellSize;
    const totalH = (nRows + 1) * cellSize;
    const startX = -totalW / 2 + cellSize / 2;
    const startY = totalH / 2 - cellSize / 2;

    const colSpeeds = Array.from({ length: nCols }, (_, i) => 1 + i * 0.5);
    const rowSpeeds = Array.from({ length: nRows }, (_, j) => 1 + j * 0.5);
    const maxSpeed = Math.max(colSpeeds[colSpeeds.length - 1], rowSpeeds[rowSpeeds.length - 1], 1.5);

    const fadeA = rf(segmentAlpha(t, 0, 1.6));
    const linesA = rf(segmentAlpha(t, 1.6, 2.6));
    const traceTime = Math.max(0, Math.min(t - 2.6, 6.6));
    const omega = (TAU / 6.6) * 2; // completes full harmonic loops

    const colDots: { x: number; y: number; color: string }[] = [];
    const rowDots: { x: number; y: number; color: string }[] = [];

    // Draw top row circles (drive X)
    for (let c = 0; c < nCols; c++) {
      const cx = startX + (c + 1) * cellSize;
      const cy = startY;
      const speed = colSpeeds[c];
      const color = colorMap(speed, 1, maxSpeed, LISSAJOUS_PALETTE);
      const theta = speed * omega * traceTime;
      const dx = cx + Math.cos(theta) * radius;
      const dy = cy + Math.sin(theta) * radius;
      colDots.push({ x: dx, y: dy, color });

      const circlePts = translatePoints(createCirclePoints(radius, 56), cx, cy);
      drawPolyline(rc, {
        id: `col-c-${c}`,
        points: circlePts,
        closed: true,
        style: {
          strokeColor: color,
          strokeWidth: params.strokeWidth,
          strokeOpacity: fadeA,
          fillColor: color,
          fillOpacity: 0.06 * fadeA,
        },
      });
      // Radius spoke
      drawPolyline(rc, {
        id: `col-r-${c}`,
        points: [
          { x: cx, y: cy },
          { x: dx, y: dy },
        ],
        closed: false,
        style: {
          strokeColor: color,
          strokeWidth: params.strokeWidth * 0.7,
          strokeOpacity: 0.8 * fadeA,
          fillColor: 'transparent',
          fillOpacity: 0,
        },
      });
      drawDot(rc, { x: dx, y: dy }, 0.065, MANIM_COLORS.WHITE, fadeA);
    }

    // Draw left column circles (drive Y)
    for (let r = 0; r < nRows; r++) {
      const cx = startX;
      const cy = startY - (r + 1) * cellSize;
      const speed = rowSpeeds[r];
      const color = colorMap(speed, 1, maxSpeed, LISSAJOUS_PALETTE);
      const theta = speed * omega * traceTime;
      const dx = cx + Math.cos(theta) * radius;
      const dy = cy + Math.sin(theta) * radius;
      rowDots.push({ x: dx, y: dy, color });

      const circlePts = translatePoints(createCirclePoints(radius, 56), cx, cy);
      drawPolyline(rc, {
        id: `row-c-${r}`,
        points: circlePts,
        closed: true,
        style: {
          strokeColor: color,
          strokeWidth: params.strokeWidth,
          strokeOpacity: fadeA,
          fillColor: color,
          fillOpacity: 0.06 * fadeA,
        },
      });
      drawPolyline(rc, {
        id: `row-r-${r}`,
        points: [
          { x: cx, y: cy },
          { x: dx, y: dy },
        ],
        closed: false,
        style: {
          strokeColor: color,
          strokeWidth: params.strokeWidth * 0.7,
          strokeOpacity: 0.8 * fadeA,
          fillColor: 'transparent',
          fillOpacity: 0,
        },
      });
      drawDot(rc, { x: dx, y: dy }, 0.065, MANIM_COLORS.WHITE, fadeA);
    }

    // Projection guide lines
    if (linesA > 0) {
      const bottomY = startY - (nRows + 0.45) * cellSize;
      const rightX = startX + (nCols + 0.45) * cellSize;

      for (let c = 0; c < nCols; c++) {
        drawPolyline(
          rc,
          {
            id: `vl-${c}`,
            points: [
              { x: colDots[c].x, y: colDots[c].y },
              { x: colDots[c].x, y: bottomY },
            ],
            closed: false,
            style: {
              strokeColor: MANIM_COLORS.WHITE,
              strokeWidth: 1.0,
              strokeOpacity: 0.22,
              fillColor: 'transparent',
              fillOpacity: 0,
            },
          },
          linesA
        );
      }

      for (let r = 0; r < nRows; r++) {
        drawPolyline(
          rc,
          {
            id: `hl-${r}`,
            points: [
              { x: rowDots[r].x, y: rowDots[r].y },
              { x: rightX, y: rowDots[r].y },
            ],
            closed: false,
            style: {
              strokeColor: MANIM_COLORS.WHITE,
              strokeWidth: 1.0,
              strokeOpacity: 0.22,
              fillColor: 'transparent',
              fillOpacity: 0,
            },
          },
          linesA
        );
      }
    }

    // Traced Lissajous curves
    if (linesA > 0) {
      const samples = Math.max(2, Math.floor(traceTime * 36) + 2);
      for (let r = 0; r < nRows; r++) {
        const cy = startY - (r + 1) * cellSize;
        for (let c = 0; c < nCols; c++) {
          const cx = startX + (c + 1) * cellSize;
          const curveColor = interpolateColor(colDots[c].color, rowDots[r].color, 0.5);

          if (traceTime > 0.001) {
            const pts: Vec2[] = [];
            for (let s = 0; s <= samples; s++) {
              const st = (s / samples) * traceTime;
              pts.push({
                x: cx + Math.cos(colSpeeds[c] * omega * st) * radius,
                y: cy + Math.sin(rowSpeeds[r] * omega * st) * radius,
              });
            }
            drawPolyline(rc, {
              id: `liss-${r}-${c}`,
              points: pts,
              closed: false,
              style: {
                strokeColor: curveColor,
                strokeWidth: params.strokeWidth * 0.95,
                strokeOpacity: 0.92,
                fillColor: 'transparent',
                fillOpacity: 0,
              },
            });
          }

          drawDot(
            rc,
            { x: colDots[c].x, y: rowDots[r].y },
            0.055,
            MANIM_COLORS.WHITE,
            linesA
          );
        }
      }
    }
  },
};

// ---------------------------------------------------------------------------
// 4. WarpSquare (example_scenes/basic.py)
// ---------------------------------------------------------------------------
const warpSquareScene: ManimSceneDefinition = {
  id: 'warp-square',
  name: 'WarpSquare',
  sourceFile: 'example_scenes/basic.py',
  summary: 'Applies the complex exponential map f(z) = exp(z) pointwise to a square in the complex plane.',
  duration: 4.5,
  defaultBackground: '#000000',
  defaultParams: {
    rateFunc: 'smooth',
    strokeWidth: 4.5,
    primaryColor: MANIM_COLORS.BLUE,
    secondaryColor: MANIM_COLORS.TEAL,
    amplitude: 1.0,
  },
  amplitudeLabel: 'Exponent Scale',
  amplitudeMin: 0.4,
  amplitudeMax: 1.5,
  amplitudeStep: 0.1,
  amplitudeUnit: 'x',
  segments: [
    { label: 'Create(square)', start: 0.0, end: 1.0, kind: 'play' },
    { label: 'ApplyPointwiseFunction(exp)', start: 1.0, end: 3.5, kind: 'play' },
    { label: 'wait(1.0)', start: 3.5, end: 4.5, kind: 'wait' },
  ],
  pythonCode: `class WarpSquare(Scene):
    def construct(self):
        square = Square()
        self.play(
            ApplyPointwiseFunction(
                lambda point: complex_to_R3(np.exp(R3_to_complex(point))),
                square,
            ),
        )
        self.wait()`,
  render: (rc, t, params, bgOverride) => {
    clearStage(rc, bgOverride ?? '#000000');
    const rf = getRateFunction(params.rateFunc);

    // Subtle complex plane reference axes
    drawPolyline(rc, {
      id: 're-axis',
      points: [
        { x: -6.5, y: 0 },
        { x: 6.5, y: 0 },
      ],
      closed: false,
      style: {
        strokeColor: MANIM_COLORS.GRAY_D,
        strokeWidth: 1.5,
        strokeOpacity: 0.65,
        fillColor: 'transparent',
        fillOpacity: 0,
      },
    });
    drawPolyline(rc, {
      id: 'im-axis',
      points: [
        { x: 0, y: -3.6 },
        { x: 0, y: 3.6 },
      ],
      closed: false,
      style: {
        strokeColor: MANIM_COLORS.GRAY_D,
        strokeWidth: 1.5,
        strokeOpacity: 0.65,
        fillColor: 'transparent',
        fillOpacity: 0,
      },
    });

    const createA = rf(segmentAlpha(t, 0, 1.0));
    const warpA = rf(segmentAlpha(t, 1.0, 3.5));
    const scaleFactor = params.amplitude;

    const rawSquare = createSquarePoints(2.0, 192);
    const warped = applyPointwiseFunction(
      rawSquare,
      (p) => {
        const re = p.x * scaleFactor;
        const im = p.y * scaleFactor;
        const mag = Math.exp(re);
        return { x: mag * Math.cos(im), y: mag * Math.sin(im) };
      },
      warpA
    );

    const stroke = interpolateColor(params.primaryColor, params.secondaryColor, warpA);
    drawPolyline(
      rc,
      {
        id: 'warp-sq',
        points: warped,
        closed: true,
        style: {
          strokeColor: stroke,
          strokeWidth: params.strokeWidth,
          strokeOpacity: 1,
          fillColor: stroke,
          fillOpacity: 0.22,
        },
      },
      createA
    );

    drawTextElement(rc, {
      id: 'warp-label',
      text: `f(z) = exp(${scaleFactor.toFixed(1)}z)   t = ${warpA.toFixed(2)}`,
      x: 0,
      y: -3.2,
      fontSize: 34,
      color: MANIM_COLORS.GRAY_A,
      opacity: 0.9,
      isMath: true,
      italic: true,
    });
  },
};

// ---------------------------------------------------------------------------
// 5. SpiralInExample (example_scenes/basic.py)
// ---------------------------------------------------------------------------
const spiralInScene: ManimSceneDefinition = {
  id: 'spiral-in',
  name: 'SpiralInExample',
  sourceFile: 'example_scenes/basic.py',
  summary: 'Assembles geometric primitives and the π glyph in the official Manim Community palette using SpiralIn.',
  duration: 5.0,
  defaultBackground: '#000000',
  defaultParams: {
    rateFunc: 'smooth',
    strokeWidth: 0,
    primaryColor: MANIM_COLORS.LOGO_GREEN,
    secondaryColor: MANIM_COLORS.LOGO_RED,
    amplitude: 3.0,
  },
  amplitudeLabel: 'Spiral Radius',
  amplitudeMin: 1.0,
  amplitudeMax: 5.5,
  amplitudeStep: 0.25,
  amplitudeUnit: 'u',
  segments: [
    { label: 'SpiralIn(shapes)', start: 0.0, end: 2.8, kind: 'play' },
    { label: 'wait(1.1)', start: 2.8, end: 3.9, kind: 'wait' },
    { label: 'FadeOut(shapes)', start: 3.9, end: 5.0, kind: 'play' },
  ],
  pythonCode: `class SpiralInExample(Scene):
    def construct(self):
        pi = MathTex(r"\\pi").scale(7).set_color("#ece6e2")
        pi.shift(2.25 * LEFT + 1.5 * UP)
        circle = Circle(color="#81b29a", fill_opacity=0.7).shift(LEFT)
        square = Square(color="#454866", fill_opacity=0.8).shift(UP)
        triangle = Triangle(color="#e07a5f", fill_opacity=0.9).shift(RIGHT)
        pentagon = Polygon(...).shift(UP + 2 * RIGHT)
        shapes = VGroup(triangle, square, circle, pentagon, pi)
        self.play(SpiralIn(shapes, fade_in_fraction=0.9))
        self.wait()
        self.play(FadeOut(shapes))`,
  render: (rc, t, params, bgOverride) => {
    clearStage(rc, bgOverride ?? '#000000');
    const rf = getRateFunction(params.rateFunc);
    const spiralA = rf(segmentAlpha(t, 0, 2.8));
    const fadeOutA = rf(segmentAlpha(t, 3.9, 5.0));
    const masterOpacity = 1 - fadeOutA;

    const spiralTransform = (pts: Vec2[], targetCenter: Vec2, angleOffset: number) => {
      const rem = 1 - spiralA;
      const dist = rem * params.amplitude;
      const spin = rem * PI * 1.45 + angleOffset;
      const curCenter = {
        x: targetCenter.x + Math.cos(spin) * dist,
        y: targetCenter.y + Math.sin(spin) * dist,
      };
      const scaled = scalePoints(pts, 0.2 + 0.8 * spiralA, { x: 0, y: 0 });
      const rotated = rotatePoints(scaled, rem * PI * 1.2, { x: 0, y: 0 });
      return translatePoints(rotated, curCenter.x, curCenter.y);
    };

    const shapes: { pts: Vec2[]; target: Vec2; color: string; opacity: number; phase: number }[] = [
      {
        pts: createCirclePoints(1.0, 72),
        target: { x: -1.0, y: -0.2 },
        color: '#81B29A',
        opacity: 0.78,
        phase: 0.2,
      },
      {
        pts: createSquarePoints(2.0, 64),
        target: { x: 0.0, y: 0.8 },
        color: '#454866',
        opacity: 0.85,
        phase: 1.5,
      },
      {
        pts: createRegularPolygonPoints(3, 1.15, 64),
        target: { x: 1.0, y: -0.2 },
        color: '#E07A5F',
        opacity: 0.9,
        phase: 2.8,
      },
      {
        pts: createRegularPolygonPoints(5, 1.0, 64),
        target: { x: 2.0, y: 0.8 },
        color: MANIM_COLORS.PURPLE_B,
        opacity: 0.95,
        phase: 4.1,
      },
    ];

    const fadeIn = Math.min(1, spiralA / 0.9) * masterOpacity;

    shapes.forEach((item, idx) => {
      const transformed = spiralTransform(item.pts, item.target, item.phase);
      drawPolyline(rc, {
        id: `spiral-shape-${idx}`,
        points: transformed,
        closed: true,
        style: {
          strokeColor: item.color,
          strokeWidth: params.strokeWidth,
          strokeOpacity: params.strokeWidth > 0 ? fadeIn : 0,
          fillColor: item.color,
          fillOpacity: item.opacity * fadeIn,
        },
      });
    });

    // Spiral π symbol
    const rem = 1 - spiralA;
    const piX = -2.25 + Math.cos(rem * PI * 1.45 + 5.2) * rem * params.amplitude;
    const piY = 1.1 + Math.sin(rem * PI * 1.45 + 5.2) * rem * params.amplitude;
    drawTextElement(rc, {
      id: 'spiral-pi',
      text: 'π',
      x: piX,
      y: piY,
      fontSize: 220 * (0.25 + 0.75 * spiralA),
      color: '#ECE6E2',
      opacity: fadeIn,
      isMath: true,
    });
  },
};

// ---------------------------------------------------------------------------
// 6. UpdatersExample (example_scenes/basic.py)
// ---------------------------------------------------------------------------
const updatersScene: ManimSceneDefinition = {
  id: 'updaters-example',
  name: 'UpdatersExample',
  sourceFile: 'example_scenes/basic.py',
  summary: 'Demonstrates reactive Mobject updaters: a DecimalNumber continuously tracks and follows a square oscillating vertically.',
  duration: 5.5,
  defaultBackground: '#000000',
  defaultParams: {
    rateFunc: 'there_and_back',
    strokeWidth: 4.0,
    primaryColor: MANIM_COLORS.BLUE,
    secondaryColor: MANIM_COLORS.YELLOW,
    amplitude: 2.4,
  },
  amplitudeLabel: 'Travel Range',
  amplitudeMin: 1.0,
  amplitudeMax: 2.8,
  amplitudeStep: 0.2,
  amplitudeUnit: 'u',
  segments: [
    { label: 'square.animate.to_edge(DOWN)', start: 0.0, end: 4.8, kind: 'play' },
    { label: 'wait(0.7)', start: 4.8, end: 5.5, kind: 'wait' },
  ],
  pythonCode: `class UpdatersExample(Scene):
    def construct(self):
        decimal = DecimalNumber(0, num_decimal_places=3, include_sign=True)
        square = Square().to_edge(UP)

        decimal.add_updater(lambda d: d.next_to(square, RIGHT))
        decimal.add_updater(lambda d: d.set_value(square.get_center()[1]))
        self.add(square, decimal)
        self.play(
            square.animate.to_edge(DOWN),
            rate_func=there_and_back,
            run_time=5,
        )`,
  render: (rc, t, params, bgOverride) => {
    clearStage(rc, bgOverride ?? '#000000');
    const rf = params.rateFunc === 'there_and_back' ? there_and_back : getRateFunction(params.rateFunc);
    const a = rf(segmentAlpha(t, 0, 4.8));

    const topY = params.amplitude;
    const bottomY = -params.amplitude;
    const curY = topY + (bottomY - topY) * a;

    // Reference vertical rail
    drawPolyline(rc, {
      id: 'rail',
      points: [
        { x: -1.1, y: topY },
        { x: -1.1, y: bottomY },
      ],
      closed: false,
      style: {
        strokeColor: MANIM_COLORS.GRAY_D,
        strokeWidth: 2,
        strokeOpacity: 0.7,
        fillColor: 'transparent',
        fillOpacity: 0,
      },
    });
    drawDot(rc, { x: -1.1, y: curY }, 0.09, params.secondaryColor, 1);

    const sq = translatePoints(createSquarePoints(1.7, 64), -1.1, curY);
    drawPolyline(rc, {
      id: 'updater-sq',
      points: sq,
      closed: true,
      style: {
        strokeColor: params.primaryColor,
        strokeWidth: params.strokeWidth,
        strokeOpacity: 1,
        fillColor: params.primaryColor,
        fillOpacity: 0.16,
      },
    });

    const formatted = `${curY >= 0 ? '+' : '−'}${Math.abs(curY).toFixed(3)}…`;
    drawTextElement(rc, {
      id: 'decimal-num',
      text: formatted,
      x: 0.35,
      y: curY,
      fontSize: 64,
      color: params.secondaryColor,
      opacity: 1,
      align: 'left',
      isMath: true,
    });

    drawTextElement(rc, {
      id: 'updater-caption',
      text: 'y = square.get_center()[1]',
      x: 0,
      y: -3.45,
      fontSize: 30,
      color: MANIM_COLORS.GRAY_B,
      opacity: 0.85,
    });
  },
};

// ---------------------------------------------------------------------------
// 7. RateFunctions1Example (manim/utils/rate_functions.py docstring)
// ---------------------------------------------------------------------------
const rateFunctionsScene: ManimSceneDefinition = {
  id: 'rate-functions-race',
  name: 'RateFunctions1Example',
  sourceFile: 'manim/utils/rate_functions.py',
  summary: 'Compares Ease In, Ease Out, Ease In Out, and Manim Smooth rate curves side by side with moving dots.',
  duration: 6.5,
  defaultBackground: '#000000',
  defaultParams: {
    rateFunc: 'smooth',
    strokeWidth: 4.0,
    primaryColor: MANIM_COLORS.RED,
    secondaryColor: MANIM_COLORS.BLUE,
    amplitude: 1.0,
  },
  segments: [
    { label: 'FadeIn(tracks & labels)', start: 0.0, end: 1.0, kind: 'play' },
    { label: 'MoveAlongPath(dots)', start: 1.0, end: 5.8, kind: 'play' },
    { label: 'wait(0.7)', start: 5.8, end: 6.5, kind: 'wait' },
  ],
  pythonCode: `class RateFunctions1Example(Scene):
    def construct(self):
        line1 = Line(3*LEFT, 3*RIGHT).shift(UP).set_color(RED)
        line2 = Line(3*LEFT, 3*RIGHT).set_color(GREEN)
        line3 = Line(3*LEFT, 3*RIGHT).shift(DOWN).set_color(BLUE)
        self.play(
            MoveAlongPath(dot1, line1, rate_func=rate_functions.ease_in_sine),
            MoveAlongPath(dot2, line2, rate_func=rate_functions.ease_out_sine),
            MoveAlongPath(dot3, line3, rate_func=rate_functions.ease_in_out_sine),
            run_time=5,
        )`,
  render: (rc, t, params, bgOverride) => {
    clearStage(rc, bgOverride ?? '#000000');
    const fadeA = smooth(segmentAlpha(t, 0, 1.0));
    const progress = segmentAlpha(t, 1.0, 5.8);

    const tracks = [
      { label: 'ease_in_sine', y: 1.8, color: MANIM_COLORS.RED, fn: ease_in_sine },
      { label: 'ease_out_sine', y: 0.6, color: MANIM_COLORS.GREEN, fn: ease_out_sine },
      { label: 'ease_in_out_sine', y: -0.6, color: MANIM_COLORS.BLUE, fn: ease_in_out_sine },
      {
        label: params.rateFunc,
        y: -1.8,
        color: MANIM_COLORS.YELLOW,
        fn: getRateFunction(params.rateFunc),
      },
    ];

    tracks.forEach((tr, i) => {
      const startX = -4.6;
      const endX = 1.6;
      drawPolyline(rc, {
        id: `rf-line-${i}`,
        points: [
          { x: startX, y: tr.y },
          { x: endX, y: tr.y },
        ],
        closed: false,
        style: {
          strokeColor: tr.color,
          strokeWidth: params.strokeWidth,
          strokeOpacity: 0.7 * fadeA,
          fillColor: 'transparent',
          fillOpacity: 0,
        },
      });

      const val = tr.fn(progress);
      const dotX = startX + (endX - startX) * val;
      drawDot(rc, { x: dotX, y: tr.y }, 0.14, MANIM_COLORS.WHITE, fadeA);
      drawDot(rc, { x: dotX, y: tr.y }, 0.08, tr.color, fadeA);

      drawTextElement(rc, {
        id: `rf-lbl-${i}`,
        text: `${tr.label} (${val.toFixed(2)})`,
        x: 2.15,
        y: tr.y,
        fontSize: 32,
        color: tr.color,
        opacity: fadeA,
        align: 'left',
      });
    });

    // Polygon highlight box on right corner
    const badgePts = createPolygonPoints([
      { x: -4.6, y: 2.8 },
      { x: 1.6, y: 2.8 },
    ]);
    void badgePts;
    drawTextElement(rc, {
      id: 'rf-header',
      text: `Normalized Time t = ${progress.toFixed(2)}`,
      x: -1.5,
      y: 2.95,
      fontSize: 36,
      color: MANIM_COLORS.WHITE,
      opacity: fadeA,
    });
  },
};

export const BUILTIN_SCENES: ManimSceneDefinition[] = [
  squareToCircleScene,
  openingManimScene,
  lissajousTableScene,
  warpSquareScene,
  spiralInScene,
  updatersScene,
  rateFunctionsScene,
];
