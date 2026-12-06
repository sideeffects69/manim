import React from 'react';
import { AlertCircle, Play, RotateCcw } from 'lucide-react';
import { SCRIPT_TEMPLATES } from '../engine/scriptRunner';

interface ScriptEditorPanelProps {
  code: string;
  onChangeCode: (code: string) => void;
  onRunScript: () => void;
  errors: string[];
}

export const ScriptEditorPanel: React.FC<ScriptEditorPanelProps> = ({
  code,
  onChangeCode,
  onRunScript,
  errors,
}) => {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-[#111827] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Manim Scene Script</h2>
          <p className="text-xs text-slate-400">
            Edit Python-style Manim code and render live in the browser.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeCode(SCRIPT_TEMPLATES[0].code)}
            title="Reset to default template"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onRunScript}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#58C4DD] px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-[#9CDCEB] whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Render Scene</span>
          </button>
        </div>
      </div>

      {/* Starter Templates */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-slate-500">Templates:</span>
        {SCRIPT_TEMPLATES.map((tpl) => (
          <button
            key={tpl.name}
            type="button"
            onClick={() => onChangeCode(tpl.code)}
            className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs text-slate-300 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
          >
            {tpl.name}
          </button>
        ))}
      </div>

      <textarea
        value={code}
        onChange={(e) => onChangeCode(e.target.value)}
        spellCheck={false}
        rows={17}
        aria-label="Manim Python scene editor"
        className="code-editor w-full resize-y rounded-lg border border-slate-800 bg-[#070A12] p-3.5 text-xs leading-relaxed text-slate-200 focus:border-[#58C4DD] focus:outline-none"
      />

      {errors.length > 0 && (
        <div
          role="alert"
          className="flex flex-col gap-1 rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200"
        >
          <div className="flex items-center gap-1.5 font-medium text-red-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Script Diagnostics ({errors.length})</span>
          </div>
          {errors.map((err, i) => (
            <div key={i} className="font-mono text-[11px] text-red-200/90">
              {err}
            </div>
          ))}
        </div>
      )}

      {/* Compact Supported API Summary */}
      <div className="border-t border-slate-800 pt-3 text-xs text-slate-400">
        <div className="font-medium text-slate-300">Supported API Subset</div>
        <div className="mt-1.5 flex flex-col gap-1 font-mono text-[11px] leading-relaxed text-slate-400">
          <span>
            Mobjects: Circle, Square, Rectangle, Ellipse, Triangle, RegularPolygon, Star, Line,
            Dot, FunctionGraph, NumberPlane, Text, MathTex
          </span>
          <span>
            Animations: Create, Write, FadeIn, FadeOut, Transform, Rotate, ApplyPointwiseFunction,
            self.wait
          </span>
        </div>
      </div>
    </div>
  );
};
