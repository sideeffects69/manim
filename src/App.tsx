import { useCallback, useMemo, useRef, useState } from 'react';
import { Code2, SlidersHorizontal } from 'lucide-react';
import { ColorPaletteView } from './components/ColorPaletteView';
import { ManimCanvasStage, ManimCanvasStageHandle } from './components/ManimCanvasStage';
import { RateCurvesView } from './components/RateCurvesView';
import { ScriptEditorPanel } from './components/ScriptEditorPanel';
import { MANIM_COLORS } from './engine/colors';
import { RATE_FUNCTION_CATALOG, RateFunctionName } from './engine/rateFunctions';
import { RenderContext } from './engine/renderer';
import { BUILTIN_SCENES, SceneParams } from './engine/scenes';
import { compileManimScript, DEFAULT_CUSTOM_SCRIPT } from './engine/scriptRunner';

type NavTab = 'scenes' | 'script' | 'rates' | 'colors';

const STAGE_BACKGROUNDS = [
  { label: 'Pitch Black', hex: '#000000' },
  { label: 'Deep Navy', hex: '#0C2D48' },
  { label: 'Graphite', hex: '#141821' },
  { label: 'Chalkboard', hex: '#132620' },
];

const QUICK_COLORS = [
  MANIM_COLORS.WHITE,
  MANIM_COLORS.BLUE,
  MANIM_COLORS.TEAL,
  MANIM_COLORS.GREEN,
  MANIM_COLORS.YELLOW,
  MANIM_COLORS.GOLD,
  MANIM_COLORS.RED,
  MANIM_COLORS.PINK,
  MANIM_COLORS.PURPLE,
];

