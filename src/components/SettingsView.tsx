import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { CanvasResolution } from '../bgi/types';

interface SettingsViewProps {
  theme: 'dark' | 'light';
  onThemeChange: (t: 'dark' | 'light') => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  resolution: CanvasResolution;
  onResolutionChange: (res: CanvasResolution) => void;
  maxSteps: number;
  onMaxStepsChange: (steps: number) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onThemeChange,
  fontSize,
  onFontSizeChange,
  resolution,
  onResolutionChange,
  maxSteps,
  onMaxStepsChange,
}) => {
  return (
    <div className="h-full overflow-y-auto bg-[var(--bg-surface)] p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="border-b border-[var(--border-hairline)] pb-3">
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Workspace Settings</h1>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Configure editor appearance, default BGI display resolution, and execution safety limits.
          </p>
        </div>

        {/* Appearance */}
        <section className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Appearance
          </h2>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[13px] font-medium text-[var(--text-primary)]">Color Theme</div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                Switch between Obsidian Dark and Warm Alabaster Light themes.
              </div>
            </div>
            <div className="inline-flex border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => onThemeChange('dark')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-[12px] ${
                  theme === 'dark'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-medium'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => onThemeChange('light')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-[12px] ${
                  theme === 'light'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-medium'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
            <div>
              <div className="text-[13px] font-medium text-[var(--text-primary)]">Editor Font Size</div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                JetBrains Mono size in pixels ({fontSize}px).
              </div>
            </div>
            <input
              type="range"
              min={11}
              max={20}
              value={fontSize}
              onChange={(e) => onFontSizeChange(Number(e.target.value))}
              className="w-36 accent-[var(--accent)]"
            />
          </div>
        </section>

        {/* BGI Graphics & Runtime */}
        <section className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            BGI Runtime & Safety Limits
          </h2>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-[var(--accent)]" />
              <div>
                <div className="text-[13px] font-medium text-[var(--text-primary)]">Default Resolution</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Framebuffer dimensions initialized by initgraph().
                </div>
              </div>
            </div>
            <select
              value={resolution}
              onChange={(e) => onResolutionChange(e.target.value as CanvasResolution)}
              className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[12px] text-[var(--text-primary)]"
            >
              <option value="640x480">640 x 480 (VGA)</option>
              <option value="800x600">800 x 600 (SVGA)</option>
              <option value="1024x768">1024 x 768 (XGA)</option>
            </select>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
            <div>
              <div className="text-[13px] font-medium text-[var(--text-primary)]">
                Infinite Loop Step Guard
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                Maximum AST execution steps before halting runaway loops.
              </div>
            </div>
            <select
              value={maxSteps}
              onChange={(e) => onMaxStepsChange(Number(e.target.value))}
              className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[12px] text-[var(--text-primary)]"
            >
              <option value={400000}>400,000 steps</option>
              <option value={1000000}>1,000,000 steps</option>
              <option value={5000000}>5,000,000 steps (Default)</option>
              <option value={10000000}>10,000,000 steps</option>
            </select>
          </div>
        </section>

        {/* Execution Architecture Transparency */}
        <section className="space-y-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            C++ Execution Model
          </h2>
          <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
            BGI Studio executes C++ graphics programs in-browser using a real deterministic C++ preprocessor,
            lexer, recursive-descent AST parser, and step-bounded interpreter directly wired to the pixel-buffer
            BGIEngine. No code is sent to a remote server or executed on the host OS. An Emscripten-ready{' '}
            <code className="font-mono text-[var(--text-primary)]">wasm/graphics.h</code> header is included in
            the repository for optional Clang/LLVM WebAssembly compilation of arbitrary C++17 STL programs.
          </p>
        </section>
      </div>
    </div>
  );
};
