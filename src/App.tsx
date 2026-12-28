import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Code2,
  Copy,
  Cpu,
  Download,
  FileCode2,
  FilePlus2,
  FolderOpen,
  Library,
  Moon,
  PanelBottom,
  PanelLeft,
  Play,
  RotateCcw,
  Save,
  Settings,
  Square,
  Sun,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { BGIEngine } from './bgi/engine';
import { RESOLUTION_MAP } from './bgi/constants';
import type { CanvasResolution } from './bgi/types';
import { AlgorithmLab } from './components/AlgorithmLab';
import { CodeEditor } from './components/CodeEditor';
import { CommandPalette, type PaletteAction } from './components/CommandPalette';
import { DocsView } from './components/DocsView';
import { ExamplesView } from './components/ExamplesView';
import { GraphicsCanvas } from './components/GraphicsCanvas';
import { LearnView } from './components/LearnView';
import { SettingsView } from './components/SettingsView';
import { runCppProgram } from './cpp/interpreter';
import type { Diagnostic } from './cpp/types';
import { BGI_API_DOCS } from './data/docs';
import { DEFAULT_PLAYGROUND_CODE, EXAMPLE_PROGRAMS, type ExampleProgram } from './data/examples';
import {
  createProjectId,
  deleteProject,
  listProjects,
  saveProject,
  type SavedProject,
} from './storage/projectDb';

type NavTab = 'playground' | 'algorithms' | 'examples' | 'learn' | 'docs' | 'settings';
type SidebarTab = 'projects' | 'examples' | 'reference';
type BottomTab = 'console' | 'diagnostics' | 'history' | 'drawlog';

interface RunHistoryEntry {
  id: number;
  projectName: string;
  success: boolean;
  steps: number;
  durationMs: number;
  time: string;
}

