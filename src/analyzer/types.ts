export type DetectedLanguage =
  | 'Python'
  | 'SQL'
  | 'C#'
  | 'JavaScript'
  | 'TypeScript'
  | 'HTML'
  | 'CSS'
  | 'Java'
  | 'C++';

export type TokenKind =
  | 'keyword'
  | 'builtin'
  | 'identifier'
  | 'string'
  | 'number'
  | 'comment'
  | 'operator'
  | 'punctuation'
  | 'decorator'
  | 'whitespace';

export type SymbolCategory =
  | 'keyword'
  | 'builtin'
  | 'variable'
  | 'function'
  | 'class'
  | 'module'
  | 'method'
  | 'parameter'
  | 'argument'
  | 'attribute'
  | 'table'
  | 'column'
  | 'string'
  | 'number'
  | 'comment'
  | 'operator'
  | 'decorator';

export type LineRole =
  | 'definition'
  | 'modification'
  | 'call'
  | 'read'
  | 'import'
  | 'parameter'
  | 'attribute'
  | 'control_start'
  | 'control_branch'
  | 'control_end';

export interface Token {
  id: string;
  text: string;
  kind: TokenKind;
  line: number; // 1-based
  startCol: number;
  endCol: number;
  category?: SymbolCategory;
  symbolKey?: string;
}

export interface TokenizedLine {
  lineNumber: number;
  raw: string;
  indent: number;
  tokens: Token[];
}

export interface LineReference {
  line: number;
  role: LineRole;
  roleLabel: string;
  description: string;
  snippet: string;
  scope: string;
}

export interface SymbolInfo {
  key: string;
  name: string;
  category: SymbolCategory;
  categoryLabel: string;
  definedAt?: number;
  scope: string;
  inferredType?: string;
  params?: string[];
  docstring?: string;
  references: LineReference[];
}

export interface FunctionSummary {
  name: string;
  line: number;
  endLine: number;
  params: string[];
  docstring?: string;
  calls: string[];
  hasReturn: boolean;
  isMethod: boolean;
  className?: string;
}

export interface ClassSummary {
  name: string;
  line: number;
  endLine: number;
  bases: string[];
  methods: string[];
  attributes: string[];
  docstring?: string;
}

export interface ImportSummary {
  module: string;
  names: string[];
  alias?: string;
  line: number;
}

export interface DefenseQuestion {
  question: string;
  answer: string;
  relatedLines: number[];
}

export interface CodeOverview {
  language: DetectedLanguage;
  title: string;
  purpose: string;
  inputs: string[];
  outputs: string[];
  logicSteps: { title: string; detail: string; lines: number[] }[];
  components: { name: string; category: string; line: number; description: string }[];
  defensePoints: DefenseQuestion[];
  metrics: {
    totalLines: number;
    codeLines: number;
    functions: number;
    classes: number;
    imports: number;
  };
}

export interface AnalysisResult {
  language: DetectedLanguage;
  lines: TokenizedLine[];
  symbols: Record<string, SymbolInfo>;
  functions: FunctionSummary[];
  classes: ClassSummary[];
  imports: ImportSummary[];
  overview: CodeOverview;
}

export interface TokenInspection {
  token: Token;
  categoryLabel: string;
  definition: string;
  analogy: string;
  inferredType?: string;
  references: LineReference[];
}

export interface LineInspection {
  startLine: number;
  endLine: number;
  codePreview: string;
  title: string;
  purpose: string;
  analogy: string;
  references: LineReference[];
}
