import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Code2, Search, XCircle } from 'lucide-react';
import { BGI_COLORS, DEFAULT_BGI_PALETTE, rgbToHex } from '../bgi/constants';
import type { CompatibilityStatus } from '../bgi/types';
import { BGI_API_DOCS } from '../data/docs';

interface DocsViewProps {
  onOpenInPlayground: (code: string, title: string) => void;
}

const StatusBadge: React.FC<{ status: CompatibilityStatus }> = ({ status }) => {
  if (status === 'implemented') {
    return (
      <span className="inline-flex items-center gap-1 border border-[var(--status-ok)]/40 bg-[var(--status-ok)]/10 px-2 py-0.5 font-mono text-[10px] text-[var(--status-ok)]">
        <CheckCircle2 className="h-3 w-3" />
        Implemented
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1 border border-[var(--status-warn)]/40 bg-[var(--status-warn)]/10 px-2 py-0.5 font-mono text-[10px] text-[var(--status-warn)]">
        <Clock className="h-3 w-3" />
        Partial
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 border border-[var(--status-err)]/40 bg-[var(--status-err)]/10 px-2 py-0.5 font-mono text-[10px] text-[var(--status-err)]">
      <XCircle className="h-3 w-3" />
      Not Implemented
    </span>
  );
};

export const DocsView: React.FC<DocsViewProps> = ({ onOpenInPlayground }) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'api' | 'matrix' | 'constants'>('api');
  const [selectedName, setSelectedName] = useState(BGI_API_DOCS[0].name);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BGI_API_DOCS;
    return BGI_API_DOCS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q),
    );
  }, [query]);

  const activeDoc = BGI_API_DOCS.find((d) => d.name === selectedName) ?? filtered[0] ?? BGI_API_DOCS[0];

  const wrapRunnable = (snippet: string) => {
    if (snippet.includes('main(')) return snippet;
    return `#include <graphics.h>\n#include <stdio.h>\n#include <conio.h>\n\nint main() {\n    int gd = DETECT, gm;\n    initgraph(&gd, &gm, "");\n\n    ${snippet.replace(/\n/g, '\n    ')}\n\n    getch();\n    closegraph();\n    return 0;\n}\n`;
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--bg-app)]">
      {/* Top Sub-Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-4 py-2">
        <div className="flex items-center gap-1">
          {([
            ['api', 'Graphics.h Reference'],
            ['matrix', 'Compatibility Matrix'],
            ['constants', 'Constants & Colors'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-[12px] font-medium transition-colors ${
                tab === id
                  ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1">
          <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter functions..."
            className="w-52 bg-transparent text-[12px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      {tab === 'api' && (
        <div className="flex flex-1 overflow-hidden">
          <aside className="w-72 shrink-0 overflow-y-auto border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
            {filtered.map((d) => (
              <button
                key={d.name}
                type="button"
                onClick={() => setSelectedName(d.name)}
                className={`w-full px-3 py-2.5 text-left transition-colors ${
                  activeDoc.name === d.name
                    ? 'bg-[var(--bg-active)] border-l-2 border-[var(--accent)]'
                    : 'hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-semibold text-[var(--text-primary)]">
                    {d.name}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[10px] text-[var(--text-muted)]">{d.category}</span>
                  <StatusBadge status={d.status} />
                </div>
              </button>
            ))}
          </aside>

          <div className="flex-1 overflow-y-auto bg-[var(--bg-surface)] p-6">
            <div className="max-w-3xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    {activeDoc.category}
                  </div>
                  <h1 className="font-mono text-xl font-semibold text-[var(--text-primary)]">
                    {activeDoc.name}
                  </h1>
                </div>
                <StatusBadge status={activeDoc.status} />
              </div>

              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Syntax
                </div>
                <pre className="mt-1 overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 font-mono text-[12px] text-[var(--accent)]">
                  {activeDoc.syntax}
                </pre>
              </div>

              <p className="text-[13px] leading-relaxed text-[var(--text-primary)]">{activeDoc.description}</p>

              {activeDoc.notes && (
                <div className="border border-[var(--status-warn)]/40 bg-[var(--status-warn)]/10 p-3 text-[12px] text-[var(--text-primary)]">
                  <strong>Compatibility Note:</strong> {activeDoc.notes}
                </div>
              )}

              {activeDoc.parameters.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Parameters
                  </div>
                  <table className="w-full border-collapse border border-[var(--border-hairline)] text-left text-[12px]">
                    <thead className="bg-[var(--bg-panel-header)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="border-b border-[var(--border-hairline)] px-3 py-1.5 font-mono">Name</th>
                        <th className="border-b border-[var(--border-hairline)] px-3 py-1.5">Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeDoc.parameters.map((p) => (
                        <tr key={p.name} className="border-b border-[var(--border-hairline)]">
                          <td className="px-3 py-1.5 font-mono font-medium text-[var(--accent)]">{p.name}</td>
                          <td className="px-3 py-1.5 text-[var(--text-primary)]">{p.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Return Value
                  </div>
                  <div className="mt-1 font-mono text-[12px] text-[var(--text-primary)]">
                    {activeDoc.returnValue}
                  </div>
                </div>
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Expected Output
                  </div>
                  <div className="mt-1 text-[12px] text-[var(--text-primary)]">
                    {activeDoc.expectedOutput}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Example Code
                  </span>
                  {activeDoc.status !== 'not-implemented' && (
                    <button
                      type="button"
                      onClick={() => onOpenInPlayground(wrapRunnable(activeDoc.example), `${activeDoc.name}.cpp`)}
                      className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      Try in Playground
                    </button>
                  )}
                </div>
                <pre className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3.5 font-mono text-[12px] text-[var(--text-primary)]">
                  {activeDoc.example}
                </pre>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Common Errors
                </div>
                <ul className="list-disc space-y-1 pl-5 text-[12px] text-[var(--text-secondary)]">
                  {activeDoc.commonErrors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'matrix' && (
        <div className="flex-1 overflow-auto bg-[var(--bg-surface)] p-6">
          <div className="mx-auto max-w-5xl space-y-4">
            <div>
              <h1 className="text-lg font-semibold text-[var(--text-primary)]">
                BGI Graphics.h Compatibility Matrix
              </h1>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Verified implementation status for Turbo C++ BGI functions in the BGI Studio runtime.
              </p>
            </div>
            <table className="w-full border-collapse border border-[var(--border-hairline)] text-left text-[12px]">
              <thead className="bg-[var(--bg-panel-header)] text-[var(--text-secondary)]">
                <tr>
                  <th className="border-b border-[var(--border-hairline)] px-3 py-2">Function(s)</th>
                  <th className="border-b border-[var(--border-hairline)] px-3 py-2">Category</th>
                  <th className="border-b border-[var(--border-hairline)] px-3 py-2">Status</th>
                  <th className="border-b border-[var(--border-hairline)] px-3 py-2">Behavior Notes</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d.name} className="border-b border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]">
                    <td className="px-3 py-2 font-mono font-medium text-[var(--text-primary)]">{d.name}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{d.category}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{d.notes ?? d.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'constants' && (
        <div className="flex-1 overflow-auto bg-[var(--bg-surface)] p-6">
          <div className="mx-auto max-w-4xl space-y-6">
            <div>
              <h1 className="text-lg font-semibold text-[var(--text-primary)]">
                Standard 16 BGI Color Constants
              </h1>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {Object.entries(BGI_COLORS).map(([name, index]) => {
                  const hex = rgbToHex(DEFAULT_BGI_PALETTE[index]);
                  return (
                    <div
                      key={name}
                      className="flex items-center gap-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-2.5"
                    >
                      <span
                        className="h-7 w-7 shrink-0 border border-white/25"
                        style={{ backgroundColor: hex }}
                      />
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                          {name}
                        </div>
                        <div className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                          {index} | {hex}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                <h2 className="font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Line Styles
                </h2>
                <ul className="mt-2 space-y-1 font-mono text-[11px] text-[var(--text-primary)]">
                  <li>SOLID_LINE = 0</li>
                  <li>DOTTED_LINE = 1</li>
                  <li>CENTER_LINE = 2</li>
                  <li>DASHED_LINE = 3</li>
                  <li>USERBIT_LINE = 4</li>
                  <li>NORM_WIDTH = 1</li>
                  <li>THICK_WIDTH = 3</li>
                </ul>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                <h2 className="font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Fill Patterns
                </h2>
                <ul className="mt-2 space-y-1 font-mono text-[11px] text-[var(--text-primary)]">
                  <li>EMPTY_FILL = 0</li>
                  <li>SOLID_FILL = 1</li>
                  <li>LINE_FILL = 2</li>
                  <li>LTSLASH_FILL = 3</li>
                  <li>SLASH_FILL = 4</li>
                  <li>BKSLASH_FILL = 5</li>
                  <li>HATCH_FILL = 7</li>
                  <li>XHATCH_FILL = 8</li>
                  <li>WIDE_DOT_FILL = 10</li>
                  <li>CLOSE_DOT_FILL = 11</li>
                </ul>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                <h2 className="font-mono text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Write Modes & Text
                </h2>
                <ul className="mt-2 space-y-1 font-mono text-[11px] text-[var(--text-primary)]">
                  <li>COPY_PUT = 0</li>
                  <li>XOR_PUT = 1</li>
                  <li>OR_PUT = 2</li>
                  <li>AND_PUT = 3</li>
                  <li>NOT_PUT = 4</li>
                  <li>HORIZ_DIR = 0</li>
                  <li>VERT_DIR = 1</li>
                  <li>LEFT / CENTER / RIGHT_TEXT</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
