/**
 * Safe, sandboxed Manim Python-subset script parser and timeline compiler.
 * Allows users to write authentic Manim Scene code and render it live at 60fps.
 */

import { interpolateColor, MANIM_COLORS, resolveManimColor } from './colors';
import {
  applyPointwiseFunction,
  createCirclePoints,
  createEllipsePoints,
  createFunctionGraphPoints,
  createLinePoints,
  createRectanglePoints,
  createRegularPolygonPoints,
  createSquarePoints,
  createStarPoints,
  flipPoints,
  interpolatePoints,
  PI,
  rotatePoints,
  scalePoints,
  TAU,
  translatePoints,
  Vec2,
} from './geometry';
import { getRateFunction, RateFunctionName } from './rateFunctions';
import { clearStage, drawDot, drawPolyline, drawTextElement, RenderContext } from './renderer';
import { SceneSegment } from './scenes';

export interface CompiledMobject {
  id: string;
  kind: 'path' | 'text' | 'dot' | 'grid';
  points: Vec2[];
  closed: boolean;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;
  fillOpacity: number;
  text?: string;
  fontSize?: number;
  isMath?: boolean;
  pos: Vec2;
  radius?: number;
}

type StepKind =
  | 'create'
  | 'fadein'
  | 'fadeout'
  | 'transform'
  | 'rotate'
  | 'shift'
  | 'scale'
  | 'write'
  | 'warp'
  | 'wait';

interface TimelineAction {
  kind: StepKind;
  targetId?: string;
  toId?: string;
  angle?: number;
  dx?: number;
  dy?: number;
  scaleFactor?: number;
  rateFunc: RateFunctionName;
}

interface CompiledStep {
  start: number;
  end: number;
  label: string;
  kind: 'play' | 'wait';
  actions: TimelineAction[];
}

export interface CompiledScriptScene {
  name: string;
  duration: number;
  backgroundColor: string;
  segments: SceneSegment[];
  errors: string[];
  render: (rc: RenderContext, t: number, bgOverride?: string) => void;
}

export const DEFAULT_CUSTOM_SCRIPT = `from manim import *

class GeometricHarmonics(Scene):
    def construct(self):
        title = Text("Manim Web Engine", color=BLUE_B, font_size=44)
        title.shift(UP * 3.1)

        star = Star(n=5, outer_radius=1.8, inner_radius=0.8, color=YELLOW)
        star.set_fill(GOLD, opacity=0.25)

        circle = Circle(radius=1.6, color=BLUE)
        circle.set_fill(TEAL, opacity=0.35)

        hexagon = RegularPolygon(n=6, radius=1.9, color=PINK)
        hexagon.set_fill(PURPLE, opacity=0.3)

        wave = FunctionGraph(sin, x_min=-5.5, x_max=5.5, color=GREEN)
        wave.shift(DOWN * 2.4)

        self.play(Write(title), run_time=1.0)
        self.play(Create(star), Create(wave), run_time=1.6)
        self.play(Rotate(star, PI / 2), run_time=1.2)
        self.play(Transform(star, circle), run_time=1.5)
        self.play(Transform(star, hexagon), run_time=1.5)
        self.wait(0.8)
        self.play(FadeOut(star), FadeOut(wave), FadeOut(title), run_time=1.0)
`;

export const SCRIPT_TEMPLATES: { name: string; code: string }[] = [
  {
    name: 'Geometric Harmonics',
    code: DEFAULT_CUSTOM_SCRIPT,
  },
  {
    name: 'Square to Circle',
    code: `from manim import *

class SquareToCircle(Scene):
    def construct(self):
        square = Square(side_length=2.4, color=WHITE)
        square.flip(RIGHT)
        square.rotate(-3 * TAU / 8)

        circle = Circle(radius=1.4, color=PINK)
        circle.set_fill(PINK, opacity=0.5)

        self.play(Create(square), run_time=1.3)
        self.play(Transform(square, circle), run_time=1.6)
        self.wait(0.5)
        self.play(FadeOut(square), run_time=1.0)
`,
  },
  {
    name: 'Non-Linear Grid Warp',
    code: `from manim import *

class NonlinearGrid(Scene):
    def construct(self):
        grid = NumberPlane(color=BLUE_D)
        label = Text("f(x, y) = (x + sin(y), y + sin(x))", color=YELLOW, font_size=36)
        label.shift(UP * 3.2)

        self.play(Create(grid), Write(label), run_time=1.8)
        self.play(ApplyPointwiseFunction(grid), run_time=2.6)
        self.wait(1.0)
`,
  },
];