export function App() {
  const stageRef = useRef<ManimCanvasStageHandle | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('scenes');
  const [selectedSceneId, setSelectedSceneId] = useState<string>(BUILTIN_SCENES[0].id);
  const [showGrid, setShowGrid] = useState(false);
  const [bgOverride, setBgOverride] = useState<string | undefined>(undefined);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [rightDeckTab, setRightDeckTab] = useState<'controls' | 'source'>('controls');

  // Per-scene tunable parameters initialized from defaults
  const [paramsByScene, setParamsByScene] = useState<Record<string, SceneParams>>(() => {
    const initial: Record<string, SceneParams> = {};
    for (const s of BUILTIN_SCENES) {
      initial[s.id] = { ...s.defaultParams };
    }
    return initial;
  });

  // Live Script Editor state
  const [scriptDraft, setScriptDraft] = useState(DEFAULT_CUSTOM_SCRIPT);
  const [compiledSource, setCompiledSource] = useState(DEFAULT_CUSTOM_SCRIPT);

  const compiledScript = useMemo(() => compileManimScript(compiledSource), [compiledSource]);

  const activeScene = useMemo(
    () => BUILTIN_SCENES.find((s) => s.id === selectedSceneId) ?? BUILTIN_SCENES[0],
    [selectedSceneId]
  );

  const activeParams = paramsByScene[activeScene.id] ?? activeScene.defaultParams;

  const updateActiveParams = useCallback(
    (patch: Partial<SceneParams>) => {
      setParamsByScene((prev) => ({
        ...prev,
        [activeScene.id]: {
          ...(prev[activeScene.id] ?? activeScene.defaultParams),
          ...patch,
        },
      }));
    },
    [activeScene]
  );

  const handleSelectScene = (id: string) => {
    setSelectedSceneId(id);
    setBgOverride(undefined);
    setResetTrigger((n) => n + 1);
  };

  const handleRunScript = () => {
    setCompiledSource(scriptDraft);
    setResetTrigger((n) => n + 1);
  };

  const handleApplyRateFunc = (fn: RateFunctionName) => {
    updateActiveParams({ rateFunc: fn });
    setActiveTab('scenes');
    setResetTrigger((n) => n + 1);
  };

  const handleSelectPrimaryColor = (hex: string) => {
    updateActiveParams({ primaryColor: hex });
  };

  const handleExportFrame = () => {
    if (activeTab === 'rates' || activeTab === 'colors') {
      setActiveTab('scenes');
      return;
    }
    const name = activeTab === 'script' ? compiledScript.name : activeScene.name;
    stageRef.current?.exportFramePng(name);
  };

  const renderBuiltinFrame = useCallback(
    (rc: RenderContext, time: number) => {
      activeScene.render(rc, time, activeParams, bgOverride);
    },
    [activeScene, activeParams, bgOverride]
  );

  const renderCustomFrame = useCallback(
    (rc: RenderContext, time: number) => {
      compiledScript.render(rc, time, bgOverride);
    },
    [compiledScript, bgOverride]
  );

  const effectiveBg =
    bgOverride ?? (activeTab === 'script' ? compiledScript.backgroundColor : activeScene.defaultBackground);

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0F19] text-slate-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0B0F19]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('scenes')}
            className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#58C4DD]"
          >
            Manim Studio
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav aria-label="Primary navigation" className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                { id: 'scenes', label: 'Scenes' },
                { id: 'script', label: 'Script Editor' },
                { id: 'rates', label: 'Rate Curves' },
                { id: 'colors', label: 'Color Space' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#58C4DD] ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#58C4DD]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportFrame}
              className="rounded-lg bg-[#58C4DD] px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-[#9CDCEB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#58C4DD] whitespace-nowrap shrink-0"
            >
              Export Frame
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        {activeTab === 'scenes' && (
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
            {/* Left Zone (67%): Interactive Stage & Timeline */}
            <section className="flex flex-col gap-5 lg:col-span-8">
              <ManimCanvasStage
                ref={stageRef}
                sceneTitle={activeScene.name}
                sourceLabel={activeScene.sourceFile}
                duration={activeScene.duration}
                segments={activeScene.segments}
                renderFrame={renderBuiltinFrame}
                showGrid={showGrid}
                onToggleGrid={() => setShowGrid((g) => !g)}
                resetTrigger={resetTrigger}
              />

              {/* Compact Scene Concept Summary */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-4">
                <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
                  {activeScene.summary}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setScriptDraft(activeScene.pythonCode);
                    setActiveTab('script');
                  }}
                  className="text-xs font-medium text-[#58C4DD] hover:text-[#9CDCEB] whitespace-nowrap shrink-0"
                >
                  Open in Script Editor →
                </button>
              </div>
            </section>

            {/* Right Zone (33%): Scene Selector & Control Deck */}
            <aside className="flex flex-col gap-5 lg:col-span-4">
              {/* Example Scenes List */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="text-sm font-semibold text-slate-100">Example Scenes</h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {BUILTIN_SCENES.length} scenes
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  {BUILTIN_SCENES.map((scene) => {
                    const isSelected = scene.id === activeScene.id;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => handleSelectScene(scene.id)}
                        className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#58C4DD] ${
                          isSelected
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-mono text-xs font-medium">
                            {scene.name}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">
                            {scene.sourceFile}
                          </div>
                        </div>
                        <span className="ml-3 font-mono text-xs tabular-nums text-slate-400 shrink-0">
                          {scene.duration.toFixed(1)}s
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Parameters / Source Deck */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="mb-4 flex items-center gap-1 rounded-lg bg-slate-950 p-1">
                  <button
                    type="button"
                    onClick={() => setRightDeckTab('controls')}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      rightDeckTab === 'controls'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Parameters</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightDeckTab('source')}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      rightDeckTab === 'source'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Python Source</span>
                  </button>
                </div>

                {rightDeckTab === 'controls' ? (
                  <div className="flex flex-col gap-5">
                    {/* Rate Function Selector */}
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="rate-func-select"
                        className="flex items-center justify-between text-xs font-medium text-slate-300"
                      >
                        <span>Rate Function</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {activeParams.rateFunc}
                        </span>
                      </label>
                      <select
                        id="rate-func-select"
                        value={activeParams.rateFunc}
                        onChange={(e) =>
                          updateActiveParams({ rateFunc: e.target.value as RateFunctionName })
                        }
                        className="h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-slate-100 focus:border-[#58C4DD] focus:outline-none"
                      >
                        {RATE_FUNCTION_CATALOG.map((rf) => (
                          <option key={rf.id} value={rf.id}>
                            {rf.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Scene-Specific Slider */}
                    {activeScene.amplitudeLabel && (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-300">
                            {activeScene.amplitudeLabel}
                          </span>
                          <span className="font-mono tabular-nums text-[#58C4DD]">
                            {activeParams.amplitude.toFixed(
                              (activeScene.amplitudeStep ?? 0.1) >= 1 ? 0 : 1
                            )}
                            {activeScene.amplitudeUnit ?? ''}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={activeScene.amplitudeMin ?? 0.5}
                          max={activeScene.amplitudeMax ?? 2.5}
                          step={activeScene.amplitudeStep ?? 0.1}
                          value={activeParams.amplitude}
                          onChange={(e) =>
                            updateActiveParams({ amplitude: parseFloat(e.target.value) })
                          }
                          aria-label={activeScene.amplitudeLabel}
                          className="manim-slider w-full"
                        />
                      </div>
                    )}

                    {/* Stroke Width Slider */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-300">Stroke Width</span>
                        <span className="font-mono tabular-nums text-[#58C4DD]">
                          {activeParams.strokeWidth.toFixed(1)} pt
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={0.5}
                        value={activeParams.strokeWidth}
                        onChange={(e) =>
                          updateActiveParams({ strokeWidth: parseFloat(e.target.value) })
                        }
                        aria-label="Stroke width in points"
                        className="manim-slider w-full"
                      />
                    </div>

                    {/* Primary Color Swatches */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-300">Primary Mobject Color</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {activeParams.primaryColor}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_COLORS.map((hex) => {
                          const selected =
                            activeParams.primaryColor.toUpperCase() === hex.toUpperCase();
                          return (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Select color ${hex}`}
                              onClick={() => updateActiveParams({ primaryColor: hex })}
                              className={`h-7 w-7 rounded-md border transition-transform ${
                                selected
                                  ? 'scale-110 border-white ring-2 ring-[#58C4DD]'
                                  : 'border-white/15 hover:scale-105'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Stage Background */}
                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-medium text-slate-300">Stage Background</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {STAGE_BACKGROUNDS.map((bg) => {
                          const isCurrent = effectiveBg.toUpperCase() === bg.hex.toUpperCase();
                          return (
                            <button
                              key={bg.hex}
                              type="button"
                              onClick={() => setBgOverride(bg.hex)}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                                isCurrent
                                  ? 'border-[#58C4DD] bg-slate-800 text-white'
                                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                              }`}
                            >
                              <span
                                className="h-3.5 w-3.5 rounded-sm border border-white/20 shrink-0"
                                style={{ backgroundColor: bg.hex }}
                              />
                              <span className="truncate">{bg.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <pre className="max-h-[380px] overflow-auto rounded-lg border border-slate-800 bg-[#070A12] p-3.5 font-mono text-xs leading-relaxed text-slate-300">
                    <code>{activeScene.pythonCode}</code>
                  </pre>
                )}
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'script' && (
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
            <section className="lg:col-span-7">
              <ManimCanvasStage
                ref={stageRef}
                sceneTitle={compiledScript.name}
                sourceLabel="Live Script Compiler"
                duration={compiledScript.duration}
                segments={compiledScript.segments}
                renderFrame={renderCustomFrame}
                showGrid={showGrid}
                onToggleGrid={() => setShowGrid((g) => !g)}
                resetTrigger={resetTrigger}
              />
            </section>
            <aside className="lg:col-span-5">
              <ScriptEditorPanel
                code={scriptDraft}
                onChangeCode={setScriptDraft}
                onRunScript={handleRunScript}
                errors={compiledScript.errors}
              />
            </aside>
          </div>
        )}

        {activeTab === 'rates' && (
          <RateCurvesView
            selectedRateFunc={activeParams.rateFunc}
            onApplyRateFunc={handleApplyRateFunc}
          />
        )}

        {activeTab === 'colors' && (
          <ColorPaletteView
            activeColor={activeParams.primaryColor}
            onSelectPrimaryColor={handleSelectPrimaryColor}
          />
        )}
      </main>
    </div>
  );
}

export default App;
