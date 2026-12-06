import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Grid3X3,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { canvasToManim, Vec2 } from '../engine/geometry';
import { createRenderContext, drawCoordinateOverlay, RenderContext } from '../engine/renderer';
import { SceneSegment } from '../engine/scenes';

export interface ManimCanvasStageHandle {
  exportFramePng: (filename: string) => void;
}

interface ManimCanvasStageProps {
  sceneTitle: string;
  sourceLabel: string;
  duration: number;
  segments: SceneSegment[];
  renderFrame: (rc: RenderContext, time: number) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  resetTrigger: number;
}

const SPEEDS = [0.5, 1, 1.5, 2] as const;

export const ManimCanvasStage = React.forwardRef<ManimCanvasStageHandle, ManimCanvasStageProps>(
  function ManimCanvasStage(
    {
      sceneTitle,
      sourceLabel,
      duration,
      segments,
      renderFrame,
      showGrid,
      onToggleGrid,
      resetTrigger,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [isPlaying, setIsPlaying] = useState(true);
    const [loop, setLoop] = useState(true);
    const [speed, setSpeed] = useState<number>(1);
    const [currentTime, setCurrentTime] = useState(0);
    const [hoverCoord, setHoverCoord] = useState<Vec2 | null>(null);

    const timeRef = useRef(0);
    const playingRef = useRef(true);
    const loopRef = useRef(true);
    const speedRef = useRef(1);
    const renderFrameRef = useRef(renderFrame);
    const showGridRef = useRef(showGrid);
    const durationRef = useRef(duration);

    renderFrameRef.current = renderFrame;
    showGridRef.current = showGrid;
    durationRef.current = duration;
    playingRef.current = isPlaying;
    loopRef.current = loop;
    speedRef.current = speed;

    const paintAt = useCallback((t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rc = createRenderContext(ctx, canvas.width, canvas.height);
      renderFrameRef.current(rc, t);
      if (showGridRef.current) {
        drawCoordinateOverlay(rc);
      }
    }, []);

    // Reset playback when scene or compiled script changes
    useEffect(() => {
      timeRef.current = 0;
      setCurrentTime(0);
      setIsPlaying(true);
      paintAt(0);
    }, [resetTrigger, paintAt]);

    // Repaint immediately when paused and props change
    useEffect(() => {
      paintAt(timeRef.current);
    }, [renderFrame, showGrid, paintAt]);

    // 60fps animation loop
    useEffect(() => {
      let rafId = 0;
      let lastTs: number | null = null;

      const tick = (ts: number) => {
        if (lastTs === null) {
          lastTs = ts;
        }
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;

        if (playingRef.current) {
          let next = timeRef.current + dt * speedRef.current;
          const dur = durationRef.current;
          if (next >= dur) {
            if (loopRef.current) {
              next = next % dur;
            } else {
              next = dur;
              playingRef.current = false;
              setIsPlaying(false);
            }
          }
          timeRef.current = next;
          setCurrentTime(next);
          paintAt(next);
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }, [paintAt]);

    useImperativeHandle(ref, () => ({
      exportFramePng: (filename: string) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = `${filename.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      },
    }));

    const seekTo = (t: number) => {
      const clamped = Math.max(0, Math.min(duration, t));
      timeRef.current = clamped;
      setCurrentTime(clamped);
      paintAt(clamped);
    };

    const handleStep = (delta: number) => {
      setIsPlaying(false);
      seekTo(timeRef.current + delta);
    };

    const handleReset = () => {
      seekTo(0);
      setIsPlaying(true);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
      setHoverCoord(canvasToManim(px, py, canvas.width, canvas.height));
    };

    const activeSegment =
      segments.find((seg) => currentTime >= seg.start && currentTime <= seg.end) ??
      segments[segments.length - 1];

    return (
      <div className="flex flex-col gap-4">
        {/* Stage Header Metadata */}
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">
              {sceneTitle}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>{sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">1280×720</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{duration.toFixed(1)}s</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            {hoverCoord ? (
              <span className="font-mono tabular-nums text-slate-300">
                x: {hoverCoord.x >= 0 ? '+' : ''}
                {hoverCoord.x.toFixed(2)} · y: {hoverCoord.y >= 0 ? '+' : ''}
                {hoverCoord.y.toFixed(2)}
              </span>
            ) : (
              <span className="font-mono text-slate-500">Manim frame 14.22 × 8.00</span>
            )}
          </div>
        </div>

        {/* 16:9 Canvas Viewport */}
        <div className="relative w-full overflow-hidden rounded-xl border border-slate-800 bg-black">
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverCoord(null)}
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={`Manim animation viewport for ${sceneTitle}`}
            className="block aspect-video w-full cursor-pointer"
          />
        </div>

        {/* Playback Transport & Segment Timeline */}
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          {/* Interactive Scrubber */}
          <div className="mb-3 flex flex-col gap-2">
            <input
              type="range"
              min={0}
              max={duration}
              step={0.01}
              value={currentTime}
              onChange={(e) => {
                setIsPlaying(false);
                seekTo(parseFloat(e.target.value));
              }}
              aria-label="Scene timeline scrubber"
              className="manim-slider w-full"
            />

            {/* Segment Markers */}
            {segments.length > 0 && (
              <div className="flex w-full gap-1">
                {segments.map((seg, idx) => {
                  const widthPct = Math.max(4, ((seg.end - seg.start) / duration) * 100);
                  const isActive =
                    currentTime >= seg.start &&
                    (currentTime < seg.end || (idx === segments.length - 1 && currentTime <= seg.end));
                  return (
                    <button
                      key={`${seg.label}-${idx}`}
                      type="button"
                      onClick={() => seekTo(seg.start + 0.001)}
                      style={{ width: `${widthPct}%` }}
                      title={`${seg.label} (${seg.start.toFixed(1)}s–${seg.end.toFixed(1)}s)`}
                      className={`h-1.5 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#58C4DD] ${
                        isActive
                          ? 'bg-[#58C4DD]'
                          : seg.kind === 'wait'
                            ? 'bg-slate-700/70 hover:bg-slate-600'
                            : 'bg-slate-600 hover:bg-slate-500'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#58C4DD] px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#9CDCEB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#58C4DD] whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleStep(-0.25)}
                aria-label="Step backward 0.25 seconds"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-[#58C4DD]"
              >
                <SkipBack className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => handleStep(0.25)}
                aria-label="Step forward 0.25 seconds"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-[#58C4DD]"
              >
                <SkipForward className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleReset}
                aria-label="Restart scene"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-[#58C4DD]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <span className="ml-2 font-mono text-sm tabular-nums text-slate-200 whitespace-nowrap">
                {currentTime.toFixed(2)}s{' '}
                <span className="text-slate-500">/ {duration.toFixed(2)}s</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeSegment && (
                <span className="hidden max-w-[220px] truncate font-mono text-xs text-slate-400 xl:inline">
                  {activeSegment.label}
                </span>
              )}

              <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                      speed === s
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setLoop((l) => !l)}
                aria-pressed={loop}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  loop
                    ? 'border-[#58C4DD]/50 bg-[#58C4DD]/10 text-[#9CDCEB]'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>Loop</span>
              </button>

              <button
                type="button"
                onClick={onToggleGrid}
                aria-pressed={showGrid}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  showGrid
                    ? 'border-[#58C4DD]/50 bg-[#58C4DD]/10 text-[#9CDCEB]'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                <span>Axes</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
