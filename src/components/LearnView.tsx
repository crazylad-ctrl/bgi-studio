import React, { useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, Code2, Eye, EyeOff } from 'lucide-react';
import { LESSONS, type LessonTopic } from '../data/lessons';

interface LearnViewProps {
  onOpenInPlayground: (code: string, title: string) => void;
}

const LessonDiagram: React.FC<{ type: LessonTopic['diagramType'] }> = ({ type }) => {
  return (
    <div className="border border-[var(--border-hairline)] bg-[#0f1218] p-4">
      <svg viewBox="0 0 520 150" className="h-36 w-full" role="img" aria-label={`Diagram for ${type}`}>
        {type === 'pipeline' && (
          <>
            {['Scene Model', 'Transform', 'Clip', 'Rasterize', 'Framebuffer'].map((label, i) => (
              <g key={label} transform={`translate(${12 + i * 102}, 52)`}>
                <rect width="84" height="44" fill="#171c26" stroke="#38bdf8" strokeWidth="1.2" />
                <text x="42" y="26" fill="#e2e8f0" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono">
                  {label}
                </text>
                {i < 4 && <line x1="84" y1="22" x2="102" y2="22" stroke="#94a3b8" strokeWidth="1.2" />}
              </g>
            ))}
          </>
        )}
        {type === 'raster' && (
          <>
            {[25, 50, 75, 100, 125].map((y, i) => (
              <g key={y}>
                <line x1="60" y1={y} x2="460" y2={y} stroke="#38bdf8" strokeWidth="2" />
                {i < 4 && (
                  <line
                    x1="460"
                    y1={y}
                    x2="60"
                    y2={y + 25}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                )}
              </g>
            ))}
            <text x="260" y="144" fill="#94a3b8" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono">
              Solid: Active Scanline | Dashed: Horizontal Retrace
            </text>
          </>
        )}
        {type === 'random' && (
          <>
            <polygon points="160,120 260,25 360,120" fill="none" stroke="#22c55e" strokeWidth="2" />
            <circle cx="160" cy="120" r="4" fill="#fbbf24" />
            <circle cx="260" cy="25" r="4" fill="#fbbf24" />
            <circle cx="360" cy="120" r="4" fill="#fbbf24" />
            <text x="260" y="142" fill="#94a3b8" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono">
              Beam traces vector segments directly from display list
            </text>
          </>
        )}
        {type === 'pixels' && (
          <>
            {Array.from({ length: 12 }).map((_, c) =>
              Array.from({ length: 5 }).map((__, r) => (
                <rect
                  key={`${c}-${r}`}
                  x={110 + c * 24}
                  y={14 + r * 24}
                  width="22"
                  height="22"
                  fill={(c + r) % 3 === 0 ? '#38bdf8' : '#1e293b'}
                  stroke="#334155"
                />
              )),
            )}
          </>
        )}
        {type === 'line' && (
          <>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <rect
                key={i}
                x={120 + i * 38}
                y={104 - Math.round(i * 0.6) * 20}
                width="34"
                height="18"
                fill="rgba(56,189,248,0.45)"
                stroke="#38bdf8"
              />
            ))}
            <line x1="130" y1="115" x2="375" y2="30" stroke="#fbbf24" strokeDasharray="5 4" strokeWidth="1.5" />
          </>
        )}
        {type === 'circle' && (
          <>
            <circle cx="260" cy="75" r="54" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
            <line x1="200" y1="75" x2="320" y2="75" stroke="#475569" />
            <line x1="260" y1="15" x2="260" y2="135" stroke="#475569" />
            <line x1="215" y1="30" x2="305" y2="120" stroke="#475569" strokeDasharray="3 3" />
            <line x1="305" y1="30" x2="215" y2="120" stroke="#475569" strokeDasharray="3 3" />
            <text x="345" y="42" fill="#fbbf24" fontSize="10" fontFamily="JetBrains Mono">
              8-Way Octant Symmetry
            </text>
          </>
        )}
        {type === 'ellipse' && (
          <>
            <ellipse cx="260" cy="75" rx="110" ry="52" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
            <line x1="140" y1="75" x2="380" y2="75" stroke="#475569" />
            <line x1="260" y1="18" x2="260" y2="132" stroke="#475569" />
            <circle cx="322" cy="36" r="4" fill="#fbbf24" />
            <text x="330" y="34" fill="#fbbf24" fontSize="10" fontFamily="JetBrains Mono">
              Slope = -1 (R1 to R2)
            </text>
          </>
        )}
        {type === 'polygon' && (
          <>
            <polygon points="160,120 210,30 330,45 360,120 260,85" fill="rgba(167,139,250,0.28)" stroke="#a78bfa" strokeWidth="2" />
            <line x1="120" y1="68" x2="400" y2="68" stroke="#f43f5e" strokeDasharray="4 3" />
            <text x="408" y="72" fill="#f43f5e" fontSize="10" fontFamily="JetBrains Mono">
              Scanline y
            </text>
          </>
        )}
        {type === 'clipping' && (
          <>
            <rect x="180" y="32" width="160" height="86" fill="none" stroke="#38bdf8" strokeWidth="2" />
            <line x1="110" y1="125" x2="410" y2="20" stroke="#ef4444" strokeDasharray="4 4" strokeWidth="1.5" />
            <line x1="180" y1="100" x2="340" y2="44" stroke="#22c55e" strokeWidth="2.5" />
            <text x="260" y="24" fill="#38bdf8" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono">
              Clip Window [xmin, xmax] x [ymin, ymax]
            </text>
          </>
        )}
        {type === 'transform2d' && (
          <>
            <polygon points="130,115 200,115 165,50" fill="none" stroke="#60a5fa" strokeWidth="2" />
            <polygon points="310,110 385,80 330,30" fill="none" stroke="#22c55e" strokeWidth="2" />
            <line x1="210" y1="80" x2="295" y2="80" stroke="#fbbf24" strokeDasharray="4 3" />
            <text x="252" y="72" fill="#fbbf24" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono">
              M = T * R * S
            </text>
          </>
        )}
        {(type === 'transform3d' || type === 'projection') && (
          <>
            <rect x="185" y="42" width="100" height="75" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
            <rect x="230" y="24" width="100" height="75" fill="none" stroke="#22c55e" strokeWidth="1.8" />
            <line x1="185" y1="42" x2="230" y2="24" stroke="#fbbf24" />
            <line x1="285" y1="42" x2="330" y2="24" stroke="#fbbf24" />
            <line x1="285" y1="117" x2="330" y2="99" stroke="#fbbf24" />
            <line x1="185" y1="117" x2="230" y2="99" stroke="#fbbf24" />
          </>
        )}
      </svg>
    </div>
  );
};

