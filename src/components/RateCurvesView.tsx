import React, { useEffect, useState } from 'react';
import { Check, Pause, Play } from 'lucide-react';
import {
  RATE_FUNCTION_CATALOG,
  RateFunctionInfo,
  RateFunctionName,
} from '../engine/rateFunctions';

interface RateCurvesViewProps {
  selectedRateFunc: RateFunctionName;
  onApplyRateFunc: (fn: RateFunctionName) => void;
}

const CATEGORIES: ('All' | RateFunctionInfo['category'])[] = [
  'All',
  'Core',
  'Oscillating',
  'Standard Easing',
];

function buildCurvePath(fn: (t: number) => number, w: number, h: number, pad: number): string {
  const steps = 60;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const val = fn(t);
    const x = pad + t * (w - 2 * pad);
    // Allow slight overshoot headroom (-0.3 to 1.3 mapped into vertical range)
    const yNorm = (val + 0.25) / 1.5;
    const y = h - pad - yNorm * (h - 2 * pad);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

export const RateCurvesView: React.FC<RateCurvesViewProps> = ({
  selectedRateFunc,
  onApplyRateFunc,
}) => {
  const [category, setCategory] = useState<'All' | RateFunctionInfo['category']>('All');
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(0);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last: number | null = null;
    const tick = (ts: number) => {
      if (last === null) last = ts;
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      setT((prev) => (prev + dt * 0.45) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const filtered =
    category === 'All'
      ? RATE_FUNCTION_CATALOG
      : RATE_FUNCTION_CATALOG.filter((item) => item.category === category);

  const w = 220;
  const h = 116;
  const pad = 16;
  const yZero = h - pad - (0.25 / 1.5) * (h - 2 * pad);
  const yOne = h - pad - (1.25 / 1.5) * (h - 2 * pad);

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
            Manim Rate Functions
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Interactive speed curves ported from manim/utils/rate_functions.py. Select any curve to apply it to the active scene.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#111827] p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 whitespace-nowrap shrink-0"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{playing ? 'Pause Sweep' : 'Play Sweep'}</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs tabular-nums text-slate-400">
              t = {t.toFixed(2)}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={t}
              onChange={(e) => {
                setPlaying(false);
                setT(parseFloat(e.target.value));
              }}
              aria-label="Global normalized time t"
              className="manim-slider w-28"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((item) => {
          const val = item.fn(t);
          const cx = pad + t * (w - 2 * pad);
          const cy = h - pad - ((val + 0.25) / 1.5) * (h - 2 * pad);
          const isSelected = selectedRateFunc === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onApplyRateFunc(item.id)}
              className={`group flex flex-col gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#58C4DD] ${
                isSelected
                  ? 'border-[#58C4DD] bg-[#111827]'
                  : 'border-slate-800 bg-[#111827]/70 hover:border-slate-700 hover:bg-[#111827]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-sm font-medium text-slate-100">
                  {item.label}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#58C4DD]">
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1">
                      <Check className="h-3 w-3" /> Active
                    </span>
                  ) : (
                    `f(t) = ${val.toFixed(2)}`
                  )}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${w} ${h}`}
                className="w-full rounded-lg bg-[#070A12]"
                aria-hidden="true"
              >
                <line
                  x1={pad}
                  y1={yZero}
                  x2={w - pad}
                  y2={yZero}
                  stroke="#1E293B"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <line
                  x1={pad}
                  y1={yOne}
                  x2={w - pad}
                  y2={yOne}
                  stroke="#1E293B"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <path
                  d={buildCurvePath(item.fn, w, h, pad)}
                  fill="none"
                  stroke={isSelected ? '#58C4DD' : '#F7D96F'}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx={cx} cy={cy} r="4.5" fill="#FFFFFF" stroke="#0B0F19" strokeWidth="1.5" />
              </svg>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">{item.description}</span>
                <span className="text-[11px] text-slate-500">{item.category}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
