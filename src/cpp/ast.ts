export interface Loc {
  line: number;
  column: number;
}

export interface ProgramNode {
  kind: 'Program';
  body: TopLevelNode[];
}

export type TopLevelNode = FunctionDeclNode | StructDeclNode | VarDeclStmtNode;

export interface ParamNode {
  name: string;
  typeName: string;
  isPointer: boolean;
  isArray: boolean;
  isRef: boolean;
  loc: Loc;
}

export interface FunctionDeclNode {
  kind: 'FunctionDecl';
  name: string;
  returnType: string;
  params: ParamNode[];
  body: BlockStmtNode | null; // null for forward declarations
  loc: Loc;
}

export interface StructDeclNode {
  kind: 'StructDecl';
  name: string;
  fields: { name: string; typeName: string; arraySize?: number }[];
  loc: Loc;
}

export type StmtNode =
  | BlockStmtNode
  | VarDeclStmtNode
  | ExprStmtNode
  | IfStmtNode
  | ForStmtNode
  | WhileStmtNode
  | DoWhileStmtNode
  | SwitchStmtNode
  | ReturnStmtNode
  | BreakStmtNode
  | ContinueStmtNode
  | EmptyStmtNode;

export interface BlockStmtNode {
  kind: 'Block';
  statements: StmtNode[];
  loc: Loc;
}

export interface VarDeclarator {
  name: string;
  isPointer: boolean;
  isArray: boolean;
  arrayDims: (ExprNode | null)[];
  init: ExprNode | null;
  loc: Loc;
}

export interface VarDeclStmtNode {
  kind: 'VarDecl';
  typeName: string;
  declarators: VarDeclarator[];
  loc: Loc;
}

export interface ExprStmtNode {
  kind: 'ExprStmt';
  expr: ExprNode;
  loc: Loc;
}

export interface IfStmtNode {
  kind: 'If';
  test: ExprNode;
  consequent: StmtNode;
  alternate: StmtNode | null;
  loc: Loc;
}

export interface ForStmtNode {
  kind: 'For';
  init: StmtNode | null;
  test: ExprNode | null;
  update: ExprNode | null;
  body: StmtNode;
  loc: Loc;
}

export interface WhileStmtNode {
  kind: 'While';
  test: ExprNode;
  body: StmtNode;
  loc: Loc;
}

export interface DoWhileStmtNode {
  kind: 'DoWhile';
  body: StmtNode;
  test: ExprNode;
  loc: Loc;
}

export interface SwitchCaseNode {
  test: ExprNode | null; // null for default
  statements: StmtNode[];
  loc: Loc;
}

export interface SwitchStmtNode {
  kind: 'Switch';
  discriminant: ExprNode;
  cases: SwitchCaseNode[];
  loc: Loc;
}

export interface ReturnStmtNode {
  kind: 'Return';
  argument: ExprNode | null;
  loc: Loc;
}

export interface BreakStmtNode {
  kind: 'Break';
  loc: Loc;
}

export interface ContinueStmtNode {
  kind: 'Continue';
  loc: Loc;
}

export interface EmptyStmtNode {
  kind: 'Empty';
  loc: Loc;
}

export type ExprNode =
  | NumberLiteralNode
  | StringLiteralNode
  | CharLiteralNode
  | BoolLiteralNode
  | NullLiteralNode
  | IdentNode
  | ArrayLiteralNode
  | UnaryExprNode
  | UpdateExprNode
  | BinaryExprNode
  | AssignExprNode
  | TernaryExprNode
  | CallExprNode
  | IndexExprNode
  | MemberExprNode
  | CastExprNode
  | SizeofExprNode;

export interface NumberLiteralNode {
  kind: 'NumberLiteral';
  value: number;
  raw: string;
  isFloat: boolean;
  loc: Loc;
}

export interface StringLiteralNode {
  kind: 'StringLiteral';
  value: string;
  loc: Loc;
}

export interface CharLiteralNode {
  kind: 'CharLiteral';
  value: string;
  code: number;
  loc: Loc;
}

export interface BoolLiteralNode {
  kind: 'BoolLiteral';
  value: boolean;
  loc: Loc;
}

export interface NullLiteralNode {
  kind: 'NullLiteral';
  loc: Loc;
}

export interface IdentNode {
  kind: 'Ident';
  name: string;
  loc: Loc;
}

export interface ArrayLiteralNode {
  kind: 'ArrayLiteral';
  elements: ExprNode[];
  loc: Loc;
}

export interface UnaryExprNode {
  kind: 'Unary';
  op: string;
  argument: ExprNode;
  loc: Loc;
}

export interface UpdateExprNode {
  kind: 'Update';
  op: '++' | '--';
  prefix: boolean;
  argument: ExprNode;
  loc: Loc;
}

export interface BinaryExprNode {
  kind: 'Binary';
  op: string;
  left: ExprNode;
  right: ExprNode;
  loc: Loc;
}

export interface AssignExprNode {
  kind: 'Assign';
  op: string;
  left: ExprNode;
  right: ExprNode;
  loc: Loc;
}

export interface TernaryExprNode {
  kind: 'Ternary';
  test: ExprNode;
  consequent: ExprNode;
  alternate: ExprNode;
  loc: Loc;
}

export interface CallExprNode {
  kind: 'Call';
  callee: string;
  args: ExprNode[];
  loc: Loc;
}

export interface IndexExprNode {
  kind: 'Index';
  object: ExprNode;
  index: ExprNode;
  loc: Loc;
}

export interface MemberExprNode {
  kind: 'Member';
  object: ExprNode;
  property: string;
  isPointer: boolean;
  loc: Loc;
}

export interface CastExprNode {
  kind: 'Cast';
  targetType: string;
  argument: ExprNode;
  loc: Loc;
}

export interface SizeofExprNode {
  kind: 'Sizeof';
  target: string;
  loc: Loc;
}