export const LearnView: React.FC<LearnViewProps> = ({ onOpenInPlayground }) => {
  const [selectedId, setSelectedId] = useState(LESSONS[0].id);
  const [depth, setDepth] = useState<'beginner' | 'advanced'>('beginner');
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});

  const lesson = LESSONS.find((l) => l.id === selectedId) ?? LESSONS[0];

  return (
    <div className="flex h-full overflow-hidden bg-[var(--bg-app)]">
      {/* Lesson Sidebar */}
      <aside className="w-72 shrink-0 overflow-y-auto border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-hairline)] px-3 py-2.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Curriculum (12 Lessons)
          </h2>
        </div>
        <div className="divide-y divide-[var(--border-hairline)]">
          {LESSONS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setSelectedId(l.id)}
              className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors ${
                l.id === selectedId
                  ? 'bg-[var(--bg-active)] border-l-2 border-[var(--accent)]'
                  : 'hover:bg-[var(--bg-hover)]'
              }`}
            >
              <span className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                {String(l.number).padStart(2, '0')}
              </span>
              <div>
                <div className="text-[12px] font-medium text-[var(--text-primary)]">{l.title}</div>
                <div className="text-[10px] text-[var(--text-muted)]">{l.unit}</div>
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Lesson Content */}
      <div className="flex-1 overflow-y-auto bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-4xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent)]">
                Lesson {lesson.number} | {lesson.unit}
              </div>
              <h1 className="mt-1 font-serif-display text-3xl text-[var(--text-primary)]">
                {lesson.title}
              </h1>
            </div>

            <div className="inline-flex border border-[var(--border-hairline)] bg-[var(--bg-app)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setDepth('beginner')}
                className={`px-3 py-1 font-medium transition-colors ${
                  depth === 'beginner'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Beginner
              </button>
              <button
                type="button"
                onClick={() => setDepth('advanced')}
                className={`px-3 py-1 font-medium transition-colors ${
                  depth === 'advanced'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Advanced
              </button>
            </div>
          </div>

          {/* Core Explanation */}
          <section className="space-y-2">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" />
              {depth === 'beginner' ? 'Conceptual Explanation' : 'Technical & Pipeline Analysis'}
            </h2>
            <p className="text-[14px] leading-relaxed text-[var(--text-primary)]">
              {depth === 'beginner' ? lesson.beginnerExplanation : lesson.advancedExplanation}
            </p>
          </section>

          {/* Visual Diagram */}
          <LessonDiagram type={lesson.diagramType} />

          {/* Mathematical Formulation & Worked Example */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Mathematical Formulation
              </h3>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
                {lesson.mathSection}
              </pre>
            </section>
            <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Worked Numerical Example
              </h3>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
                {lesson.workedExample}
              </pre>
            </section>
          </div>

          {/* C++ Implementation */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                C++ Graphics.h Implementation
              </h3>
              <button
                type="button"
                onClick={() => onOpenInPlayground(lesson.cppCode, `lesson_${lesson.number}.cpp`)}
                className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                <Code2 className="h-3.5 w-3.5" />
                Run in Playground
              </button>
            </div>
            <pre className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-app)] p-4 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
              {lesson.cppCode}
            </pre>
          </section>

          {/* Common Mistakes */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
            <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--status-warn)]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Common Mistakes to Avoid
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] text-[var(--text-primary)]">
              {lesson.commonMistakes.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </section>

          {/* Practice Questions */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-ok)]" />
              Practice Questions
            </h3>
            {lesson.practiceQuestions.map((pq, idx) => {
              const key = `${lesson.id}-${idx}`;
              const open = Boolean(revealedAnswers[key]);
              return (
                <div
                  key={key}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13px] font-medium text-[var(--text-primary)]">
                      Q{idx + 1}. {pq.question}
                    </p>
                    <button
                      type="button"
                      onClick={() => setRevealedAnswers((prev) => ({ ...prev, [key]: !prev[key] }))}
                      className="inline-flex shrink-0 items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {open ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      {open ? 'Hide' : 'Answer'}
                    </button>
                  </div>
                  {open && (
                    <p className="mt-2 border-t border-[var(--border-hairline)] pt-2 text-[12px] text-[var(--status-ok)]">
                      {pq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
