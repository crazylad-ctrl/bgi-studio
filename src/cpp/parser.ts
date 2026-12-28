import type {
  BlockStmtNode,
  ExprNode,
  FunctionDeclNode,
  ParamNode,
  ProgramNode,
  StmtNode,
  StructDeclNode,
  SwitchCaseNode,
  TopLevelNode,
  VarDeclarator,
  VarDeclStmtNode,
} from './ast';
import { tokenize, type Token } from './lexer';
import type { Diagnostic } from './types';

const TYPE_KEYWORDS = new Set([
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
  'auto',
  'size_t',
  'string',
]);

const QUALIFIER_KEYWORDS = new Set(['const', 'static']);

const BUILTIN_STRUCT_TYPES = new Set([
  'arccoordstype',
  'fillsettingstype',
  'linesettingstype',
  'textsettingstype',
  'palettetype',
  'viewporttype',
]);

export interface ParseResult {
  program: ProgramNode;
  diagnostics: Diagnostic[];
  includes: string[];
}

export function parseCpp(source: string, file = 'main.cpp'): ParseResult {
  const lex = tokenize(source, file);
  const tokens = lex.tokens;
  const diagnostics: Diagnostic[] = [...lex.diagnostics];
  const structTypes = new Set<string>(BUILTIN_STRUCT_TYPES);

  let pos = 0;

  const peek = (offset = 0): Token => tokens[Math.min(pos + offset, tokens.length - 1)];
  const advance = (): Token => tokens[Math.min(pos++, tokens.length - 1)];
  const isEOF = () => peek().type === 'EOF';

  const error = (tok: Token, message: string) => {
    diagnostics.push({
      file,
      line: tok.line,
      column: tok.column,
      severity: 'error',
      message,
    });
  };

  const match = (value: string): boolean => {
    if (peek().value === value && !isEOF()) {
      advance();
      return true;
    }
    return false;
  };

  const expect = (value: string, msg?: string): Token => {
    const t = peek();
    if (t.value === value) {
      return advance();
    }
    error(t, msg ?? `Expected '${value}', found '${t.value || 'EOF'}'`);
    return t;
  };

  const isTypeStart = (offset = 0): boolean => {
    const t = peek(offset);
    if (t.type === 'EOF') return false;
    if (QUALIFIER_KEYWORDS.has(t.value)) return true;
    if (TYPE_KEYWORDS.has(t.value)) return true;
    if (t.value === 'struct') return true;
    if (t.type === 'IDENT' && structTypes.has(t.value)) return true;
    if (t.value === 'std' && peek(offset + 1).value === '::' && peek(offset + 2).value === 'string') return true;
    return false;
  };

  const parseTypeName = (): string => {
    const parts: string[] = [];
    while (QUALIFIER_KEYWORDS.has(peek().value)) {
      advance();
    }
    if (peek().value === 'struct') {
      advance();
      if (peek().type === 'IDENT') {
        const name = advance().value;
        structTypes.add(name);
        return name;
      }
      return 'struct';
    }
    if (peek().value === 'std' && peek(1).value === '::') {
      advance();
      advance();
    }
    while (TYPE_KEYWORDS.has(peek().value) || (peek().type === 'IDENT' && structTypes.has(peek().value))) {
      parts.push(advance().value);
      if (parts.length > 3) break;
    }
    return parts.join(' ') || 'int';
  };

  const parseProgram = (): ProgramNode => {
    const body: TopLevelNode[] = [];
    while (!isEOF()) {
      // Skip `using namespace std;`
      if (peek().value === 'using') {
        while (!isEOF() && peek().value !== ';') advance();
        match(';');
        continue;
      }
      if (peek().value === ';') {
        advance();
        continue;
      }
      // Struct definition: `struct Foo { ... };`
      if (peek().value === 'struct' && peek(1).type === 'IDENT' && peek(2).value === '{') {
        body.push(parseStructDecl());
        continue;
      }
      if (isTypeStart()) {
        const node = parseTopLevelDecl();
        if (node) body.push(node);
        continue;
      }
      error(peek(), `Unexpected token '${peek().value}' at top level`);
      advance();
    }
    return { kind: 'Program', body };
  };

  const parseStructDecl = (): StructDeclNode => {
    const start = expect('struct');
    const nameTok = advance();
    const name = nameTok.value;
    structTypes.add(name);
    expect('{');
    const fields: { name: string; typeName: string; arraySize?: number }[] = [];
    while (!isEOF() && peek().value !== '}') {
      const fType = parseTypeName();
      while (peek().value === '*') advance();
      const fName = advance().value;
      let arraySize: number | undefined;
      if (match('[')) {
        if (peek().type === 'NUMBER') {
          arraySize = Number(advance().value);
        }
        expect(']');
      }
      fields.push({ name: fName, typeName: fType, arraySize });
      expect(';');
    }
    expect('}');
    match(';');
    return { kind: 'StructDecl', name, fields, loc: { line: start.line, column: start.column } };
  };

  const parseTopLevelDecl = (): TopLevelNode | null => {
    const start = peek();
    const typeName = parseTypeName();
    let isPtr = false;
    while (match('*')) isPtr = true;

    const nameTok = peek();
    if (nameTok.type !== 'IDENT') {
      error(nameTok, `Expected identifier after type '${typeName}'`);
      advance();
      return null;
    }
    advance();

    // Function declaration / definition
    if (peek().value === '(') {
      expect('(');
      const params: ParamNode[] = [];
      if (peek().value !== ')') {
        do {
          if (peek().value === 'void' && peek(1).value === ')') {
            advance();
            break;
          }
          const pLoc = { line: peek().line, column: peek().column };
          const pType = parseTypeName();
          let pPtr = false;
          let pRef = false;
          while (peek().value === '*' || peek().value === '&') {
            if (advance().value === '*') pPtr = true;
            else pRef = true;
          }
          let pName = '';
          if (peek().type === 'IDENT') {
            pName = advance().value;
          }
          let pArr = false;
          while (match('[')) {
            pArr = true;
            while (!isEOF() && peek().value !== ']') advance();
            expect(']');
          }
          params.push({
            name: pName,
            typeName: pType,
            isPointer: pPtr,
            isArray: pArr,
            isRef: pRef,
            loc: pLoc,
          });
        } while (match(','));
      }
      expect(')');

      if (match(';')) {
        return {
          kind: 'FunctionDecl',
          name: nameTok.value,
          returnType: typeName,
          params,
          body: null,
          loc: { line: start.line, column: start.column },
        };
      }
      const fnBody = parseBlock();
      return {
        kind: 'FunctionDecl',
        name: nameTok.value,
        returnType: typeName,
        params,
        body: fnBody,
        loc: { line: start.line, column: start.column },
      } satisfies FunctionDeclNode;
    }

    // Global variable declaration
    const declarators: VarDeclarator[] = [];
    declarators.push(parseDeclaratorRest(nameTok, isPtr));
    while (match(',')) {
      let ptr = false;
      while (match('*')) ptr = true;
      const nt = advance();
      declarators.push(parseDeclaratorRest(nt, ptr));
    }
    expect(';');
    return {
      kind: 'VarDecl',
      typeName,
      declarators,
      loc: { line: start.line, column: start.column },
    };
  };

  const parseDeclaratorRest = (nameTok: Token, isPointer: boolean): VarDeclarator => {
    const arrayDims: (ExprNode | null)[] = [];
    let isArray = false;
    while (match('[')) {
      isArray = true;
      if (peek().value === ']') {
        arrayDims.push(null);
      } else {
        arrayDims.push(parseExpression());
      }
      expect(']');
    }
    let init: ExprNode | null = null;
    if (match('=')) {
      init = parseInitializer();
    }
    return {
      name: nameTok.value,
      isPointer,
      isArray,
      arrayDims,
      init,
      loc: { line: nameTok.line, column: nameTok.column },
    };
  };

  const parseInitializer = (): ExprNode => {
    if (peek().value === '{') {
      const start = advance();
      const elements: ExprNode[] = [];
      if (peek().value !== '}') {
        do {
          if (peek().value === '}') break;
          elements.push(parseInitializer());
        } while (match(','));
      }
      expect('}');
      return { kind: 'ArrayLiteral', elements, loc: { line: start.line, column: start.column } };
    }
    return parseAssignment();
  };

  const parseBlock = (): BlockStmtNode => {
    const start = expect('{');
    const statements: StmtNode[] = [];
    while (!isEOF() && peek().value !== '}') {
      const stmt = parseStatement();
      if (stmt) statements.push(stmt);
    }
    expect('}');
    return { kind: 'Block', statements, loc: { line: start.line, column: start.column } };
  };

  const parseStatement = (): StmtNode => {
    const tok = peek();
    if (tok.value === '{') return parseBlock();
    if (tok.value === ';') {
      advance();
      return { kind: 'Empty', loc: { line: tok.line, column: tok.column } };
    }
    if (tok.value === 'if') return parseIf();
    if (tok.value === 'for') return parseFor();
    if (tok.value === 'while') return parseWhile();
    if (tok.value === 'do') return parseDoWhile();
    if (tok.value === 'switch') return parseSwitch();
    if (tok.value === 'return') {
      advance();
      const arg = peek().value === ';' ? null : parseExpression();
      expect(';');
      return { kind: 'Return', argument: arg, loc: { line: tok.line, column: tok.column } };
    }
    if (tok.value === 'break') {
      advance();
      expect(';');
      return { kind: 'Break', loc: { line: tok.line, column: tok.column } };
    }
    if (tok.value === 'continue') {
      advance();
      expect(';');
      return { kind: 'Continue', loc: { line: tok.line, column: tok.column } };
    }
    if (isTypeStart()) {
      // Distinguish functional cast `int(x)` vs variable decl `int x`
      const isFuncCast =
        TYPE_KEYWORDS.has(tok.value) && peek(1).value === '(';
      if (!isFuncCast) {
        return parseVarDeclStmt(true);
      }
    }

    const expr = parseExpression();
    expect(';');
    return { kind: 'ExprStmt', expr, loc: { line: tok.line, column: tok.column } };
  };

  const parseVarDeclStmt = (consumeSemi: boolean): VarDeclStmtNode => {
    const start = peek();
    const typeName = parseTypeName();
    const declarators: VarDeclarator[] = [];
    do {
      let ptr = false;
      while (match('*') || match('&')) {
        ptr = true;
      }
      const nameTok = advance();
      declarators.push(parseDeclaratorRest(nameTok, ptr));
    } while (match(','));
    if (consumeSemi) expect(';');
    return {
      kind: 'VarDecl',
      typeName,
      declarators,
      loc: { line: start.line, column: start.column },
    };
  };

  const parseIf = (): StmtNode => {
    const start = expect('if');
    expect('(');
    const test = parseExpression();
    expect(')');
    const consequent = parseStatement();
    let alternate: StmtNode | null = null;
    if (match('else')) {
      alternate = parseStatement();
    }
    return { kind: 'If', test, consequent, alternate, loc: { line: start.line, column: start.column } };
  };

  const parseFor = (): StmtNode => {
    const start = expect('for');
    expect('(');
    let init: StmtNode | null = null;
    if (peek().value !== ';') {
      if (isTypeStart()) {
        init = parseVarDeclStmt(true);
      } else {
        const expr = parseExpression();
        expect(';');
        init = { kind: 'ExprStmt', expr, loc: expr.loc };
      }
    } else {
      advance();
    }
    const test = peek().value === ';' ? null : parseExpression();
    expect(';');
    const update = peek().value === ')' ? null : parseExpression();
    expect(')');
    const body = parseStatement();
    return { kind: 'For', init, test, update, body, loc: { line: start.line, column: start.column } };
  };

  const parseWhile = (): StmtNode => {
    const start = expect('while');
    expect('(');
    const test = parseExpression();
    expect(')');
    const body = parseStatement();
    return { kind: 'While', test, body, loc: { line: start.line, column: start.column } };
  };

  const parseDoWhile = (): StmtNode => {
    const start = expect('do');
    const body = parseStatement();
    expect('while');
    expect('(');
    const test = parseExpression();
    expect(')');
    expect(';');
    return { kind: 'DoWhile', body, test, loc: { line: start.line, column: start.column } };
  };

  const parseSwitch = (): StmtNode => {
    const start = expect('switch');
    expect('(');
    const discriminant = parseExpression();
    expect(')');
    expect('{');
    const cases: SwitchCaseNode[] = [];
    while (!isEOF() && peek().value !== '}') {
      const cTok = peek();
      let test: ExprNode | null = null;
      if (match('case')) {
        test = parseExpression();
        expect(':');
      } else if (match('default')) {
        expect(':');
      } else {
        error(cTok, `Expected 'case' or 'default' inside switch, found '${cTok.value}'`);
        advance();
        continue;
      }
      const statements: StmtNode[] = [];
      while (!isEOF() && peek().value !== 'case' && peek().value !== 'default' && peek().value !== '}') {
        statements.push(parseStatement());
      }
      cases.push({ test, statements, loc: { line: cTok.line, column: cTok.column } });
    }
    expect('}');
    return { kind: 'Switch', discriminant, cases, loc: { line: start.line, column: start.column } };
  };

  // ---- Expressions (Precedence Climbing) ----

  const parseExpression = (): ExprNode => {
    let expr = parseAssignment();
    while (match(',')) {
      const right = parseAssignment();
      expr = { kind: 'Binary', op: ',', left: expr, right, loc: expr.loc };
    }
    return expr;
  };

  const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=']);

  const parseAssignment = (): ExprNode => {
    const left = parseTernary();
    if (ASSIGN_OPS.has(peek().value)) {
      const op = advance().value;
      const right = parseAssignment();
      return { kind: 'Assign', op, left, right, loc: left.loc };
    }
    return left;
  };

  const parseTernary = (): ExprNode => {
    const test = parseLogicalOr();
    if (match('?')) {
      const consequent = parseExpression();
      expect(':');
      const alternate = parseTernary();
      return { kind: 'Ternary', test, consequent, alternate, loc: test.loc };
    }
    return test;
  };

  const parseLogicalOr = (): ExprNode => {
    let left = parseLogicalAnd();
    while (peek().value === '||') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseLogicalAnd(), loc: left.loc };
    }
    return left;
  };

  const parseLogicalAnd = (): ExprNode => {
    let left = parseBitwiseOr();
    while (peek().value === '&&') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseBitwiseOr(), loc: left.loc };
    }
    return left;
  };

  const parseBitwiseOr = (): ExprNode => {
    let left = parseBitwiseXor();
    while (peek().value === '|') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseBitwiseXor(), loc: left.loc };
    }
    return left;
  };

  const parseBitwiseXor = (): ExprNode => {
    let left = parseBitwiseAnd();
    while (peek().value === '^') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseBitwiseAnd(), loc: left.loc };
    }
    return left;
  };

  const parseBitwiseAnd = (): ExprNode => {
    let left = parseEquality();
    while (peek().value === '&') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseEquality(), loc: left.loc };
    }
    return left;
  };

  const parseEquality = (): ExprNode => {
    let left = parseRelational();
    while (peek().value === '==' || peek().value === '!=') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseRelational(), loc: left.loc };
    }
    return left;
  };

  const parseRelational = (): ExprNode => {
    let left = parseShift();
    while (['<', '<=', '>', '>='].includes(peek().value)) {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseShift(), loc: left.loc };
    }
    return left;
  };

  const parseShift = (): ExprNode => {
    let left = parseAdditive();
    while (peek().value === '<<' || peek().value === '>>') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseAdditive(), loc: left.loc };
    }
    return left;
  };

  const parseAdditive = (): ExprNode => {
    let left = parseMultiplicative();
    while (peek().value === '+' || peek().value === '-') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseMultiplicative(), loc: left.loc };
    }
    return left;
  };

  const parseMultiplicative = (): ExprNode => {
    let left = parseUnary();
    while (peek().value === '*' || peek().value === '/' || peek().value === '%') {
      const op = advance().value;
      left = { kind: 'Binary', op, left, right: parseUnary(), loc: left.loc };
    }
    return left;
  };

  const parseUnary = (): ExprNode => {
    const tok = peek();

    // C-style cast: (int)x, (float)y, (double)z
    if (tok.value === '(' && TYPE_KEYWORDS.has(peek(1).value)) {
      const save = pos;
      advance(); // (
      const targetType = parseTypeName();
      while (match('*')) {
        // pointer cast
      }
      if (match(')')) {
        const arg = parseUnary();
        return { kind: 'Cast', targetType, argument: arg, loc: { line: tok.line, column: tok.column } };
      }
      pos = save;
    }

    if (tok.value === '++' || tok.value === '--') {
      advance();
      return {
        kind: 'Update',
        op: tok.value as '++' | '--',
        prefix: true,
        argument: parseUnary(),
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (['+', '-', '!', '~', '&', '*'].includes(tok.value)) {
      advance();
      return {
        kind: 'Unary',
        op: tok.value,
        argument: parseUnary(),
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (tok.value === 'sizeof') {
      advance();
      expect('(');
      let target = '';
      while (!isEOF() && peek().value !== ')') {
        target += advance().value + ' ';
      }
      expect(')');
      return { kind: 'Sizeof', target: target.trim(), loc: { line: tok.line, column: tok.column } };
    }

    return parsePostfix();
  };

  const parsePostfix = (): ExprNode => {
    let expr = parsePrimary();
    while (!isEOF()) {
      if (match('[')) {
        const idx = parseExpression();
        expect(']');
        expr = { kind: 'Index', object: expr, index: idx, loc: expr.loc };
      } else if (peek().value === '.' || peek().value === '->') {
        const isPtr = advance().value === '->';
        const prop = advance().value;
        expr = { kind: 'Member', object: expr, property: prop, isPointer: isPtr, loc: expr.loc };
      } else if (peek().value === '++' || peek().value === '--') {
        const op = advance().value as '++' | '--';
        expr = { kind: 'Update', op, prefix: false, argument: expr, loc: expr.loc };
      } else {
        break;
      }
    }
    return expr;
  };

  const parsePrimary = (): ExprNode => {
    const tok = peek();

    if (tok.type === 'NUMBER') {
      advance();
      const isFloat = tok.value.includes('.') || tok.value.includes('e') || tok.value.includes('E');
      return {
        kind: 'NumberLiteral',
        value: Number(tok.value),
        raw: tok.value,
        isFloat,
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (tok.type === 'STRING') {
      advance();
      // Concatenate adjacent string literals
      let val = tok.value;
      while (peek().type === 'STRING') {
        val += advance().value;
      }
      return { kind: 'StringLiteral', value: val, loc: { line: tok.line, column: tok.column } };
    }

    if (tok.type === 'CHAR') {
      advance();
      return {
        kind: 'CharLiteral',
        value: tok.value,
        code: tok.value.length > 0 ? tok.value.charCodeAt(0) : 0,
        loc: { line: tok.line, column: tok.column },
      };
    }

    if (tok.value === 'true' || tok.value === 'false') {
      advance();
      return { kind: 'BoolLiteral', value: tok.value === 'true', loc: { line: tok.line, column: tok.column } };
    }

    if (tok.value === 'NULL' || tok.value === 'nullptr') {
      advance();
      return { kind: 'NullLiteral', loc: { line: tok.line, column: tok.column } };
    }

    if (match('(')) {
      const expr = parseExpression();
      expect(')');
      return expr;
    }

    // Functional cast: int(x), float(x), double(x)
    if (TYPE_KEYWORDS.has(tok.value) && peek(1).value === '(') {
      const targetType = advance().value;
      expect('(');
      const arg = parseExpression();
      expect(')');
      return { kind: 'Cast', targetType, argument: arg, loc: { line: tok.line, column: tok.column } };
    }

    // std::cout, std::endl, etc.
    if (tok.value === 'std' && peek(1).value === '::') {
      advance();
      advance();
      return parsePrimary();
    }

    if (tok.type === 'IDENT') {
      advance();
      if (peek().value === '(') {
        expect('(');
        const args: ExprNode[] = [];
        if (peek().value !== ')') {
          do {
            args.push(parseAssignment());
          } while (match(','));
        }
        expect(')');
        return { kind: 'Call', callee: tok.value, args, loc: { line: tok.line, column: tok.column } };
      }
      return { kind: 'Ident', name: tok.value, loc: { line: tok.line, column: tok.column } };
    }

    error(tok, `Unexpected token '${tok.value || 'EOF'}' in expression`);
    advance();
    return { kind: 'NumberLiteral', value: 0, raw: '0', isFloat: false, loc: { line: tok.line, column: tok.column } };
  };

  const program = parseProgram();
  return { program, diagnostics, includes: lex.includes };
}
