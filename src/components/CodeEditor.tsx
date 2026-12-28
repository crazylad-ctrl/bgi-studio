import React, { useEffect, useRef } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { ALL_BGI_CONSTANTS } from '../bgi/constants';
import type { Diagnostic } from '../cpp/types';
import { BGI_API_DOCS } from '../data/docs';

interface CodeEditorProps {
  code: string;
  onChange: (value: string) => void;
  diagnostics: Diagnostic[];
  theme: 'dark' | 'light';
  fontSize: number;
  onRun: () => void;
  onSave: () => void;
  onOpenPalette: () => void;
}

let completionRegistered = false;

export const CodeEditor: React.FC<CodeEditorProps> = ({
  code,
  onChange,
  diagnostics,
  theme,
  fontSize,
  onRun,
  onSave,
  onOpenPalette,
}) => {
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    if (!completionRegistered) {
      completionRegistered = true;
      monaco.languages.registerCompletionItemProvider('cpp', {
        provideCompletionItems: (model: Monaco.editor.ITextModel, position: Monaco.Position) => {
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };

          const fnItems: Monaco.languages.CompletionItem[] = BGI_API_DOCS.flatMap((doc) =>
            doc.name.split('/').map((rawName) => {
              const name = rawName.trim();
              return {
                label: name,
                kind: monaco.languages.CompletionItemKind.Function,
                insertText: `${name}($0)`,
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                detail: doc.syntax,
                documentation: doc.description,
                range,
              };
            }),
          );

          const constItems: Monaco.languages.CompletionItem[] = Object.entries(ALL_BGI_CONSTANTS).map(
            ([name, val]) => ({
              label: name,
              kind: monaco.languages.CompletionItemKind.Constant,
              insertText: name,
              detail: `BGI Constant (${val})`,
              range,
            }),
          );

          return { suggestions: [...fnItems, ...constItems] };
        },
      });
    }

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => onRun());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => onSave());
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyP,
      () => onOpenPalette(),
    );
  };

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    const model = editor.getModel();
    if (!model) return;

    const markers: Monaco.editor.IMarkerData[] = diagnostics.map((d) => ({
      startLineNumber: Math.max(1, d.line),
      startColumn: Math.max(1, d.column),
      endLineNumber: Math.max(1, d.line),
      endColumn: Math.max(2, d.endColumn ?? d.column + 12),
      message: d.message,
      severity:
        d.severity === 'error'
          ? monaco.MarkerSeverity.Error
          : d.severity === 'warning'
            ? monaco.MarkerSeverity.Warning
            : monaco.MarkerSeverity.Info,
    }));
    monaco.editor.setModelMarkers(model, 'bgi-cpp', markers);
  }, [diagnostics]);

  return (
    <div className="h-full w-full overflow-hidden bg-[var(--bg-surface)]">
      <Editor
        height="100%"
        defaultLanguage="cpp"
        value={code}
        onChange={(v) => onChange(v ?? '')}
        onMount={handleMount}
        theme={theme === 'dark' ? 'vs-dark' : 'light'}
        options={{
          fontSize,
          fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace',
          fontLigatures: true,
          minimap: { enabled: false },
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          insertSpaces: true,
          wordWrap: 'off',
          renderWhitespace: 'selection',
          padding: { top: 10, bottom: 10 },
          smoothScrolling: true,
          cursorBlinking: 'smooth',
        }}
      />
    </div>
  );
};
