export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface Diagnostic {
  file: string;
  line: number;
  column: number;
  endColumn?: number;
  severity: DiagnosticSeverity;
  message: string;
  code?: string;
}

export interface ExecutionOptions {
  maxSteps?: number;
  maxTimeMs?: number;
  signal?: AbortSignal;
  stdin?: string;
  onStdout?: (text: string) => void;
  onStderr?: (text: string) => void;
  onFrame?: () => void;
  keyQueue?: () => string | null;
  hasKey?: () => boolean;
  /** When true, getch() returns immediately instead of waiting for a keypress (default true for batch/test runs). */
  nonBlockingGetch?: boolean;
}

export interface ExecutionResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  diagnostics: Diagnostic[];
  stepsExecuted: number;
  durationMs: number;
  stoppedByUser?: boolean;
}
