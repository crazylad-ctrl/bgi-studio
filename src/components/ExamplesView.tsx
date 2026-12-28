import React, { useMemo, useState } from 'react';
import { Download, Play, Search } from 'lucide-react';
import { EXAMPLE_PROGRAMS, type ExampleCategory, type ExampleProgram } from '../data/examples';

interface ExamplesViewProps {
  onLoadExample: (example: ExampleProgram) => void;
}

const CATEGORIES: ('All' | ExampleCategory)[] = [
  'All',
  'Basic Drawing',
  'Colors & Filling',
  'Raster Algorithms',
  'Transformations',
  'Animations',
];

export const ExamplesView: React.FC<ExamplesViewProps> = ({ onLoadExample }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ExampleCategory>('All');
  const [selected, setSelected] = useState<ExampleProgram>(EXAMPLE_PROGRAMS[0]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXAMPLE_PROGRAMS.filter((ex) => {
      if (category !== 'All' && ex.category !== category) return false;
      if (!q) return true;
      return (
        ex.title.toLowerCase().includes(q) ||
        ex.description.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const downloadCpp = (ex: ExampleProgram) => {
    const blob = new Blob([ex.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ex.id}.cpp`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full overflow-hidden bg-[var(--bg-app)]">
      {/* Left Filter + List */}
      <div className="flex w-80 shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-hairline)] p-3 space-y-2.5">
          <div className="flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-app)] px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search examples..."
              className="w-full bg-transparent text-[12px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  category === cat
                    ? 'border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
          {filtered.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => setSelected(ex)}
              className={`w-full p-3 text-left transition-colors ${
                selected.id === ex.id
                  ? 'bg-[var(--bg-active)] border-l-2 border-[var(--accent)]'
                  : 'hover:bg-[var(--bg-hover)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[12px] text-[var(--text-primary)]">{ex.title}</span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">{ex.category}</span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)] line-clamp-2">{ex.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Right Preview Pane */}
      <div className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-5 py-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent)]">
              {selected.category}
            </div>
            <h1 className="text-[16px] font-semibold text-[var(--text-primary)]">{selected.title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadCpp(selected)}
              className="inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .cpp
            </button>
            <button
              type="button"
              onClick={() => onLoadExample(selected)}
              className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              <Play className="h-3.5 w-3.5" />
              Open & Run in Playground
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Overview
              </div>
              <p className="mt-1 text-[12px] text-[var(--text-primary)]">{selected.description}</p>
            </div>
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Expected Visual Output
              </div>
              <p className="mt-1 text-[12px] text-[var(--text-primary)]">{selected.expectedOutput}</p>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Source Code ({selected.id}.cpp)
              </span>
            </div>
            <pre className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-app)] p-4 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
              {selected.code}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
