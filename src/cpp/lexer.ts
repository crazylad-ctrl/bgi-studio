import type { Diagnostic } from './types';

export type TokenType =
  | 'IDENT'
  | 'NUMBER'
  | 'STRING'
  | 'CHAR'
  | 'KEYWORD'
  | 'OP'
  | 'PUNCT'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
}

export const CPP_KEYWORDS = new Set([
  'int',
  'float',
  'double',
  'char',
  'bool',
  'void',
  'long',
  'short',
  'unsigned',
  'signed',
  'const',
  'static',
  'auto',
  'struct',
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'default',
  'break',
  'continue',
  'return',
  'true',
  'false',
  'nullptr',
  'NULL',
  'sizeof',
  'using',
  'namespace',
  'std',
]);

const TWO_CHAR_OPS = new Set([
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '++',
  '--',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '<<',
  '>>',
  '->',
  '::',
]);

const SINGLE_CHAR_OPS = new Set([
  '+',
  '-',
  '*',
  '/',
  '%',
  '=',
  '<',
  '>',
  '!',
  '&',
  '|',
  '^',
  '~',
  '?',
  ':',
  '.',
]);

const PUNCT = new Set(['(', ')', '{', '}', '[', ']', ';', ',']);

export interface LexResult {
  tokens: Token[];
  diagnostics: Diagnostic[];
  includes: string[];
  defines: Record<string, string>;
}

/**
 * Preprocess basic directives (#include, #define, #ifdef/#ifndef/#else/#endif)
 * while preserving original line numbers so diagnostics map cleanly to editor lines.
 */