export function App() {
  const [nav, setNav] = useState<NavTab>('playground');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('bgi_studio_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem('bgi_studio_fontsize'));
    return saved >= 11 && saved <= 20 ? saved : 13;
  });
  const [resolution, setResolution] = useState<CanvasResolution>('640x480');
  const [maxSteps, setMaxSteps] = useState<number>(5_000_000);

  // Panel visibility & resizable widths/heights
  const [showSidebar, setShowSidebar] = useState(true);
  const [showBottom, setShowBottom] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('projects');
  const [bottomTab, setBottomTab] = useState<BottomTab>('console');
  const [editorRatio, setEditorRatio] = useState(50); // % width of editor vs canvas
  const [bottomHeight, setBottomHeight] = useState(175);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Projects & active file
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('default');
  const [projectName, setProjectName] = useState<string>('main.cpp');
  const [code, setCode] = useState<string>(DEFAULT_PLAYGROUND_CODE);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'unsaved'>('saved');

  // Execution state
  const engineRef = useRef<BGIEngine>(new BGIEngine(640, 480));
  const abortRef = useRef<AbortController | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [stdinText, setStdinText] = useState('');
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [runHistory, setRunHistory] = useState<RunHistoryEntry[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('bgi_studio_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('bgi_studio_fontsize', String(fontSize));
  }, [fontSize]);

  // Load saved projects from IndexedDB on boot
  useEffect(() => {
    let mounted = true;
    listProjects().then((list) => {
      if (!mounted) return;
      if (list.length === 0) {
        const starter: SavedProject = {
          id: 'starter_main',
          name: 'main.cpp',
          code: DEFAULT_PLAYGROUND_CODE,
          resolution: '640x480',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        saveProject(starter).then(() => {
          if (mounted) {
            setProjects([starter]);
            setActiveProjectId(starter.id);
          }
        });
      } else {
        setProjects(list);
        setActiveProjectId(list[0].id);
        setProjectName(list[0].name);
        setCode(list[0].code);
        setResolution(list[0].resolution);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Wire engine frame callback
  useEffect(() => {
    engineRef.current.setOnRender(() => {
      setRenderTick((t) => t + 1);
    });
    return () => engineRef.current.setOnRender(undefined);
  }, []);

  const handleResolutionChange = useCallback((res: CanvasResolution) => {
    setResolution(res);
    const dims = RESOLUTION_MAP[res] ?? { width: 640, height: 480 };
    engineRef.current.resize(dims.width, dims.height);
    setRenderTick((t) => t + 1);
  }, []);

  const handleSave = useCallback(async () => {
    const id = activeProjectId === 'default' ? createProjectId() : activeProjectId;
    const now = Date.now();
    const existing = projects.find((p) => p.id === id);
    const proj: SavedProject = {
      id,
      name: projectName.trim() || 'untitled.cpp',
      code,
      resolution,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await saveProject(proj);
    const updated = await listProjects();
    setProjects(updated);
    setActiveProjectId(id);
    setSaveStatus('saved');
  }, [activeProjectId, projectName, code, resolution, projects]);

  // Autosave after 1.5s of idle editing
  useEffect(() => {
    if (saveStatus !== 'unsaved') return;
    const timer = window.setTimeout(() => {
      void handleSave();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [saveStatus, handleSave]);

  const handleRun = useCallback(
    async (overrideCode?: string) => {
      const source = overrideCode ?? code;
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      const dims = RESOLUTION_MAP[resolution] ?? { width: 640, height: 480 };
      if (engineRef.current.width !== dims.width || engineRef.current.height !== dims.height) {
        engineRef.current.resize(dims.width, dims.height);
      }
      engineRef.current.reset();
      setRenderTick((t) => t + 1);

      setIsRunning(true);
      setStdout('');
      setStderr('');
      setDiagnostics([]);

      const result = await runCppProgram(
        source,
        engineRef.current,
        {
          maxSteps,
          maxTimeMs: 60_000,
          signal: controller.signal,
          stdin: stdinText,
          nonBlockingGetch: true,
          onStdout: (chunk) => setStdout((prev) => prev + chunk),
          onStderr: (chunk) => setStderr((prev) => prev + chunk),
          onFrame: () => setRenderTick((t) => t + 1),
        },
        projectName,
      );

      setDiagnostics(result.diagnostics);
      setIsRunning(false);
      setRenderTick((t) => t + 1);

      if (!result.success && result.diagnostics.length > 0) {
        setBottomTab('diagnostics');
        setShowBottom(true);
      }

      setRunHistory((prev) => [
        {
          id: Date.now(),
          projectName,
          success: result.success,
          steps: result.stepsExecuted,
          durationMs: result.durationMs,
          time: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 29),
      ]);
    },
    [code, resolution, maxSteps, stdinText, projectName],
  );

  // Auto-run starter program once on initial load so canvas shows live output immediately
  const didInitialRun = useRef(false);
  useEffect(() => {
    if (didInitialRun.current) return;
    didInitialRun.current = true;
    const t = window.setTimeout(() => {
      void handleRun(DEFAULT_PLAYGROUND_CODE);
    }, 150);
    return () => window.clearTimeout(t);
  }, [handleRun]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    setIsRunning(false);
  }, []);

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    setIsRunning(false);
    engineRef.current.reset();
    setStdout('');
    setStderr('');
    setDiagnostics([]);
    setRenderTick((t) => t + 1);
  }, []);

  const handleNewProject = async () => {
    const id = createProjectId();
    const name = `sketch_${projects.length + 1}.cpp`;
    const proj: SavedProject = {
      id,
      name,
      code: DEFAULT_PLAYGROUND_CODE,
      resolution,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveProject(proj);
    setProjects(await listProjects());
    setActiveProjectId(id);
    setProjectName(name);
    setCode(proj.code);
    setSaveStatus('saved');
    setNav('playground');
  };

  const handleDuplicateProject = async (p: SavedProject) => {
    const id = createProjectId();
    const copy: SavedProject = {
      ...p,
      id,
      name: p.name.replace(/\.cpp$/i, '') + '_copy.cpp',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveProject(copy);
    setProjects(await listProjects());
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    const remaining = await listProjects();
    setProjects(remaining);
    if (id === activeProjectId && remaining.length > 0) {
      setActiveProjectId(remaining[0].id);
      setProjectName(remaining[0].name);
      setCode(remaining[0].code);
    }
  };

  const openCodeInPlayground = useCallback(
    (newCode: string, title: string) => {
      setProjectName(title.endsWith('.cpp') ? title : `${title}.cpp`);
      setCode(newCode);
      setSaveStatus('unsaved');
      setNav('playground');
      setTimeout(() => void handleRun(newCode), 60);
    },
    [handleRun],
  );

  const handleLoadExample = useCallback(
    (ex: ExampleProgram) => {
      openCodeInPlayground(ex.code, `${ex.id}.cpp`);
    },
    [openCodeInPlayground],
  );

  const handleDownloadCpp = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = projectName.endsWith('.cpp') ? projectName : `${projectName}.cpp`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCpp = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      openCodeInPlayground(text, file.name);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && nav === 'playground') {
        e.preventDefault();
        void handleRun();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nav, handleRun, handleSave]);

  // Split drag handler (Editor vs Canvas)
  const startSplitResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const container = (e.currentTarget as HTMLElement).parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const onMove = (ev: MouseEvent) => {
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setEditorRatio(Math.max(25, Math.min(75, pct)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Bottom panel resize handler
  const startBottomResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = bottomHeight;
    const onMove = (ev: MouseEvent) => {
      setBottomHeight(Math.max(100, Math.min(380, startH + (startY - ev.clientY))));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const paletteActions: PaletteAction[] = useMemo(
    () => [
      { id: 'run', label: 'Run C++ Program', category: 'Execute', shortcut: 'Ctrl+Enter', onRun: () => void handleRun() },
      { id: 'stop', label: 'Stop Execution', category: 'Execute', onRun: handleStop },
      { id: 'reset', label: 'Reset Canvas & Console', category: 'Execute', onRun: handleReset },
      { id: 'save', label: 'Save Current Project', category: 'File', shortcut: 'Ctrl+S', onRun: () => void handleSave() },
      { id: 'new', label: 'Create New C++ Project', category: 'File', onRun: () => void handleNewProject() },
      { id: 'download', label: 'Export .cpp Source File', category: 'File', onRun: handleDownloadCpp },
      { id: 'nav-play', label: 'Switch to Playground IDE', category: 'View', onRun: () => setNav('playground') },
      { id: 'nav-alg', label: 'Switch to Algorithm Lab', category: 'View', onRun: () => setNav('algorithms') },
      { id: 'nav-ex', label: 'Switch to Examples Library', category: 'View', onRun: () => setNav('examples') },
      { id: 'nav-learn', label: 'Switch to Learning Center', category: 'View', onRun: () => setNav('learn') },
      { id: 'nav-docs', label: 'Switch to Graphics.h Docs', category: 'View', onRun: () => setNav('docs') },
      {
        id: 'theme',
        label: `Toggle Theme (${theme === 'dark' ? 'Light' : 'Dark'})`,
        category: 'Settings',
        onRun: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
      },
    ],
    [handleRun, handleStop, handleReset, handleSave, theme],
  );

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Top IDE Header Bar */}
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center border border-[var(--accent)] bg-[var(--accent-subtle)] font-mono text-[11px] font-bold text-[var(--accent)]">
              BG
            </div>
            <span className="font-semibold tracking-tight text-[13px] text-[var(--text-primary)]">
              BGI Studio
            </span>
          </div>

          <nav className="hidden items-center gap-0.5 md:flex" aria-label="Main Navigation">
            {([
              ['playground', 'Playground', Code2],
              ['algorithms', 'Algorithm Lab', Cpu],
              ['examples', 'Examples', Library],
              ['learn', 'Learn', BookOpen],
              ['docs', 'Documentation', FileCode2],
              ['settings', 'Settings', Settings],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setNav(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                  nav === id
                    ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          {nav === 'playground' && (
            <>
              <button
                type="button"
                onClick={() => void handleRun()}
                disabled={isRunning}
                title="Run Code (Ctrl+Enter)"
                className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Run
              </button>
              {isRunning && (
                <button
                  type="button"
                  onClick={handleStop}
                  title="Stop Execution"
                  className="inline-flex items-center gap-1 border border-[var(--status-err)] bg-[var(--status-err)]/15 px-2.5 py-1 text-[12px] font-medium text-[var(--status-err)]"
                >
                  <Square className="h-3 w-3 fill-current" />
                  Stop
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                title="Reset Canvas"
                className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                title="Save Project (Ctrl+S)"
                className="inline-flex items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Save className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{saveStatus === 'saved' ? 'Saved' : 'Save'}</span>
              </button>
              <span className="mx-0.5 h-4 w-px bg-[var(--border-hairline)]" />
              <button
                type="button"
                onClick={() => setShowSidebar((v) => !v)}
                title="Toggle Sidebar"
                className={`p-1.5 ${showSidebar ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'} hover:bg-[var(--bg-hover)]`}
              >
                <PanelLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowBottom((v) => !v)}
                title="Toggle Console Panel"
                className={`p-1.5 ${showBottom ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'} hover:bg-[var(--bg-hover)]`}
              >
                <PanelBottom className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            title="Command Palette (Ctrl+Shift+P)"
            className="hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] lg:inline-block"
          >
            Ctrl+Shift+P
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title="Switch Theme"
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <div className="flex overflow-x-auto border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 md:hidden">
        {([
          ['playground', 'Playground'],
          ['algorithms', 'Algorithm Lab'],
          ['examples', 'Examples'],
          ['learn', 'Learn'],
          ['docs', 'Docs'],
          ['settings', 'Settings'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setNav(id)}
            className={`shrink-0 px-2.5 py-1 text-[11px] font-medium ${
              nav === id ? 'bg-[var(--bg-active)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden">
        {nav === 'playground' && (
          <div className="flex h-full overflow-hidden">
            {/* Left Sidebar */}
            {showSidebar && (
              <aside className="flex w-60 shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                <div className="grid grid-cols-3 border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] text-[11px]">
                  {([
                    ['projects', 'Projects'],
                    ['examples', 'Examples'],
                    ['reference', 'API Ref'],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSidebarTab(id)}
                      className={`border-b-2 py-2 font-medium transition-colors ${
                        sidebarTab === id
                          ? 'border-[var(--accent)] text-[var(--text-primary)]'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {sidebarTab === 'projects' && (
                  <div className="flex flex-1 flex-col overflow-hidden">
                    <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-2.5 py-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Local Workspace
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleNewProject()}
                          title="New Project"
                          className="p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          title="Import .cpp File"
                          className="p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <Upload className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadCpp}
                          title="Export .cpp File"
                          className="p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".cpp,.c,.h,.txt"
                          onChange={handleImportCpp}
                          className="hidden"
                        />
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
                      {projects.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setActiveProjectId(p.id);
                            setProjectName(p.name);
                            setCode(p.code);
                            handleResolutionChange(p.resolution);
                            setSaveStatus('saved');
                          }}
                          className={`group flex cursor-pointer items-center justify-between px-2.5 py-2 text-[12px] ${
                            p.id === activeProjectId
                              ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-medium'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                            <span className="truncate font-mono text-[11px]">{p.name}</span>
                          </div>
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                            <button
                              type="button"
                              title="Duplicate"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDuplicateProject(p);
                              }}
                              className="p-1 hover:text-[var(--text-primary)]"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            {projects.length > 1 && (
                              <button
                                type="button"
                                title="Delete"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteProject(p.id);
                                }}
                                className="p-1 hover:text-[var(--status-err)]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {sidebarTab === 'examples' && (
                  <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
                    {EXAMPLE_PROGRAMS.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleLoadExample(ex)}
                        className="w-full px-3 py-2 text-left hover:bg-[var(--bg-hover)]"
                      >
                        <div className="text-[12px] font-medium text-[var(--text-primary)]">{ex.title}</div>
                        <div className="font-mono text-[10px] text-[var(--text-muted)]">{ex.category}</div>
                      </button>
                    ))}
                  </div>
                )}

                {sidebarTab === 'reference' && (
                  <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
                    {BGI_API_DOCS.filter((d) => d.status !== 'not-implemented').map((doc) => (
                      <div key={doc.name} className="px-3 py-2">
                        <div className="font-mono text-[11px] font-semibold text-[var(--accent)]">
                          {doc.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--text-secondary)] line-clamp-2">
                          {doc.description}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </aside>
            )}

            {/* Center + Right Split + Bottom Panel */}
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex flex-1 overflow-hidden">
                {/* Code Editor Pane */}
                <div
                  style={{ width: `${editorRatio}%` }}
                  className="flex h-full min-w-[240px] flex-col overflow-hidden"
                >
                  <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-3">
                    <div className="flex items-center gap-2">
                      <FileCode2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <input
                        aria-label="Project filename"
                        value={projectName}
                        onChange={(e) => {
                          setProjectName(e.target.value);
                          setSaveStatus('unsaved');
                        }}
                        className="w-44 bg-transparent font-mono text-[12px] font-medium text-[var(--text-primary)] outline-none focus:bg-[var(--bg-surface)] px-1"
                      />
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-[var(--text-muted)]">
                      {errorCount > 0 && (
                        <span className="text-[var(--status-err)]">{errorCount} error(s)</span>
                      )}
                      <span>C++ / BGI</span>
                    </div>
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <CodeEditor
                      code={code}
                      onChange={(val) => {
                        setCode(val);
                        setSaveStatus('unsaved');
                      }}
                      diagnostics={diagnostics}
                      theme={theme}
                      fontSize={fontSize}
                      onRun={() => void handleRun()}
                      onSave={() => void handleSave()}
                      onOpenPalette={() => setPaletteOpen(true)}
                    />
                  </div>
                </div>

                {/* Vertical Resizer Handle */}
                <div
                  onMouseDown={startSplitResize}
                  role="separator"
                  aria-orientation="vertical"
                  className="w-1 cursor-col-resize bg-[var(--border-hairline)] transition-colors hover:bg-[var(--accent)]"
                />

                {/* Interactive Graphics Canvas Pane */}
                <div className="flex-1 min-w-[260px] overflow-hidden">
                  <GraphicsCanvas
                    engine={engineRef.current}
                    renderTick={renderTick}
                    resolution={resolution}
                    onResolutionChange={handleResolutionChange}
                    onClear={handleReset}
                  />
                </div>
              </div>

              {/* Bottom Panel */}
              {showBottom && (
                <>
                  <div
                    onMouseDown={startBottomResize}
                    role="separator"
                    aria-orientation="horizontal"
                    className="h-1 cursor-row-resize bg-[var(--border-hairline)] transition-colors hover:bg-[var(--accent)]"
                  />
                  <div
                    style={{ height: `${bottomHeight}px` }}
                    className="flex shrink-0 flex-col bg-[var(--bg-surface)]"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-3">
                      <div className="flex items-center gap-1">
                        {([
                          ['console', 'Console'],
                          ['diagnostics', `Problems (${diagnostics.length})`],
                          ['history', `History (${runHistory.length})`],
                          ['drawlog', `BGI Trace (${engineRef.current.getCommandHistory().length})`],
                        ] as const).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setBottomTab(id)}
                            className={`border-b-2 px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                              bottomTab === id
                                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {bottomTab === 'console' && (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">stdin:</span>
                          <input
                            value={stdinText}
                            onChange={(e) => setStdinText(e.target.value)}
                            placeholder="Optional cin/scanf values..."
                            className="h-5 w-44 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 font-mono text-[11px] text-[var(--text-primary)] outline-none"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 overflow-auto p-3 font-mono text-[12px]">
                      {bottomTab === 'console' && (
                        <div className="space-y-1">
                          {!stdout && !stderr && (
                            <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                              <Terminal className="h-3.5 w-3.5" />
                              Ready. Press Ctrl+Enter or click Run to execute your BGI program.
                            </div>
                          )}
                          {stdout && (
                            <pre className="whitespace-pre-wrap text-[var(--text-primary)]">{stdout}</pre>
                          )}
                          {stderr && (
                            <pre className="whitespace-pre-wrap text-[var(--status-err)]">{stderr}</pre>
                          )}
                        </div>
                      )}

                      {bottomTab === 'diagnostics' && (
                        <div className="space-y-1.5">
                          {diagnostics.length === 0 ? (
                            <div className="text-[var(--status-ok)]">
                              No compiler or runtime errors detected.
                            </div>
                          ) : (
                            diagnostics.map((d, i) => (
                              <div
                                key={i}
                                className="flex items-start gap-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                              >
                                <span
                                  className={`uppercase font-semibold ${
                                    d.severity === 'error'
                                      ? 'text-[var(--status-err)]'
                                      : d.severity === 'warning'
                                        ? 'text-[var(--status-warn)]'
                                        : 'text-[var(--accent)]'
                                  }`}
                                >
                                  {d.severity}
                                </span>
                                <span className="text-[var(--text-muted)] tabular-nums">
                                  {d.file}:{d.line}:{d.column}
                                </span>
                                <span className="text-[var(--text-primary)]">{d.message}</span>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {bottomTab === 'history' && (
                        <div className="space-y-1 tabular-nums">
                          {runHistory.map((h) => (
                            <div
                              key={h.id}
                              className="flex items-center justify-between border-b border-[var(--border-hairline)] py-1 text-[11px]"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={
                                    h.success ? 'text-[var(--status-ok)]' : 'text-[var(--status-err)]'
                                  }
                                >
                                  {h.success ? 'PASS' : 'FAIL'}
                                </span>
                                <span className="text-[var(--text-primary)]">{h.projectName}</span>
                              </div>
                              <div className="text-[var(--text-muted)]">
                                {h.steps.toLocaleString()} steps | {h.durationMs}ms | {h.time}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {bottomTab === 'drawlog' && (
                        <div className="space-y-0.5 text-[11px] tabular-nums">
                          {engineRef.current
                            .getCommandHistory()
                            .slice(-120)
                            .map((cmd) => (
                              <div key={cmd.id} className="flex items-center gap-2 text-[var(--text-secondary)]">
                                <span className="w-8 text-[var(--text-muted)]">#{cmd.id}</span>
                                <span className="font-semibold text-[var(--accent)]">{cmd.fn}</span>
                                <span>({cmd.args})</span>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {nav === 'algorithms' && <AlgorithmLab onOpenInPlayground={openCodeInPlayground} />}
        {nav === 'examples' && <ExamplesView onLoadExample={handleLoadExample} />}
        {nav === 'learn' && <LearnView onOpenInPlayground={openCodeInPlayground} />}
        {nav === 'docs' && <DocsView onOpenInPlayground={openCodeInPlayground} />}
        {nav === 'settings' && (
          <SettingsView
            theme={theme}
            onThemeChange={setTheme}
            fontSize={fontSize}
            onFontSizeChange={setFontSize}
            resolution={resolution}
            onResolutionChange={handleResolutionChange}
            maxSteps={maxSteps}
            onMaxStepsChange={setMaxSteps}
          />
        )}
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={paletteActions} />
    </div>
  );
}

export default App;