function evalNumber(expr: string, fallback = 0): number {
  const cleaned = expr
    .trim()
    .replace(/\bTAU\b/g, String(TAU))
    .replace(/\bPI\b/g, String(PI))
    .replace(/\bDEGREES\b/g, String(TAU / 360));
  if (!/^[\d\s+\-*/().eE]+$/.test(cleaned)) {
    return fallback;
  }
  try {
    const val = Function(`"use strict"; return (${cleaned});`)();
    return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  } catch {
    return fallback;
  }
}

function evalVector(expr: string): Vec2 {
  const cleaned = expr.trim();
  const tokens = cleaned.split(/(?=[+-])/).filter(Boolean);
  let x = 0;
  let y = 0;

  for (const raw of tokens) {
    const t = raw.trim();
    const parts = t.split('*').map((p) => p.trim());
    let dir: Vec2 | null = null;
    let coeff = 1;

    for (const part of parts) {
      const sign = part.startsWith('-') ? -1 : 1;
      const base = part.replace(/^[+-]\s*/, '');
      if (base === 'RIGHT') {
        dir = { x: 1, y: 0 };
        coeff *= sign;
      } else if (base === 'LEFT') {
        dir = { x: -1, y: 0 };
        coeff *= sign;
      } else if (base === 'UP') {
        dir = { x: 0, y: 1 };
        coeff *= sign;
      } else if (base === 'DOWN') {
        dir = { x: 0, y: -1 };
        coeff *= sign;
      } else if (base === 'UL') {
        dir = { x: -1, y: 1 };
        coeff *= sign;
      } else if (base === 'UR') {
        dir = { x: 1, y: 1 };
        coeff *= sign;
      } else if (base === 'DL') {
        dir = { x: -1, y: -1 };
        coeff *= sign;
      } else if (base === 'DR') {
        dir = { x: 1, y: -1 };
        coeff *= sign;
      } else if (base === 'ORIGIN') {
        dir = { x: 0, y: 0 };
      } else {
        coeff *= evalNumber(part, 1);
      }
    }

    if (dir) {
      x += dir.x * coeff;
      y += dir.y * coeff;
    }
  }
  return { x, y };
}

