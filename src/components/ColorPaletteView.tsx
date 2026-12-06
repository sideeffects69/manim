import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { MANIM_COLOR_FAMILIES, MANIM_SPECIAL_COLORS } from '../engine/colors';

interface ColorPaletteViewProps {
  activeColor: string;
  onSelectPrimaryColor: (hex: string) => void;
}

export const ColorPaletteView: React.FC<ColorPaletteViewProps> = ({
  activeColor,
  onSelectPrimaryColor,
}) => {
  const [copiedName, setCopiedName] = useState<string | null>(null);

  const handleCopyAndSelect = (name: string, hex: string) => {
    onSelectPrimaryColor(hex);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(name).catch(() => {});
    }
    setCopiedName(name);
    window.setTimeout(() => {
      setCopiedName((curr) => (curr === name ? null : curr));
    }, 1600);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-8 px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
            Manim Default Color Space
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Complete palette from manim/utils/color/manim_colors.py. Click any swatch to copy its constant name and set it as the active scene color.
          </p>
        </div>
        {copiedName && (
          <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[#83C167]">
            <Check className="h-3.5 w-3.5" />
            <span>Copied {copiedName} and applied to active scene</span>
          </div>
        )}
      </div>

      {/* A-E Graded Families */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {MANIM_COLOR_FAMILIES.map((group) => (
          <div
            key={group.family}
            className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-[#111827] p-4"
          >
            <h2 className="text-sm font-semibold text-slate-200">{group.family}</h2>
            <div className="flex flex-col gap-1.5">
              {group.shades.map((swatch) => {
                const isActive = activeColor.toUpperCase() === swatch.hex.toUpperCase();
                return (
                  <button
                    key={swatch.name}
                    type="button"
                    onClick={() => handleCopyAndSelect(swatch.name, swatch.hex)}
                    className={`group flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                      isActive
                        ? 'border-[#58C4DD] bg-slate-900'
                        : 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-5 w-8 rounded border border-white/10 shrink-0"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="font-mono text-xs font-medium text-slate-200">
                        {swatch.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-400">
                      <span>{swatch.hex}</span>
                      <Copy className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Special & Manim Community Logo Colors */}
      <div className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-slate-200">
          Accent, Neutral &amp; Manim Logo Constants
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {MANIM_SPECIAL_COLORS.map((swatch) => {
            const isActive = activeColor.toUpperCase() === swatch.hex.toUpperCase();
            return (
              <button
                key={swatch.name}
                type="button"
                onClick={() => handleCopyAndSelect(swatch.name, swatch.hex)}
                className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition-colors ${
                  isActive
                    ? 'border-[#58C4DD] bg-[#111827]'
                    : 'border-slate-800 bg-[#111827]/70 hover:border-slate-700'
                }`}
              >
                <span
                  className="h-10 w-full rounded-md border border-white/10"
                  style={{ backgroundColor: swatch.hex }}
                />
                <div className="flex flex-col">
                  <span className="font-mono text-xs font-medium text-slate-100 truncate">
                    {swatch.name}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {swatch.hex}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