function preprocess(
  source: string,
  file: string,
  diagnostics: Diagnostic[],
): { code: string; includes: string[]; defines: Record<string, string> } {
  const lines = source.split(/\r?\n/);
  const includes: string[] = [];
  const defines: Record<string, string> = {
    BGI_STUDIO: '1',
    __cplusplus: '201703',
  };

  const condStack: boolean[] = [];
  const outLines: string[] = [];

  const isActive = () => condStack.every(Boolean);

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (trimmed.startsWith('#')) {
      const match = trimmed.match(/^#\s*([a-zA-Z_]\w*)(.*)$/);
      if (!match) {
        outLines.push('');
        continue;
      }
      const directive = match[1];
      const rest = match[2].trim();

      if (directive === 'ifdef') {
        const sym = rest.split(/\s+/)[0];
        condStack.push(sym in defines);
      } else if (directive === 'ifndef') {
        const sym = rest.split(/\s+/)[0];
        condStack.push(!(sym in defines));
      } else if (directive === 'else') {
        if (condStack.length > 0) {
          condStack[condStack.length - 1] = !condStack[condStack.length - 1];
        }
      } else if (directive === 'endif') {
        if (condStack.length > 0) {
          condStack.pop();
        }
      } else if (isActive()) {
        if (directive === 'include') {
          const incMatch = rest.match(/^[<"]([^>"]+)[>"]/);
          if (incMatch) {
            includes.push(incMatch[1]);
          } else {
            diagnostics.push({
              file,
              line: i + 1,
              column: 1,
              severity: 'warning',
              message: `Malformed #include directive: ${trimmed}`,
            });
          }
        } else if (directive === 'define') {
          const defMatch = rest.match(/^([a-zA-Z_]\w*)(?:\s+(.*))?$/);
          if (defMatch) {
            defines[defMatch[1]] = (defMatch[2] ?? '1').replace(/\/\/.*$/, '').trim();
          }
        }
      }
      outLines.push('');
      continue;
    }

    if (!isActive()) {
      outLines.push('');
      continue;
    }

    outLines.push(raw);
  }

  return { code: outLines.join('\n'), includes, defines };
}

export function tokenize(source: string, file = 'main.cpp'): LexResult {
  const diagnostics: Diagnostic[] = [];
  const { code, includes, defines } = preprocess(source, file, diagnostics);
  const tokens: Token[] = [];

  let i = 0;
  let line = 1;
  let col = 1;
  const len = code.length;

  const peek = (offset = 0) => (i + offset < len ? code[i + offset] : '');
  const advance = () => {
    const ch = code[i++];
    if (ch === '\n') {
      line++;
      col = 1;
    } else {
      col++;
    }
    return ch;
  };

  while (i < len) {
    const ch = peek();

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      advance();
      continue;
    }

    // Line comment
    if (ch === '/' && peek(1) === '/') {
      while (i < len && peek() !== '\n') advance();
      continue;
    }

    // Block comment
    if (ch === '/' && peek(1) === '*') {
      const startLine = line;
      const startCol = col;
      advance();
      advance();
      let closed = false;
      while (i < len) {
        if (peek() === '*' && peek(1) === '/') {
          advance();
          advance();
          closed = true;
          break;
        }
        advance();
      }
      if (!closed) {
        diagnostics.push({
          file,
          line: startLine,
          column: startCol,
          severity: 'error',
          message: 'Unterminated block comment /* ... */',
        });
      }
      continue;
    }

    const startLine = line;
    const startCol = col;

    // String literal
    if (ch === '"') {
      advance();
      let str = '';
      let closed = false;
      while (i < len) {
        const c = advance();
        if (c === '"') {
          closed = true;
          break;
        }
        if (c === '\\' && i < len) {
          const esc = advance();
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else if (esc === 'r') str += '\r';
          else if (esc === '\\') str += '\\';
          else if (esc === '"') str += '"';
          else if (esc === '0') str += '\0';
          else str += esc;
        } else if (c === '\n') {
          break;
        } else {
          str += c;
        }
      }
      if (!closed) {
        diagnostics.push({
          file,
          line: startLine,
          column: startCol,
          severity: 'error',
          message: 'Unterminated string literal',
        });
      }
      tokens.push({ type: 'STRING', value: str, line: startLine, column: startCol });
      continue;
    }

    // Char literal
    if (ch === "'") {
      advance();
      let val = '';
      if (i < len) {
        const c = advance();
        if (c === '\\' && i < len) {
          const esc = advance();
          val = esc === 'n' ? '\n' : esc === 't' ? '\t' : esc === '0' ? '\0' : esc;
        } else {
          val = c;
        }
      }
      if (peek() === "'") {
        advance();
      } else {
        diagnostics.push({
          file,
          line: startLine,
          column: startCol,
          severity: 'error',
          message: 'Unterminated character literal',
        });
      }
      tokens.push({ type: 'CHAR', value: val, line: startLine, column: startCol });
      continue;
    }

    // Number literal (hex, int, float)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(peek(1)))) {
      let num = '';
      if (ch === '0' && (peek(1) === 'x' || peek(1) === 'X')) {
        num += advance() + advance();
        while (i < len && /[0-9a-fA-F]/.test(peek())) num += advance();
      } else {
        while (i < len && /[0-9]/.test(peek())) num += advance();
        if (peek() === '.' && /[0-9]/.test(peek(1))) {
          num += advance();
          while (i < len && /[0-9]/.test(peek())) num += advance();
        }
        if (peek() === 'e' || peek() === 'E') {
          num += advance();
          if (peek() === '+' || peek() === '-') num += advance();
          while (i < len && /[0-9]/.test(peek())) num += advance();
        }
        if (peek() === 'f' || peek() === 'F' || peek() === 'l' || peek() === 'L' || peek() === 'u' || peek() === 'U') {
          advance();
        }
      }
      tokens.push({ type: 'NUMBER', value: num, line: startLine, column: startCol });
      continue;
    }

    // Identifier / Keyword
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < len && /[a-zA-Z0-9_]/.test(peek())) ident += advance();
      if (ident in defines && defines[ident].length > 0 && !ident.startsWith('__')) {
        // Expand simple numeric or identifier macro inline
        const sub = tokenize(defines[ident], file);
        for (const t of sub.tokens) {
          if (t.type !== 'EOF') {
            tokens.push({ ...t, line: startLine, column: startCol });
          }
        }
        continue;
      }
      tokens.push({
        type: CPP_KEYWORDS.has(ident) ? 'KEYWORD' : 'IDENT',
        value: ident,
        line: startLine,
        column: startCol,
      });
      continue;
    }

    // Two-character operators
    const two = ch + peek(1);
    if (TWO_CHAR_OPS.has(two)) {
      advance();
      advance();
      tokens.push({ type: 'OP', value: two, line: startLine, column: startCol });
      continue;
    }

    // Single-character operators
    if (SINGLE_CHAR_OPS.has(ch)) {
      advance();
      tokens.push({ type: 'OP', value: ch, line: startLine, column: startCol });
      continue;
    }

    // Punctuation
    if (PUNCT.has(ch)) {
      advance();
      tokens.push({ type: 'PUNCT', value: ch, line: startLine, column: startCol });
      continue;
    }

    diagnostics.push({
      file,
      line: startLine,
      column: startCol,
      severity: 'error',
      message: `Unexpected character '${ch}'`,
    });
    advance();
  }

  tokens.push({ type: 'EOF', value: '', line, column: col });
  return { tokens, diagnostics, includes, defines };
}
