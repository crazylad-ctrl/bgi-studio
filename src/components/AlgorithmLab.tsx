import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Download,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { ALGORITHM_CATALOG, executeAlgorithm, traceToCSV } from '../algorithms';
import type { AlgorithmCategory, AlgorithmId } from '../algorithms/types';

interface AlgorithmLabProps {
  onOpenInPlayground: (code: string, title: string) => void;
}

const CATEGORIES: AlgorithmCategory[] = [
  'Line Drawing',
  'Circle Drawing',
  'Ellipse Drawing',
  'Polygon Algorithms',
  'Clipping',
  '2D Transformations',
  '3D Graphics',
];

export const AlgorithmLab: React.FC<AlgorithmLabProps> = ({ onOpenInPlayground }) => {
  const [selectedId, setSelectedId] = useState<AlgorithmId>('midpoint-ellipse');
  const [paramValues, setParamValues] = useState<Record<string, number | string>>({});
  const [currentStep, setCurrentStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(320);
  const [activeTab, setActiveTab] = useState<'trace' | 'math' | 'pseudocode' | 'cpp'>('trace');

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const currentMeta = useMemo(
    () => ALGORITHM_CATALOG.find((a) => a.id === selectedId) ?? ALGORITHM_CATALOG[0],
    [selectedId],
  );

  // Initialize default params when algorithm changes
  useEffect(() => {
    const defaults: Record<string, number | string> = {};
    for (const p of currentMeta.params) {
      defaults[p.key] = p.defaultValue;
    }
    setParamValues(defaults);
    setCurrentStep(0);
    setPlaying(false);
  }, [currentMeta]);

  const trace = useMemo(
    () => executeAlgorithm(selectedId, paramValues),
    [selectedId, paramValues],
  );

  const clampedStep = Math.min(currentStep, Math.max(0, trace.steps.length - 1));
  const activeStepObj = trace.steps[clampedStep];

  // Playback timer
  useEffect(() => {
    if (!playing) return;
    if (clampedStep >= trace.steps.length - 1) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setCurrentStep((s) => Math.min(trace.steps.length - 1, s + 1));
    }, speedMs);
    return () => window.clearTimeout(id);
  }, [playing, clampedStep, trace.steps.length, speedMs]);

  // Render algorithm grid canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(300, parent.clientWidth);
    const height = Math.max(260, parent.clientHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#0f1218';
    ctx.fillRect(0, 0, width, height);

    const { minX, maxX, minY, maxY } = trace.gridBounds;
    const cols = Math.max(4, maxX - minX + 1);
    const rows = Math.max(4, maxY - minY + 1);
    const pad = 28;
    const cell = Math.min((width - pad * 2) / cols, (height - pad * 2) / rows);
    const gridW = cols * cell;
    const gridH = rows * cell;
    const offsetX = (width - gridW) / 2;
    const offsetY = (height - gridH) / 2;

    const toScreenX = (gx: number) => offsetX + (gx - minX + 0.5) * cell;
    const toScreenY = (gy: number) => offsetY + (maxY - gy + 0.5) * cell;

    // Grid cells
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= cols; c++) {
      const x = offsetX + c * cell;
      ctx.moveTo(x, offsetY);
      ctx.lineTo(x, offsetY + gridH);
    }
    for (let r = 0; r <= rows; r++) {
      const y = offsetY + r * cell;
      ctx.moveTo(offsetX, y);
      ctx.lineTo(offsetX + gridW, y);
    }
    ctx.stroke();

    // Axes at x=0 and y=0 if in bounds
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.25;
    if (minX <= 0 && maxX >= 0) {
      const zx = toScreenX(0);
      ctx.beginPath();
      ctx.moveTo(zx, offsetY);
      ctx.lineTo(zx, offsetY + gridH);
      ctx.stroke();
    }
    if (minY <= 0 && maxY >= 0) {
      const zy = toScreenY(0);
      ctx.beginPath();
      ctx.moveTo(offsetX, zy);
      ctx.lineTo(offsetX + gridW, zy);
      ctx.stroke();
    }

    // Axis ticks
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.font = '10px JetBrains Mono, monospace';
    const tickStep = cols > 24 ? 5 : cols > 14 ? 2 : 1;
    for (let gx = minX; gx <= maxX; gx += tickStep) {
      ctx.fillText(String(gx), toScreenX(gx) - 4, offsetY + gridH + 14);
    }
    for (let gy = minY; gy <= maxY; gy += tickStep) {
      ctx.fillText(String(gy), offsetX - 20, toScreenY(gy) + 3);
    }

    // Plot accumulated pixels up to clampedStep - 1
    for (let i = 0; i < clampedStep; i++) {
      const st = trace.steps[i];
      for (const px of st.pixels) {
        const sx = offsetX + (px.x - minX) * cell;
        const sy = offsetY + (maxY - px.y) * cell;
        ctx.fillStyle = px.color ?? 'rgba(56, 189, 248, 0.72)';
        ctx.fillRect(sx + 1, sy + 1, Math.max(2, cell - 2), Math.max(2, cell - 2));
      }
    }

    // Highlight current step pixels brightly
    if (activeStepObj) {
      for (const px of activeStepObj.pixels) {
        const sx = offsetX + (px.x - minX) * cell;
        const sy = offsetY + (maxY - px.y) * cell;
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(sx + 0.5, sy + 0.5, Math.max(2, cell - 1), Math.max(2, cell - 1));
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 0.5, sy + 0.5, Math.max(2, cell - 1), Math.max(2, cell - 1));
      }
    }

    // Draw base overlays and active step overlays
    const allOverlays = [...(trace.baseOverlays ?? []), ...(activeStepObj?.overlays ?? [])];
    for (const ov of allOverlays) {
      ctx.save();
      ctx.strokeStyle = ov.color;
      ctx.lineWidth = ov.kind === 'dashed-line' ? 1.5 : 2;
      if (ov.kind === 'dashed-line') ctx.setLineDash([5, 4]);

      if (ov.kind === 'rect' && ov.points.length >= 2) {
        const x1 = toScreenX(ov.points[0].x);
        const y1 = toScreenY(ov.points[0].y);
        const x2 = toScreenX(ov.points[1].x);
        const y2 = toScreenY(ov.points[1].y);
        ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      } else if (ov.points.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(toScreenX(ov.points[0].x), toScreenY(ov.points[0].y));
        for (let k = 1; k < ov.points.length; k++) {
          ctx.lineTo(toScreenX(ov.points[k].x), toScreenY(ov.points[k].y));
        }
        if (ov.kind === 'polygon' && ov.points.length >= 3) ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }, [trace, clampedStep, activeStepObj]);

  const handleExportCSV = () => {
    const csv = traceToCSV(trace);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trace.algorithmId}-trace.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full overflow-hidden bg-[var(--bg-app)]">
      {/* Left Algorithm Selector Sidebar */}
      <aside className="w-60 shrink-0 overflow-y-auto border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-hairline)] px-3 py-2.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Algorithm Library
          </h2>
        </div>
        <div className="p-2 space-y-3">
          {CATEGORIES.map((cat) => {
            const items = ALGORITHM_CATALOG.filter((a) => a.category === cat);
            if (items.length === 0) return null;
            return (
              <div key={cat}>
                <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {cat}
                </div>
                <div className="space-y-0.5">
                  {items.map((alg) => (
                    <button
                      key={alg.id}
                      type="button"
                      onClick={() => setSelectedId(alg.id)}
                      className={`w-full px-2 py-1.5 text-left text-[12px] transition-colors ${
                        selectedId === alg.id
                          ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)] border-l-2 border-[var(--accent)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {alg.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Visualizer + Trace Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header + Parameter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-4 py-2.5">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold text-[var(--text-primary)]">{trace.title}</h1>
              <span className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                {trace.category}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">{currentMeta.shortDesc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentMeta.params.map((p) => (
              <label key={p.key} className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <span className="font-mono">{p.label}:</span>
                {p.type === 'select' ? (
                  <select
                    value={String(paramValues[p.key] ?? p.defaultValue)}
                    onChange={(e) => {
                      setParamValues((prev) => ({ ...prev, [p.key]: e.target.value }));
                      setCurrentStep(0);
                    }}
                    className="h-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 text-[11px] text-[var(--text-primary)] outline-none"
                  >
                    {p.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min={p.min}
                    max={p.max}
                    step={p.step ?? 1}
                    value={Number(paramValues[p.key] ?? p.defaultValue)}
                    onChange={(e) => {
                      setParamValues((prev) => ({ ...prev, [p.key]: Number(e.target.value) }));
                      setCurrentStep(0);
                    }}
                    className="h-6 w-16 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 font-mono text-[11px] tabular-nums text-[var(--text-primary)] outline-none"
                  />
                )}
              </label>
            ))}

            <button
              type="button"
              onClick={() => onOpenInPlayground(trace.cppCode, `${trace.title}.cpp`)}
              className="inline-flex items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Code2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              Open C++ in Playground
            </button>
          </div>
        </div>

        {/* Split Content: Left Canvas + Playback, Right Trace Table & Theory */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* Canvas + Controls */}
          <div className="flex flex-col border-b border-[var(--border-hairline)] lg:col-span-6 lg:border-b-0 lg:border-r">
            {/* Initial Summary Metrics */}
            <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px] tabular-nums">
              {trace.initialSummary.map((item) => (
                <span key={item.label} className="text-[var(--text-secondary)]">
                  {item.label}: <strong className="text-[var(--text-primary)]">{item.value}</strong>
                </span>
              ))}
            </div>

            {/* Raster Canvas */}
            <div className="relative flex-1 min-h-[260px]">
              <canvas ref={canvasRef} className="block h-full w-full" />
            </div>

            {/* Step Explanation Callout */}
            <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono font-semibold text-[var(--accent)] tabular-nums">
                  Step {clampedStep} / {Math.max(0, trace.steps.length - 1)}
                  {activeStepObj?.decisionParam ? ` | ${activeStepObj.decisionParam}` : ''}
                </span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  Gold = active step, Blue = plotted
                </span>
              </div>
              <p className="mt-1 text-[12px] text-[var(--text-primary)]">
                {activeStepObj?.reason ?? 'No steps generated.'}
              </p>
            </div>

            {/* Playback Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-3 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Restart"
                  onClick={() => {
                    setPlaying(false);
                    setCurrentStep(0);
                  }}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Previous Step"
                  onClick={() => {
                    setPlaying(false);
                    setCurrentStep((s) => Math.max(0, s - 1));
                  }}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (clampedStep >= trace.steps.length - 1) setCurrentStep(0);
                    setPlaying((p) => !p);
                  }}
                  className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  title="Next Step"
                  onClick={() => {
                    setPlaying(false);
                    setCurrentStep((s) => Math.min(trace.steps.length - 1, s + 1));
                  }}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Fast-Forward to End"
                  onClick={() => {
                    setPlaying(false);
                    setCurrentStep(Math.max(0, trace.steps.length - 1));
                  }}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <FastForward className="h-3.5 w-3.5" />
                </button>
              </div>

              <label className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                <span>Speed</span>
                <input
                  type="range"
                  min={40}
                  max={900}
                  step={20}
                  value={940 - speedMs}
                  onChange={(e) => setSpeedMs(940 - Number(e.target.value))}
                  className="w-24 accent-[var(--accent)]"
                />
              </label>
            </div>
          </div>

          {/* Right Panel: Dynamic Trace Table + Math + Pseudocode + C++ */}
          <div className="flex flex-col overflow-hidden bg-[var(--bg-surface)] lg:col-span-6">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-3">
              <div className="flex items-center">
                {(['trace', 'math', 'pseudocode', 'cpp'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`border-b-2 px-3 py-2 text-[11px] font-medium uppercase tracking-wider transition-colors ${
                      activeTab === tab
                        ? 'border-[var(--accent)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab === 'trace'
                      ? `Trace Table (${trace.steps.length})`
                      : tab === 'math'
                        ? 'Math & Complexity'
                        : tab === 'pseudocode'
                          ? 'Pseudocode'
                          : 'C++ Code'}
                  </button>
                ))}
              </div>
              {activeTab === 'trace' && (
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="inline-flex items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <Download className="h-3 w-3" />
                  Export CSV
                </button>
              )}
            </div>

            <div className="flex-1 overflow-auto">
              {activeTab === 'trace' && (
                <div>
                  {trace.matrixDisplay && (
                    <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                      <div className="mb-1.5 font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                        {trace.matrixDisplay.title}
                      </div>
                      <div className="inline-grid grid-cols-3 gap-x-4 gap-y-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[12px] tabular-nums">
                        {trace.matrixDisplay.rows.flat().map((v, idx) => (
                          <span key={idx} className="text-right">
                            {v.toFixed(2)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <table className="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
                    <thead className="sticky top-0 bg-[var(--bg-panel-header)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="border-b border-[var(--border-hairline)] px-2.5 py-2">Step</th>
                        {trace.columns.map((c) => (
                          <th key={c.key} className="border-b border-[var(--border-hairline)] px-2.5 py-2">
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {trace.steps.map((st, idx) => {
                        const isActive = idx === clampedStep;
                        return (
                          <tr
                            key={st.step}
                            onClick={() => {
                              setPlaying(false);
                              setCurrentStep(idx);
                            }}
                            className={`cursor-pointer border-b border-[var(--border-hairline)] transition-colors ${
                              isActive
                                ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-semibold'
                                : idx < clampedStep
                                  ? 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            <td className="px-2.5 py-1.5">{st.step}</td>
                            {trace.columns.map((c) => (
                              <td key={c.key} className="px-2.5 py-1.5">
                                {st.values[c.key]}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'math' && (
                <div className="space-y-4 p-4 text-[13px]">
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Algorithm Explanation
                    </h3>
                    <p className="mt-1.5 text-[var(--text-primary)] leading-relaxed">{trace.explanation}</p>
                  </div>
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Mathematical Foundation
                    </h3>
                    <pre className="mt-1.5 whitespace-pre-wrap border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 font-mono text-[12px] text-[var(--text-primary)]">
                      {trace.mathFoundation}
                    </pre>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Time Complexity
                      </div>
                      <div className="mt-1 font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                        {trace.complexity.time}
                      </div>
                    </div>
                    <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Space Complexity
                      </div>
                      <div className="mt-1 font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                        {trace.complexity.space}
                      </div>
                    </div>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)]">{trace.complexity.notes}</p>
                </div>
              )}

              {activeTab === 'pseudocode' && (
                <div className="p-4">
                  <pre className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
                    {trace.pseudocode}
                  </pre>
                </div>
              )}

              {activeTab === 'cpp' && (
                <div className="p-4">
                  <pre className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
                    {trace.cppCode}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