function splitTopLevelArgs(argStr: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let current = '';

  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (quote) {
      current += ch;
      if (ch === quote && argStr[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
      current += ch;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      depth--;
      current += ch;
    } else if (ch === ',' && depth === 0) {
      if (current.trim()) args.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) args.push(current.trim());
  return args;
}

function parseKwargs(argStr: string): { positional: string[]; kw: Record<string, string> } {
  const args = splitTopLevelArgs(argStr);
  const positional: string[] = [];
  const kw: Record<string, string> = {};
  for (const a of args) {
    const eqIdx = a.indexOf('=');
    const parenIdx = a.indexOf('(');
    if (eqIdx > 0 && (parenIdx === -1 || eqIdx < parenIdx)) {
      const k = a.slice(0, eqIdx).trim();
      const v = a.slice(eqIdx + 1).trim();
      kw[k] = v;
    } else {
      positional.push(a);
    }
  }
  return { positional, kw };
}

function stripQuotes(s: string): string {
  return s.trim().replace(/^r?["']|["']$/g, '');
}

function resolveMathFn(name: string): (x: number) => number {
  const n = name.trim().toLowerCase();
  if (n.includes('cos')) return (x) => Math.cos(x);
  if (n.includes('tan')) return (x) => Math.tan(x) * 0.4;
  if (n.includes('x**2') || n.includes('square') || n.includes('parabola')) return (x) => 0.2 * x * x - 1.5;
  if (n.includes('exp')) return (x) => Math.exp(x * 0.4) - 1.5;
  return (x) => Math.sin(x) * 0.9;
}

export function compileManimScript(source: string): CompiledScriptScene {
  const errors: string[] = [];
  const objects = new Map<string, CompiledMobject>();
  const initialVisible = new Set<string>();
  const steps: CompiledStep[] = [];
  let cursorTime = 0;
  let sceneName = 'CustomScene';
  let backgroundColor = '#000000';

  const lines = source.split('\n');

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const raw = lines[lineIdx];
    const line = raw.replace(/#.*$/, '').trim();
    if (!line || line.startsWith('from ') || line.startsWith('import ') || line.startsWith('def ')) {
      continue;
    }

    const classMatch = line.match(/^class\s+(\w+)\s*\(/);
    if (classMatch) {
      sceneName = classMatch[1];
      continue;
    }

    const bgMatch = line.match(/^self\.camera\.background_color\s*=\s*(.+)$/);
    if (bgMatch) {
      backgroundColor = resolveManimColor(bgMatch[1]);
      continue;
    }

    // Assignment: var = Constructor(...)
    const assignMatch = line.match(/^(\w+)\s*=\s*(\w+)\((.*)\)$/);
    if (assignMatch) {
      const [, varName, ctor, argStr] = assignMatch;
      const { positional, kw } = parseKwargs(argStr);
      const color = kw.color ? resolveManimColor(kw.color) : MANIM_COLORS.BLUE;
      const fillColor = kw.fill_color ? resolveManimColor(kw.fill_color) : color;
      const fillOpacity = kw.fill_opacity ? evalNumber(kw.fill_opacity, 0) : 0;
      const strokeWidth = kw.stroke_width ? evalNumber(kw.stroke_width, 4) : 4;

      if (ctor === 'Circle') {
        const radius = kw.radius ? evalNumber(kw.radius, 1.2) : positional[0] ? evalNumber(positional[0], 1.2) : 1.2;
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createCirclePoints(radius, 120),
          closed: true,
          strokeColor: color,
          strokeWidth,
          fillColor,
          fillOpacity,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'Ellipse') {
        const w = kw.width ? evalNumber(kw.width, 3) : 3;
        const h = kw.height ? evalNumber(kw.height, 1.8) : 1.8;
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createEllipsePoints(w / 2, h / 2, 120),
          closed: true,
          strokeColor: color,
          strokeWidth,
          fillColor,
          fillOpacity,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'Square') {
        const side = kw.side_length ? evalNumber(kw.side_length, 2.0) : 2.0;
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createSquarePoints(side, 120),
          closed: true,
          strokeColor: kw.color ? color : MANIM_COLORS.WHITE,
          strokeWidth,
          fillColor,
          fillOpacity,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'Rectangle') {
        const w = kw.width ? evalNumber(kw.width, 3.6) : 3.6;
        const h = kw.height ? evalNumber(kw.height, 2.0) : 2.0;
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createRectanglePoints(w, h, 120),
          closed: true,
          strokeColor: color,
          strokeWidth,
          fillColor,
          fillOpacity,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'Triangle') {
        const radius = kw.radius ? evalNumber(kw.radius, 1.4) : 1.4;
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createRegularPolygonPoints(3, radius, 120),
          closed: true,
          strokeColor: color,
          strokeWidth,
          fillColor,
          fillOpacity,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'RegularPolygon') {
        const n = kw.n ? Math.max(3, Math.round(evalNumber(kw.n, 6))) : positional[0] ? Math.max(3, Math.round(evalNumber(positional[0], 6))) : 6;
        const radius = kw.radius ? evalNumber(kw.radius, 1.5) : 1.5;
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createRegularPolygonPoints(n, radius, 120),
          closed: true,
          strokeColor: color,
          strokeWidth,
          fillColor,
          fillOpacity,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'Star') {
        const n = kw.n ? Math.max(3, Math.round(evalNumber(kw.n, 5))) : 5;
        const outerR = kw.outer_radius ? evalNumber(kw.outer_radius, 1.6) : 1.6;
        const innerR = kw.inner_radius ? evalNumber(kw.inner_radius, outerR * 0.45) : outerR * 0.45;
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createStarPoints(n, outerR, innerR, 120),
          closed: true,
          strokeColor: kw.color ? color : MANIM_COLORS.YELLOW,
          strokeWidth,
          fillColor,
          fillOpacity,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'Line') {
        const p1 = positional[0] ? evalVector(positional[0]) : { x: -3, y: 0 };
        const p2 = positional[1] ? evalVector(positional[1]) : { x: 3, y: 0 };
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createLinePoints(p1, p2, 64),
          closed: false,
          strokeColor: color,
          strokeWidth,
          fillColor: 'transparent',
          fillOpacity: 0,
          pos: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
        });
      } else if (ctor === 'FunctionGraph') {
        const fnToken = positional[0] ?? 'sin';
        const xMin = kw.x_min ? evalNumber(kw.x_min, -5.5) : -5.5;
        const xMax = kw.x_max ? evalNumber(kw.x_max, 5.5) : 5.5;
        objects.set(varName, {
          id: varName,
          kind: 'path',
          points: createFunctionGraphPoints(resolveMathFn(fnToken), xMin, xMax, 140),
          closed: false,
          strokeColor: kw.color ? color : MANIM_COLORS.GREEN,
          strokeWidth,
          fillColor: 'transparent',
          fillOpacity: 0,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'Dot') {
        const pos = positional[0] ? evalVector(positional[0]) : { x: 0, y: 0 };
        const radius = kw.radius ? evalNumber(kw.radius, 0.12) : 0.12;
        objects.set(varName, {
          id: varName,
          kind: 'dot',
          points: [],
          closed: true,
          strokeColor: color,
          strokeWidth,
          fillColor: color,
          fillOpacity: 1,
          pos,
          radius,
        });
      } else if (ctor === 'NumberPlane') {
        objects.set(varName, {
          id: varName,
          kind: 'grid',
          points: [],
          closed: false,
          strokeColor: kw.color ? color : MANIM_COLORS.BLUE_D,
          strokeWidth: kw.stroke_width ? strokeWidth : 2.2,
          fillColor: 'transparent',
          fillOpacity: 0,
          pos: { x: 0, y: 0 },
        });
      } else if (ctor === 'Text' || ctor === 'Tex' || ctor === 'MathTex') {
        const content = positional[0] ? stripQuotes(positional[0]) : 'Manim';
        const fontSize = kw.font_size ? evalNumber(kw.font_size, 48) : 48;
        objects.set(varName, {
          id: varName,
          kind: 'text',
          points: [],
          closed: false,
          strokeColor: kw.color ? color : MANIM_COLORS.WHITE,
          strokeWidth: 0,
          fillColor: kw.color ? color : MANIM_COLORS.WHITE,
          fillOpacity: 1,
          text: content,
          fontSize,
          isMath: ctor === 'MathTex',
          pos: { x: 0, y: 0 },
        });
      } else {
        errors.push(`Line ${lineIdx + 1}: Unsupported constructor "${ctor}"`);
      }
      continue;
    }

    // Method mutations: var.shift(...), var.rotate(...), var.scale(...), var.flip(...), var.set_fill(...), var.set_color(...)
    const methodMatch = line.match(/^(\w+)\.(\w+)\((.*)\)$/);
    if (methodMatch && methodMatch[1] !== 'self') {
      const [, varName, method, argStr] = methodMatch;
      const obj = objects.get(varName);
      if (!obj) {
        errors.push(`Line ${lineIdx + 1}: Unknown mobject "${varName}"`);
        continue;
      }
      const { positional, kw } = parseKwargs(argStr);
      if (method === 'shift') {
        const v = evalVector(positional[0] ?? 'ORIGIN');
        obj.points = translatePoints(obj.points, v.x, v.y);
        obj.pos = { x: obj.pos.x + v.x, y: obj.pos.y + v.y };
      } else if (method === 'scale') {
        const f = evalNumber(positional[0] ?? '1', 1);
        obj.points = scalePoints(obj.points, f);
        if (obj.fontSize) obj.fontSize *= f;
      } else if (method === 'rotate') {
        const ang = evalNumber(positional[0] ?? '0', 0);
        obj.points = rotatePoints(obj.points, ang);
      } else if (method === 'flip') {
        const axis = positional[0] ? evalVector(positional[0]) : { x: 1, y: 0 };
        obj.points = flipPoints(obj.points, axis);
      } else if (method === 'set_color') {
        const c = resolveManimColor(positional[0] ?? 'BLUE');
        obj.strokeColor = c;
        obj.fillColor = c;
      } else if (method === 'set_fill') {
        if (positional[0]) obj.fillColor = resolveManimColor(positional[0]);
        if (kw.color) obj.fillColor = resolveManimColor(kw.color);
        if (kw.opacity) obj.fillOpacity = evalNumber(kw.opacity, 0.5);
        else if (positional[1]) obj.fillOpacity = evalNumber(positional[1], 0.5);
      }
      continue;
    }

    // self.add(...)
    const addMatch = line.match(/^self\.add\((.*)\)$/);
    if (addMatch) {
      const args = splitTopLevelArgs(addMatch[1]);
      args.forEach((a) => initialVisible.add(a.trim()));
      continue;
    }

    // self.wait(...)
    const waitMatch = line.match(/^self\.wait\((.*)\)$/);
    if (waitMatch) {
      const dur = waitMatch[1].trim() ? Math.max(0.1, evalNumber(waitMatch[1], 1.0)) : 1.0;
      steps.push({
        start: cursorTime,
        end: cursorTime + dur,
        label: `wait(${dur.toFixed(1)}s)`,
        kind: 'wait',
        actions: [{ kind: 'wait', rateFunc: 'linear' }],
      });
      cursorTime += dur;
      continue;
    }

    // self.play(...)
    const playMatch = line.match(/^self\.play\((.*)\)$/);
    if (playMatch) {
      const { positional, kw } = parseKwargs(playMatch[1]);
      const runTime = kw.run_time ? Math.max(0.2, evalNumber(kw.run_time, 1.2)) : 1.2;
      const rateFunc = (kw.rate_func ? kw.rate_func.trim() : 'smooth') as RateFunctionName;
      const actions: TimelineAction[] = [];

      for (const animExpr of positional) {
        const m = animExpr.match(/^(\w+)\((.*)\)$/);
        if (!m) {
          errors.push(`Line ${lineIdx + 1}: Could not parse animation "${animExpr}"`);
          continue;
        }
        const [, animName, animArgsStr] = m;
        const animParsed = parseKwargs(animArgsStr);
        const targetId = animParsed.positional[0]?.trim();

        if (animName === 'Create') {
          actions.push({ kind: 'create', targetId, rateFunc });
        } else if (animName === 'Write') {
          actions.push({ kind: 'write', targetId, rateFunc });
        } else if (animName === 'FadeIn') {
          actions.push({ kind: 'fadein', targetId, rateFunc });
        } else if (animName === 'FadeOut') {
          actions.push({ kind: 'fadeout', targetId, rateFunc });
        } else if (animName === 'Transform' || animName === 'ReplacementTransform') {
          const toId = animParsed.positional[1]?.trim();
          actions.push({ kind: 'transform', targetId, toId, rateFunc });
        } else if (animName === 'Rotate') {
          const angle = animParsed.positional[1]
            ? evalNumber(animParsed.positional[1], PI / 2)
            : animParsed.kw.angle
              ? evalNumber(animParsed.kw.angle, PI / 2)
              : PI / 2;
          actions.push({ kind: 'rotate', targetId, angle, rateFunc });
        } else if (animName === 'ApplyPointwiseFunction') {
          actions.push({ kind: 'warp', targetId, rateFunc });
        } else {
          errors.push(`Line ${lineIdx + 1}: Unsupported animation "${animName}"`);
        }
      }

      if (actions.length > 0) {
        steps.push({
          start: cursorTime,
          end: cursorTime + runTime,
          label: positional.join(', '),
          kind: 'play',
          actions,
        });
        cursorTime += runTime;
      }
      continue;
    }

    errors.push(`Line ${lineIdx + 1}: Unrecognized statement "${line}"`);
  }

  const totalDuration = Math.max(1.0, cursorTime);
  const segments: SceneSegment[] = steps.map((s) => ({
    label: s.label,
    start: s.start,
    end: s.end,
    kind: s.kind,
  }));

  const render = (rc: RenderContext, t: number, bgOverride?: string) => {
    clearStage(rc, bgOverride ?? backgroundColor);

    // Clone mutable working state for deterministic scrubbing at any time t
    const live = new Map<
      string,
      {
        obj: CompiledMobject;
        visible: boolean;
        opacity: number;
        drawProp: number;
        warpAlpha: number;
      }
    >();

    objects.forEach((obj, id) => {
      live.set(id, {
        obj: {
          ...obj,
          points: obj.points.map((p) => ({ ...p })),
          pos: { ...obj.pos },
        },
        visible: initialVisible.has(id),
        opacity: initialVisible.has(id) ? 1 : 0,
        drawProp: initialVisible.has(id) ? 1 : 0,
        warpAlpha: 0,
      });
    });

    for (const step of steps) {
      if (t < step.start) break;
      const rawA = t >= step.end ? 1 : (t - step.start) / (step.end - step.start);

      for (const act of step.actions) {
        const a = getRateFunction(act.rateFunc)(rawA);
        if (!act.targetId) continue;
        const entry = live.get(act.targetId);
        if (!entry) continue;

        if (act.kind === 'create' || act.kind === 'write') {
          entry.visible = true;
          entry.opacity = 1;
          entry.drawProp = a;
        } else if (act.kind === 'fadein') {
          entry.visible = true;
          entry.drawProp = 1;
          entry.opacity = a;
        } else if (act.kind === 'fadeout') {
          entry.visible = a < 0.999;
          entry.opacity = 1 - a;
        } else if (act.kind === 'rotate' && act.angle !== undefined) {
          entry.obj.points = rotatePoints(entry.obj.points, act.angle * a);
        } else if (act.kind === 'transform' && act.toId) {
          const targetObj = objects.get(act.toId);
          if (targetObj) {
            entry.visible = true;
            entry.opacity = 1;
            entry.drawProp = 1;
            entry.obj.points = interpolatePoints(entry.obj.points, targetObj.points, a, entry.obj.closed);
            entry.obj.strokeColor = interpolateColor(entry.obj.strokeColor, targetObj.strokeColor, a);
            entry.obj.fillColor = interpolateColor(entry.obj.fillColor, targetObj.fillColor, a);
            entry.obj.fillOpacity =
              entry.obj.fillOpacity + (targetObj.fillOpacity - entry.obj.fillOpacity) * a;
          }
        } else if (act.kind === 'warp') {
          entry.visible = true;
          entry.opacity = 1;
          entry.drawProp = 1;
          entry.warpAlpha = a;
          if (entry.obj.kind === 'path') {
            entry.obj.points = applyPointwiseFunction(
              entry.obj.points,
              (p) => ({ x: p.x + Math.sin(p.y), y: p.y + Math.sin(p.x) }),
              a
            );
          }
        }
      }
    }

    // Draw all visible mobjects
    live.forEach((state, id) => {
      if (!state.visible || state.opacity <= 0.001) return;
      const m = state.obj;
      if (m.kind === 'grid') {
        const warpFn = (p: Vec2): Vec2 => ({
          x: p.x + Math.sin(p.y),
          y: p.y + Math.sin(p.x),
        });
        for (let x = -7; x <= 7; x++) {
          const pts = createLinePoints({ x, y: -4.5 }, { x, y: 4.5 }, 54);
          drawPolyline(
            rc,
            {
              id: `${id}-v-${x}`,
              points: state.warpAlpha > 0 ? applyPointwiseFunction(pts, warpFn, state.warpAlpha) : pts,
              closed: false,
              style: {
                strokeColor: x === 0 ? MANIM_COLORS.WHITE : m.strokeColor,
                strokeWidth: x === 0 ? m.strokeWidth * 1.3 : m.strokeWidth,
                strokeOpacity: (x === 0 ? 0.9 : 0.6) * state.opacity,
                fillColor: 'transparent',
                fillOpacity: 0,
              },
            },
            state.drawProp
          );
        }
        for (let y = -4; y <= 4; y++) {
          const pts = createLinePoints({ x: -7.5, y }, { x: 7.5, y }, 72);
          drawPolyline(
            rc,
            {
              id: `${id}-h-${y}`,
              points: state.warpAlpha > 0 ? applyPointwiseFunction(pts, warpFn, state.warpAlpha) : pts,
              closed: false,
              style: {
                strokeColor: y === 0 ? MANIM_COLORS.WHITE : m.strokeColor,
                strokeWidth: y === 0 ? m.strokeWidth * 1.3 : m.strokeWidth,
                strokeOpacity: (y === 0 ? 0.9 : 0.6) * state.opacity,
                fillColor: 'transparent',
                fillOpacity: 0,
              },
            },
            state.drawProp
          );
        }
      } else if (m.kind === 'path') {
        drawPolyline(
          rc,
          {
            id,
            points: m.points,
            closed: m.closed,
            style: {
              strokeColor: m.strokeColor,
              strokeWidth: m.strokeWidth,
              strokeOpacity: state.opacity,
              fillColor: m.fillColor,
              fillOpacity: m.fillOpacity * state.opacity,
            },
          },
          state.drawProp
        );
      } else if (m.kind === 'dot') {
        drawDot(rc, m.pos, m.radius ?? 0.12, m.fillColor, state.opacity);
      } else if (m.kind === 'text' && m.text) {
        drawTextElement(rc, {
          id,
          text: m.text,
          x: m.pos.x,
          y: m.pos.y,
          fontSize: m.fontSize ?? 48,
          color: m.fillColor,
          opacity: state.opacity,
          isMath: m.isMath,
          revealProgress: state.drawProp,
        });
      }
    });
  };

  return {
    name: sceneName,
    duration: totalDuration,
    backgroundColor,
    segments,
    errors,
    render,
  };
}
