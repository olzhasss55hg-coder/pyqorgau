
import {
  ARGUMENT_DUAL_KK,
  BUILTIN_DUAL_KK,
  CATEGORY_LABELS_KK,
  KEYWORD_DUAL_KK,
  METHOD_DUAL_KK,
  MODULE_DUAL_KK,
  OPERATOR_DUAL_KK,
  ROLE_LABELS_KK,
  STRING_LITERAL_DUAL_KK,
} from './kazakhDict';
import { detectLanguage } from './langDetect';
import { tokenizeCode } from './lexer';
import { buildOverview } from './overview';
import type {
  AnalysisResult,
  ClassSummary,
  DetectedLanguage,
  FunctionSummary,
  ImportSummary,
  LineInspection,
  LineReference,
  LineRole,
  SymbolCategory,
  SymbolInfo,
  Token,
  TokenInspection,
  TokenizedLine,
} from './types';

interface ScopeFrame {
  name: string;
  kind: 'module' | 'class' | 'function';
  indent: number;
  startLine: number;
  braceDepth?: number;
  className?: string;
}

const CONTROL_WORDS = new Set([
  'if', 'else', 'elif', 'for', 'foreach', 'while', 'switch', 'catch',
  'try', 'using', 'return', 'new', 'throw', 'sizeof', 'typeof',
]);

function detectBraceMethodDef(codeTokens: Token[]): { name: string; idx: number } | null {
  // e.g. public void PrintResult() { or private int Sum(int a, int b)
  if (codeTokens.some((t) => t.text === '=' || t.text === ';')) return null;
  const openIdx = codeTokens.findIndex((t) => t.text === '(');
  if (openIdx < 2) return null;
  const nameTok = codeTokens[openIdx - 1];
  if (nameTok.kind !== 'identifier' || CONTROL_WORDS.has(nameTok.text)) return null;
  // Must have a close paren
  const closeIdx = codeTokens.findIndex((t, idx) => idx > openIdx && t.text === ')');
  if (closeIdx === -1) return null;
  return { name: nameTok.text, idx: openIdx - 1 };
}

function detectArrowFnDef(codeTokens: Token[]): { name: string; idx: number } | null {
  // e.g. const sum = (a, b) => ...
  if (!codeTokens.some((t) => t.text === '=>')) return null;
  const eqIdx = codeTokens.findIndex((t) => t.text === '=');
  if (eqIdx < 1) return null;
  const nameTok = codeTokens[eqIdx - 1];
  if (nameTok.kind !== 'identifier') return null;
  return { name: nameTok.text, idx: eqIdx - 1 };
}

function nonWsTokens(line: TokenizedLine): Token[] {
  return line.tokens.filter((t) => t.kind !== 'whitespace' && t.kind !== 'comment');
}

function findTopLevelAssignIdx(codeTokens: Token[]): number {
  let depth = 0;
  for (let i = 0; i < codeTokens.length; i++) {
    const t = codeTokens[i].text;
    if (t === '(' || t === '[' || t === '{') depth++;
    else if (t === ')' || t === ']' || t === '}') depth = Math.max(0, depth - 1);
    else if (
      depth === 0 &&
      (t === '=' || t === '+=' || t === '-=' || t === '*=' || t === '/=')
    ) {
      return i;
    }
  }
  return -1;
}

function isInsideParensAt(codeTokens: Token[], idx: number): boolean {
  let depth = 0;
  for (let i = 0; i < idx; i++) {
    const t = codeTokens[i].text;
    if (t === '(') depth++;
    else if (t === ')') depth = Math.max(0, depth - 1);
  }
  return depth > 0;
}

function inferTypeFromTokens(rhsTokens: Token[]): string | undefined {
  if (rhsTokens.length === 0) return undefined;
  const first = rhsTokens[0];
  if (first.kind === 'string') return 'жол (str)';
  if (first.kind === 'number') {
    return first.text.includes('.') ? 'нақты сан (float)' : 'бүтін сан (int)';
  }
  if (first.text === 'True' || first.text === 'False' || first.text === 'true' || first.text === 'false') {
    return 'логикалық мән (bool)';
  }
  if (first.text === 'None' || first.text === 'null') return 'бос мән (None/null)';
  if (first.text === '[') return 'тізім / массив';
  if (first.text === '{') return 'сөздік / объект';
  if (first.text === '(') return 'кортеж (tuple)';
  if (first.text === 'open') return 'файл объектісі';
  if (first.text === 'list' || first.text === 'sorted' || first.text === 'range') return 'тізім / тізбек';
  if (first.text === 'int') return 'бүтін сан (int)';
  if (first.text === 'float') return 'нақты сан (float)';
  if (first.text === 'str') return 'жол (str)';
  if (first.text === 'input') return 'пайдаланушы енгізген жол';
  if (rhsTokens.some((t) => t.text === 'connect')) return 'SQLite дерекқор байланысы';
  if (rhsTokens.some((t) => t.text === 'cursor')) return 'SQLite курсор объектісі';
  if (rhsTokens.some((t) => t.text === 'load' || t.text === 'loads')) return 'JSON деректері (dict/list)';
  if (rhsTokens.some((t) => t.text === 'fetchall')) return 'SQL сұраныс нәтижелерінің тізімі';
  return undefined;
}

function extractParams(tokens: Token[]): string[] {
  const openIdx = tokens.findIndex((t) => t.text === '(');
  if (openIdx === -1) return [];
  let depth = 0;
  let closeIdx = -1;
  for (let i = openIdx; i < tokens.length; i++) {
    if (tokens[i].text === '(') depth++;
    else if (tokens[i].text === ')') {
      depth--;
      if (depth === 0) {
        closeIdx = i;
        break;
      }
    }
  }
  if (closeIdx === -1) return [];

  const params: string[] = [];
  let innerDepth = 0;
  let expectParamName = true;
  for (let i = openIdx + 1; i < closeIdx; i++) {
    const t = tokens[i];
    if (t.text === '(' || t.text === '[' || t.text === '{') innerDepth++;
    else if (t.text === ')' || t.text === ']' || t.text === '}') innerDepth--;
    else if (innerDepth === 0 && t.text === ',') {
      expectParamName = true;
    } else if (innerDepth === 0 && expectParamName) {
      if (t.text === '*' || t.text === '**') continue;
      if (t.kind === 'identifier' || t.kind === 'builtin') {
        params.push(t.text);
        expectParamName = false;
      }
    }
  }
  return params;
}

function buildSpecificRefDescription(
  lineNum: number,
  name: string,
  role: LineRole,
  rawLine: string
): string {
  const trimmed = rawLine.trim();
  const short = trimmed.length > 52 ? `${trimmed.slice(0, 49)}...` : trimmed;
  switch (role) {
    case 'import':
      return `${lineNum}-жолда «${short}» арқылы кодқа қосылған`;
    case 'definition':
      return `${lineNum}-жолда «${short}» ретінде анықталған`;
    case 'modification':
      return `${lineNum}-жолда «${short}» арқылы мәні жаңартылған`;
    case 'call':
      return `${lineNum}-жолда «${short}» түрінде шақырылған`;
    case 'parameter':
      return `${lineNum}-жолда функция параметрі ретінде берілген`;
    case 'attribute':
      return `${lineNum}-жолда «${name}» қасиетіне жүгінген`;
    case 'control_end':
      return `${lineNum}-жолда нәтижені қайтару/тоқтату үшін қолданылған`;
    case 'control_branch':
      return `${lineNum}-жолда балама тармақ ретінде жазылған`;
    case 'control_start':
      return `${lineNum}-жолда «${short}» шартын/циклін бастайды`;
    default:
      return `${lineNum}-жолда «${short}» ішінде қолданылған`;
  }
}

export function analyzeCode(
  source: string,
  filename?: string
): AnalysisResult {
  const language: DetectedLanguage = detectLanguage(source, filename);
  const lines = tokenizeCode(source, language);
  const symbols: Record<string, SymbolInfo> = {};
  const functions: FunctionSummary[] = [];
  const classes: ClassSummary[] = [];
  const imports: ImportSummary[] = [];

  const scopeStack: ScopeFrame[] = [
    { name: 'module', kind: 'module', indent: -1, startLine: 1 },
  ];

  const fnMap = new Map<string, FunctionSummary>();
  const classMap = new Map<string, ClassSummary>();
  const importedNames = new Set<string>();

  const currentScope = (): ScopeFrame => scopeStack[scopeStack.length - 1];
  const currentScopeLabel = (): string => {
    const s = currentScope();
    if (s.kind === 'module') return 'Негізгі модуль';
    if (s.kind === 'class') return `Класс ${s.name}`;
    return s.className ? `${s.className}.${s.name}()` : `${s.name}()`;
  };

  const ensureSymbol = (
    key: string,
    name: string,
    category: SymbolCategory,
    scope: string
  ): SymbolInfo => {
    if (!symbols[key]) {
      symbols[key] = {
        key,
        name,
        category,
        categoryLabel: CATEGORY_LABELS_KK[category],
        scope,
        references: [],
      };
    }
    return symbols[key];
  };

  const addReference = (
    key: string,
    lineNum: number,
    role: LineRole,
    snippet: string,
    scope: string
  ) => {
    const sym = symbols[key];
    if (!sym) return;
    const existing = sym.references.find(
      (r) => r.line === lineNum && r.role === role
    );
    if (!existing) {
      sym.references.push({
        line: lineNum,
        role,
        roleLabel: ROLE_LABELS_KK[role],
        description: buildSpecificRefDescription(lineNum, sym.name, role, snippet),
        snippet: snippet.trim(),
        scope,
      });
    }
  };

  const isBraceLang =
    language === 'C#' ||
    language === 'Java' ||
    language === 'C++' ||
    language === 'JavaScript' ||
    language === 'TypeScript';

  let braceDepth = 0;

  const localKey = (name: string, scope: ScopeFrame): string =>
    scope.kind === 'function' ? `local:${scope.startLine}:${name}` : `sym:${name}`;

  const resolveSymKey = (name: string, scope: ScopeFrame): string => {
    const lKey = localKey(name, scope);
    if (symbols[lKey]) return lKey;
    return `sym:${name}`;
  };

  // Pass 1: Structure extraction
  for (let i = 0; i < lines.length; i++) {
    const lineObj = lines[i];
    const codeTokens = nonWsTokens(lineObj);
    if (codeTokens.length === 0) continue;

    if (!isBraceLang) {
      while (
        scopeStack.length > 1 &&
        lineObj.indent <= scopeStack[scopeStack.length - 1].indent
      ) {
        const popped = scopeStack.pop()!;
        if (popped.kind === 'function') {
          const fn = fnMap.get(`${popped.startLine}:${popped.name}`);
          if (fn) fn.endLine = lineObj.lineNumber - 1;
        } else if (popped.kind === 'class') {
          const cls = classMap.get(`${popped.startLine}:${popped.name}`);
          if (cls) cls.endLine = lineObj.lineNumber - 1;
        }
      }
    }

    const lineOpenBraces = codeTokens.filter((t) => t.text === '{').length;
    const lineCloseBraces = codeTokens.filter((t) => t.text === '}').length;

    const first = codeTokens[0];
    const scopeLabel = currentScopeLabel();

    // Imports (Python / JS / C# using)
    if (first.text === 'import' || first.text === 'using') {
      let idx = 1;
      while (idx < codeTokens.length) {
        const modTok = codeTokens[idx];
        if (modTok && modTok.kind === 'identifier') {
          let alias: string | undefined;
          let nextIdx = idx + 1;
          while (nextIdx < codeTokens.length && codeTokens[nextIdx].text === '.') {
            nextIdx += 2;
          }
          if (
            nextIdx < codeTokens.length &&
            codeTokens[nextIdx].text === 'as' &&
            codeTokens[nextIdx + 1]
          ) {
            alias = codeTokens[nextIdx + 1].text;
            nextIdx += 2;
          }
          const boundName = alias || modTok.text;
          importedNames.add(boundName);
          imports.push({
            module: modTok.text,
            names: [boundName],
            alias,
            line: lineObj.lineNumber,
          });
          const key = `sym:${boundName}`;
          const sym = ensureSymbol(key, boundName, 'module', 'Модуль');
          sym.definedAt = sym.definedAt ?? lineObj.lineNumber;
          idx = nextIdx + 1;
        } else {
          idx++;
        }
      }
      continue;
    }

    if (first.text === 'from') {
      const importKwIdx = codeTokens.findIndex((t) => t.text === 'import');
      if (importKwIdx > 1) {
        const modName = codeTokens.slice(1, importKwIdx).map((t) => t.text).join('');
        const importedList: string[] = [];
        for (let k = importKwIdx + 1; k < codeTokens.length; k++) {
          const t = codeTokens[k];
          if (t.text === 'as' && codeTokens[k + 1]) {
            const aliasName = codeTokens[k + 1].text;
            importedList.push(aliasName);
            importedNames.add(aliasName);
            const sym = ensureSymbol(`sym:${aliasName}`, aliasName, 'module', 'Модуль');
            sym.definedAt = sym.definedAt ?? lineObj.lineNumber;
            k++;
          } else if (t.kind === 'identifier' && codeTokens[k + 1]?.text !== 'as') {
            importedList.push(t.text);
            importedNames.add(t.text);
            const sym = ensureSymbol(`sym:${t.text}`, t.text, 'function', 'Импортталған');
            sym.definedAt = sym.definedAt ?? lineObj.lineNumber;
          }
        }
        imports.push({
          module: modName,
          names: importedList,
          line: lineObj.lineNumber,
        });
      }
      continue;
    }

    // Class definition
    const classIdx = codeTokens.findIndex((t) => t.text === 'class');
    if (classIdx !== -1 && codeTokens[classIdx + 1]?.kind === 'identifier') {
      const clsName = codeTokens[classIdx + 1].text;
      const clsSummary: ClassSummary = {
        name: clsName,
        line: lineObj.lineNumber,
        endLine: lines.length,
        bases: [],
        methods: [],
        attributes: [],
      };
      classes.push(clsSummary);
      classMap.set(`${lineObj.lineNumber}:${clsName}`, clsSummary);

      const sym = ensureSymbol(`sym:${clsName}`, clsName, 'class', scopeLabel);
      sym.definedAt = lineObj.lineNumber;

      scopeStack.push({
        name: clsName,
        kind: 'class',
        indent: lineObj.indent,
        startLine: lineObj.lineNumber,
        braceDepth: braceDepth + (lineOpenBraces > 0 ? 1 : 1),
      });
      braceDepth += lineOpenBraces - lineCloseBraces;
      continue;
    }

    // Function / method definition (Python def, JS function, arrow fn, C#/Java method)
    const defIdx =
      first.text === 'def' || first.text === 'function'
        ? 0
        : first.text === 'async' &&
          (codeTokens[1]?.text === 'def' || codeTokens[1]?.text === 'function')
          ? 1
          : -1;
    const arrowDef = defIdx === -1 ? detectArrowFnDef(codeTokens) : null;
    const braceMethodDef =
      defIdx === -1 && !arrowDef && isBraceLang
        ? detectBraceMethodDef(codeTokens)
        : null;

    if (
      (defIdx !== -1 && codeTokens[defIdx + 1]) ||
      arrowDef ||
      braceMethodDef
    ) {
      const fnName =
        defIdx !== -1
          ? codeTokens[defIdx + 1].text
          : arrowDef
            ? arrowDef.name
            : braceMethodDef!.name;
      const params = extractParams(codeTokens);
      const parent = currentScope();
      const isMethod = parent.kind === 'class';
      const className = isMethod ? parent.name : undefined;

      const fnSummary: FunctionSummary = {
        name: fnName,
        line: lineObj.lineNumber,
        endLine: lines.length,
        params,
        calls: [],
        hasReturn: false,
        isMethod,
        className,
      };
      functions.push(fnSummary);
      fnMap.set(`${lineObj.lineNumber}:${fnName}`, fnSummary);

      if (isMethod && className) {
        const cls = classes.find((c) => c.name === className);
        if (cls) cls.methods.push(fnName);
      }

      const key = isMethod ? `method:${fnName}` : `sym:${fnName}`;
      const sym = ensureSymbol(key, fnName, isMethod ? 'method' : 'function', scopeLabel);
      sym.definedAt = lineObj.lineNumber;
      sym.params = params;

      const fnScopeFrame: ScopeFrame = {
        name: fnName,
        kind: 'function',
        indent: lineObj.indent,
        startLine: lineObj.lineNumber,
        braceDepth: braceDepth + 1,
        className,
      };

      for (const p of params) {
        const pSym = ensureSymbol(
          localKey(p, fnScopeFrame),
          p,
          'parameter',
          isMethod ? `${className}.${fnName}()` : `${fnName}()`
        );
        if (!pSym.definedAt) pSym.definedAt = lineObj.lineNumber;
      }

      scopeStack.push(fnScopeFrame);
      braceDepth += lineOpenBraces - lineCloseBraces;
      continue;
    }

    // Docstring
    if (
      codeTokens.length === 1 &&
      first.kind === 'string' &&
      (first.text.startsWith('"""') || first.text.startsWith("'''"))
    ) {
      const cur = currentScope();
      const cleanDoc = first.text.replace(/^("""|''')|("""|''')$/g, '').trim();
      if (cur.kind === 'function') {
        const fn = fnMap.get(`${cur.startLine}:${cur.name}`);
        if (fn && !fn.docstring) fn.docstring = cleanDoc;
        const sym = symbols[cur.className ? `method:${cur.name}` : `sym:${cur.name}`];
        if (sym && !sym.docstring) sym.docstring = cleanDoc;
      } else if (cur.kind === 'class') {
        const cls = classMap.get(`${cur.startLine}:${cur.name}`);
        if (cls && !cls.docstring) cls.docstring = cleanDoc;
        const sym = symbols[`sym:${cur.name}`];
        if (sym && !sym.docstring) sym.docstring = cleanDoc;
      }
    }

    if (first.text === 'return') {
      const cur = currentScope();
      if (cur.kind === 'function') {
        const fn = fnMap.get(`${cur.startLine}:${cur.name}`);
        if (fn) fn.hasReturn = true;
      }
    }

    if (first.text === 'for') {
      const inIdx = codeTokens.findIndex((t) => t.text === 'in');
      if (inIdx > 1) {
        for (let k = 1; k < inIdx; k++) {
          const t = codeTokens[k];
          if (t.kind === 'identifier') {
            const sym = ensureSymbol(localKey(t.text, currentScope()), t.text, 'variable', scopeLabel);
            sym.definedAt = sym.definedAt ?? lineObj.lineNumber;
          }
        }
      }
    }

    if (first.text === 'with' || first.text === 'except') {
      const asIdx = codeTokens.findIndex((t) => t.text === 'as');
      if (asIdx !== -1 && codeTokens[asIdx + 1]?.kind === 'identifier') {
        const varTok = codeTokens[asIdx + 1];
        const sym = ensureSymbol(localKey(varTok.text, currentScope()), varTok.text, 'variable', scopeLabel);
        sym.definedAt = sym.definedAt ?? lineObj.lineNumber;
        if (first.text === 'with') {
          sym.inferredType = inferTypeFromTokens(codeTokens.slice(1, asIdx));
        }
      }
    }

    // Variable assignment (only top-level '=' outside parentheses)
    const assignIdx = findTopLevelAssignIdx(codeTokens);
    if (assignIdx > 0) {
      if (
        assignIdx >= 3 &&
        codeTokens[0].text === 'self' &&
        codeTokens[1].text === '.' &&
        codeTokens[2].kind === 'identifier'
      ) {
        const attrName = codeTokens[2].text;
        const cur = currentScope();
        if (cur.className) {
          const cls = classes.find((c) => c.name === cur.className);
          if (cls && !cls.attributes.includes(attrName)) cls.attributes.push(attrName);
        }
        const sym = ensureSymbol(`attr:${attrName}`, attrName, 'attribute', scopeLabel);
        sym.definedAt = sym.definedAt ?? lineObj.lineNumber;
        sym.inferredType =
          sym.inferredType ?? inferTypeFromTokens(codeTokens.slice(assignIdx + 1));
      } else {
        for (let k = 0; k < assignIdx; k++) {
          const t = codeTokens[k];
          if (t.kind === 'identifier' && codeTokens[k + 1]?.text !== '.') {
            const sym = ensureSymbol(localKey(t.text, currentScope()), t.text, 'variable', scopeLabel);
            if (sym.definedAt === undefined) sym.definedAt = lineObj.lineNumber;
            if (!sym.inferredType && codeTokens[assignIdx].text === '=') {
              sym.inferredType = inferTypeFromTokens(codeTokens.slice(assignIdx + 1));
            }
          }
        }
      }
    }

    if (isBraceLang) {
      braceDepth = Math.max(0, braceDepth + lineOpenBraces - lineCloseBraces);
      while (
        scopeStack.length > 1 &&
        scopeStack[scopeStack.length - 1].braceDepth !== undefined &&
        braceDepth < scopeStack[scopeStack.length - 1].braceDepth!
      ) {
        const popped = scopeStack.pop()!;
        if (popped.kind === 'function') {
          const fn = fnMap.get(`${popped.startLine}:${popped.name}`);
          if (fn) fn.endLine = lineObj.lineNumber;
        } else if (popped.kind === 'class') {
          const cls = classMap.get(`${popped.startLine}:${popped.name}`);
          if (cls) cls.endLine = lineObj.lineNumber;
        }
      }
    }
  }

  while (scopeStack.length > 1) {
    const popped = scopeStack.pop()!;
    if (popped.kind === 'function') {
      const fn = fnMap.get(`${popped.startLine}:${popped.name}`);
      if (fn) fn.endLine = lines.length;
    } else if (popped.kind === 'class') {
      const cls = classMap.get(`${popped.startLine}:${popped.name}`);
      if (cls) cls.endLine = lines.length;
    }
  }

  // Pass 2: Token annotation and reference collection
  const pass2ScopeStack: ScopeFrame[] = [
    { name: 'module', kind: 'module', indent: -1, startLine: 1 },
  ];
  let pass2BraceDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineObj = lines[i];
    const codeTokens = nonWsTokens(lineObj);
    if (codeTokens.length === 0) continue;

    if (!isBraceLang) {
      while (
        pass2ScopeStack.length > 1 &&
        lineObj.indent <= pass2ScopeStack[pass2ScopeStack.length - 1].indent
      ) {
        pass2ScopeStack.pop();
      }
    }

    const lineOpenBraces = codeTokens.filter((t) => t.text === '{').length;
    const lineCloseBraces = codeTokens.filter((t) => t.text === '}').length;

    const curScope = pass2ScopeStack[pass2ScopeStack.length - 1];
    const scopeLabel =
      curScope.kind === 'module'
        ? 'Негізгі модуль'
        : curScope.className
          ? `${curScope.className}.${curScope.name}()`
          : `${curScope.name}()`;

    const first = codeTokens[0];
    const classIdx2 = codeTokens.findIndex((t) => t.text === 'class');
    const defIdx2 =
      first.text === 'def' || first.text === 'function'
        ? 0
        : first.text === 'async' &&
          (codeTokens[1]?.text === 'def' || codeTokens[1]?.text === 'function')
          ? 1
          : -1;
    const arrowDef2 = defIdx2 === -1 ? detectArrowFnDef(codeTokens) : null;
    const braceMethod2 =
      defIdx2 === -1 && !arrowDef2 && isBraceLang
        ? detectBraceMethodDef(codeTokens)
        : null;

    if (classIdx2 !== -1 && codeTokens[classIdx2 + 1]?.kind === 'identifier') {
      pass2ScopeStack.push({
        name: codeTokens[classIdx2 + 1].text,
        kind: 'class',
        indent: lineObj.indent,
        startLine: lineObj.lineNumber,
        braceDepth: pass2BraceDepth + 1,
      });
    } else if (
      (defIdx2 !== -1 && codeTokens[defIdx2 + 1]) ||
      arrowDef2 ||
      braceMethod2
    ) {
      const fnName2 =
        defIdx2 !== -1
          ? codeTokens[defIdx2 + 1].text
          : arrowDef2
            ? arrowDef2.name
            : braceMethod2!.name;
      pass2ScopeStack.push({
        name: fnName2,
        kind: 'function',
        indent: lineObj.indent,
        startLine: lineObj.lineNumber,
        braceDepth: pass2BraceDepth + 1,
        className: curScope.kind === 'class' ? curScope.name : undefined,
      });
    }

    const activeScopeForLine = pass2ScopeStack[pass2ScopeStack.length - 1];

    const assignIdx = findTopLevelAssignIdx(codeTokens);

    for (let tIdx = 0; tIdx < codeTokens.length; tIdx++) {
      const tok = codeTokens[tIdx];
      const prev = codeTokens[tIdx - 1];
      const next = codeTokens[tIdx + 1];

      if (tok.kind === 'keyword') {
        tok.category = 'keyword';
        tok.symbolKey = `kw:${tok.text}`;
        ensureSymbol(tok.symbolKey, tok.text, 'keyword', 'Тіл синтаксисі');
        addReference(
          tok.symbolKey,
          lineObj.lineNumber,
          tok.text === 'return' || tok.text === 'break' || tok.text === 'continue'
            ? 'control_end'
            : tok.text === 'elif' || tok.text === 'else' || tok.text === 'except' || tok.text === 'finally'
              ? 'control_branch'
              : 'control_start',
          lineObj.raw,
          scopeLabel
        );
        continue;
      }

      if (tok.kind === 'builtin') {
        tok.category = 'builtin';
        tok.symbolKey = `bi:${tok.text}`;
        ensureSymbol(tok.symbolKey, tok.text, 'builtin', 'Кіріктірілген');
        addReference(
          tok.symbolKey,
          lineObj.lineNumber,
          next?.text === '(' ? 'call' : 'read',
          lineObj.raw,
          scopeLabel
        );
        continue;
      }

      if (tok.kind === 'decorator') {
        tok.category = 'decorator';
        tok.symbolKey = `dec:${tok.text}`;
        ensureSymbol(tok.symbolKey, tok.text, 'decorator', scopeLabel);
        addReference(tok.symbolKey, lineObj.lineNumber, 'definition', lineObj.raw, scopeLabel);
        continue;
      }

      if (
        tok.kind === 'string' ||
        tok.kind === 'number' ||
        tok.kind === 'comment' ||
        tok.kind === 'operator'
      ) {
        tok.category = tok.kind;
        continue;
      }

      if (tok.kind === 'identifier') {
        // Keyword argument inside a call: e.g. open(..., encoding="utf-8")
        if (
          first.text !== 'def' &&
          first.text !== 'function' &&
          next?.text === '=' &&
          isInsideParensAt(codeTokens, tIdx)
        ) {
          const argKey = `arg:${tok.text}`;
          tok.category = 'argument';
          tok.symbolKey = argKey;
          ensureSymbol(argKey, tok.text, 'argument', scopeLabel);
          addReference(argKey, lineObj.lineNumber, 'parameter', lineObj.raw, scopeLabel);
          continue;
        }

        if (prev?.text === '.') {
          const isCall = next?.text === '(';
          const attrKey = symbols[`attr:${tok.text}`]
            ? `attr:${tok.text}`
            : symbols[`method:${tok.text}`]
              ? `method:${tok.text}`
              : isCall
                ? `method:${tok.text}`
                : `attr:${tok.text}`;
          const cat: SymbolCategory = isCall ? 'method' : 'attribute';
          tok.category = cat;
          tok.symbolKey = attrKey;
          ensureSymbol(attrKey, tok.text, cat, scopeLabel);
          const role: LineRole =
            assignIdx !== -1 && tIdx < assignIdx
              ? 'definition'
              : isCall
                ? 'call'
                : 'attribute';
          addReference(attrKey, lineObj.lineNumber, role, lineObj.raw, scopeLabel);
          continue;
        }

        // SQL identifiers: table vs column
        if (language === 'SQL') {
          const prevUpper = prev?.text.toUpperCase();
          const isTable =
            prevUpper === 'FROM' ||
            prevUpper === 'JOIN' ||
            prevUpper === 'INTO' ||
            prevUpper === 'UPDATE' ||
            prevUpper === 'TABLE';
          const sqlCat: SymbolCategory = isTable ? 'table' : 'column';
          const sqlKey = `sql:${sqlCat}:${tok.text}`;
          tok.category = sqlCat;
          tok.symbolKey = sqlKey;
          ensureSymbol(sqlKey, tok.text, sqlCat, 'SQL сұранысы');
          addReference(sqlKey, lineObj.lineNumber, 'read', lineObj.raw, 'SQL');
          continue;
        }

        const methodKey = `method:${tok.text}`;
        const scopedSymKey = resolveSymKey(tok.text, activeScopeForLine);
        const isDefLine =
          (defIdx2 !== -1 && tIdx === defIdx2 + 1) ||
          (arrowDef2 && tIdx === arrowDef2.idx) ||
          (braceMethod2 && tIdx === braceMethod2.idx);
        const chosenKey =
          (isDefLine && curScope.kind === 'class') ||
            (symbols[methodKey] && !symbols[scopedSymKey])
            ? methodKey
            : scopedSymKey;

        const existingSym = symbols[chosenKey];
        const isCall = next?.text === '(';

        if (existingSym) {
          tok.category = existingSym.category;
          tok.symbolKey = chosenKey;
        } else {
          const fallbackCat: SymbolCategory = isCall
            ? 'function'
            : importedNames.has(tok.text)
              ? 'module'
              : 'variable';
          tok.category = fallbackCat;
          tok.symbolKey = chosenKey;
          ensureSymbol(chosenKey, tok.text, fallbackCat, scopeLabel);
        }

        let role: LineRole = 'read';
        if (first.text === 'import' || first.text === 'from' || first.text === 'using') {
          role = 'import';
        } else if (
          isDefLine ||
          (classIdx2 !== -1 && tIdx === classIdx2 + 1)
        ) {
          role = 'definition';
        } else if (defIdx2 !== -1 && tIdx > defIdx2 + 1) {
          role = 'parameter';
        } else if (braceMethod2 && tIdx > braceMethod2.idx) {
          role = 'parameter';
        } else if (first.text === 'for' && tIdx === 1) {
          role = 'definition';
        } else if (
          (first.text === 'with' || first.text === 'except') &&
          prev?.text === 'as'
        ) {
          role = 'definition';
        } else if (assignIdx !== -1 && tIdx < assignIdx) {
          const op = codeTokens[assignIdx].text;
          role =
            op === '=' && existingSym?.definedAt === lineObj.lineNumber
              ? 'definition'
              : 'modification';
        } else if (isCall) {
          role = 'call';
        }

        addReference(chosenKey, lineObj.lineNumber, role, lineObj.raw, scopeLabel);
      }
    }

    if (isBraceLang) {
      pass2BraceDepth = Math.max(0, pass2BraceDepth + lineOpenBraces - lineCloseBraces);
      while (
        pass2ScopeStack.length > 1 &&
        pass2ScopeStack[pass2ScopeStack.length - 1].braceDepth !== undefined &&
        pass2BraceDepth < pass2ScopeStack[pass2ScopeStack.length - 1].braceDepth!
      ) {
        pass2ScopeStack.pop();
      }
    }
  }

  const partialResult: Omit<AnalysisResult, 'overview'> = {
    language,
    lines,
    symbols,
    functions,
    classes,
    imports,
  };

  return {
    ...partialResult,
    overview: buildOverview(partialResult),
  };
}

export function inspectToken(
  analysis: AnalysisResult,
  token: Token
): TokenInspection {
  const sym = token.symbolKey ? analysis.symbols[token.symbolKey] : undefined;
  const cat: SymbolCategory = token.category || 'variable';
  const categoryLabel = CATEGORY_LABELS_KK[cat] || 'Элемент';
  const currentLineRaw = analysis.lines[token.line - 1]?.raw.trim() || '';

  // Keywords
  if (cat === 'keyword') {
    const dual =
      KEYWORD_DUAL_KK[token.text] ||
      KEYWORD_DUAL_KK[token.text.toUpperCase()];
    const techBase =
      dual?.tech ||
      `${analysis.language} тіліндегі «${token.text}» қызметтік кілт сөзі.`;
    const lineSpecific = currentLineRaw
      ? ` Мына ${token.line}-жолда «${currentLineRaw}» командасының негізгі бөлігі ретінде тұр.`
      : '';
    return {
      token,
      categoryLabel:
        analysis.language === 'SQL' ? 'SQL командасы' : categoryLabel,
      definition: techBase + lineSpecific,
      analogy:
        dual?.simple ||
        `Бұл сөз бағдарламаға нақты қандай әрекет жасау керектігін бұйыратын белгі сөз.`,
      references: sym?.references ?? [],
    };
  }

  // Built-ins
  if (cat === 'builtin') {
    const dual =
      BUILTIN_DUAL_KK[token.text] ||
      BUILTIN_DUAL_KK[token.text.toUpperCase()];
    return {
      token,
      categoryLabel,
      definition:
        (dual?.tech ||
          `${analysis.language} тілінің кіріктірілген «${token.text}» функциясы.`) +
        ` ${token.line}-жолда «${currentLineRaw}» өрнегінде орындалады.`,
      analogy:
        dual?.simple ||
        `Тілдің өзінде бұрыннан бар дайын құрал — қосымша модуль қоспай-ақ бірден қолдана бересің.`,
      references: sym?.references ?? [],
    };
  }

  // String
  if (cat === 'string') {
    const isDocstring =
      token.text.startsWith('"""') || token.text.startsWith("'''");
    const isFString = /^[fF]/.test(token.text);
    const unquoted = token.text
      .replace(/^[fFrRbBuU]{0,2}("""|'''|"|')/, '')
      .replace(/("""|'''|"|')$/, '');
    const knownStr = STRING_LITERAL_DUAL_KK[unquoted.toLowerCase()] || STRING_LITERAL_DUAL_KK[unquoted];
    const isDictKey = new RegExp(`\\[\\s*['"]${unquoted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]\\s*\\]`).test(currentLineRaw);

    let def = '';
    let simple = '';
    if (isDocstring) {
      def = `Функцияның немесе кластың не істейтінін сипаттайтын ресми құжаттама мәтіні (docstring). ${token.line}-жолда кодты оқыған адамға түсінікті болуы үшін тұр.`;
      simple = 'Дәрінің қорабындағы нұсқаулық сияқты — кодтың не істейтінін түсіндіріп тұрады.';
    } else if (knownStr) {
      def = `${knownStr.tech} (${token.line}-жолда «${currentLineRaw}» ішінде қолданылған).`;
      simple = knownStr.simple;
    } else if (isDictKey) {
      def = `Сөздік (dict) ішінен «${unquoted}» кілтіне сәйкес мәнді алу үшін көрсетілген жол литералы (${token.line}-жол).`;
      simple = `Анкетадағы «${unquoted}» деген бағанның атын атап, ішіндегі мәнін суырып алу.`;
    } else if (isFString) {
      def = `f-string (пішімделген жол): {} жақшаларының ішіне айнымалы мәндерін тікелей қойып, дайын хабарлама құрастыру үшін ${token.line}-жолда тұр.`;
      simple = 'Бос орындары бар дайын бланк сияқты — {} орнына нақты сандар мен аттарды автоматты түрде қойып береді.';
    } else {
      def = `Мәтіндік дерек (string литералы). ${token.line}-жолда файл аты, хабарлама немесе салыстыру мәні ретінде берілген.`;
      simple = 'Тырнақша ішіне алынған кәдімгі мәтін немесе атау.';
    }

    return {
      token,
      categoryLabel: isDocstring ? 'Құжаттама жолы (Docstring)' : categoryLabel,
      definition: def,
      analogy: simple,
      inferredType: 'мәтін (string)',
      references: [
        {
          line: token.line,
          role: 'read',
          roleLabel: 'Қолданылуы',
          description: `${token.line}-жолда «${currentLineRaw}» ішінде мәтін ретінде берілген`,
          snippet: currentLineRaw,
          scope: 'Ағымдағы жол',
        },
      ],
    };
  }

  // Number
  if (cat === 'number') {
    const isFloat = token.text.includes('.');
    return {
      token,
      categoryLabel,
      definition: `${isFloat ? 'Нақты (бөлшек) сан — float типі' : 'Бүтін сан — int типі'}. ${token.line}-жолда есептеу, шектік мән немесе индекс ретінде қолданылған.`,
      analogy: isFloat
        ? 'Үтірі бар дәл өлшем (мысалы, 85.5 балл немесе 12.5 теңге).'
        : 'Санауға арналған бүтін сан (мысалы, 10 адам немесе 85 балл).',
      inferredType: isFloat ? 'float' : 'int',
      references: [
        {
          line: token.line,
          role: 'read',
          roleLabel: 'Қолданылуы',
          description: `${token.line}-жолда сандық мән ретінде берілген`,
          snippet: currentLineRaw,
          scope: 'Ағымдағы жол',
        },
      ],
    };
  }

  // Comment
  if (cat === 'comment') {
    return {
      token,
      categoryLabel,
      definition:
        'Түсініктеме: компьютер бұл жолды орындамайды, тек бағдарламашыға кодтың мағынасын еске салу үшін жазылады.',
      analogy: 'Кітаптың шетіне қарындашпен жазып қойған ескертпе сияқты.',
      references: [],
    };
  }

  // Operator
  if (cat === 'operator') {
    const dual = OPERATOR_DUAL_KK[token.text];
    return {
      token,
      categoryLabel,
      definition:
        (dual?.tech || `Өрнектер арасында амал орындайтын «${token.text}» операторы.`) +
        ` (${token.line}-жол: «${currentLineRaw}»).`,
      analogy:
        dual?.simple || 'Математикадағы +, -, = сияқты амал таңбасы.',
      references: [],
    };
  }

  // Identifiers
  if (sym) {
    let definition = '';
    let analogy = '';

    if (sym.category === 'argument') {
      const dual = ARGUMENT_DUAL_KK[sym.name];
      definition =
        dual?.tech ||
        `«${sym.name}» — функцияны шақыру кезінде нақты баптауды беру үшін қолданылған атаулы аргумент (${token.line}-жол: «${currentLineRaw}»).`;
      analogy =
        dual?.simple ||
        `Функцияға «дәл мына параметрді осылай бапта» деп атын атап берілетін қосымша нұсқау.`;
    } else if (sym.category === 'module') {
      const dual = MODULE_DUAL_KK[sym.name];
      definition =
        dual?.tech ||
        `«${sym.name}» — қосымша мүмкіндіктер беретін сыртқы немесе стандартты модуль.`;
      analogy =
        dual?.simple ||
        `Дайын функциялары бар жеке құралдар жинағы — «${sym.name}» арқылы дайын шешімдерді қолданасың.`;
    } else if (sym.category === 'method') {
      const dual = METHOD_DUAL_KK[sym.name];
      const fn = analysis.functions.find((f) => f.name === sym.name && f.isMethod);
      const lineToks = analysis.lines[token.line - 1]?.tokens.filter(
        (t) => t.kind !== 'whitespace'
      ) ?? [];
      const tokPos = lineToks.findIndex((t) => t.id === token.id);
      const receiver =
        tokPos >= 2 && lineToks[tokPos - 1]?.text === '.'
          ? lineToks[tokPos - 2]?.text
          : undefined;

      if (dual) {
        definition = `${dual.tech} (${token.line}-жолда «${currentLineRaw}» өрнегінде орындалады).`;
        analogy = dual.simple;
      } else if (sym.docstring || fn?.docstring) {
        const doc = sym.docstring || fn?.docstring;
        definition = `${doc} («${sym.name}()» — ${fn?.className ? `${fn.className} класының` : 'кластың'} ${fn?.line ?? token.line}-жолда анықталған әдісі).`;
        analogy = `Бұл ${fn?.className || receiver || 'класс'} деректерімен нақты бір әрекетті орындайтын арнайы команда.`;
      } else {
        const ownerLabel = fn?.className
          ? `«${fn.className}» класының`
          : receiver
            ? `«${receiver}» дерегінің`
            : 'осы бөлімнің';
        definition = `«${sym.name}()» — ${ownerLabel} ${token.line}-жолда «${currentLineRaw}» өрнегінде шақырылған әдісі.`;
        analogy = `«${receiver || fn?.className || 'Дерек'}» ішіндегі «${sym.name}()» командасын іске қосып, қажетті нәтижені алу.`;
      }
    } else if (sym.category === 'table') {
      definition = `«${sym.name}» — SQL дерекқорындағы кесте атауы (${token.line}-жолда «${currentLineRaw}» сұранысында көрсетілген).`;
      analogy = `Деректер сақталатын Excel парағы сияқты — ішінде жолдар мен бағандар орналасқан.`;
    } else if (sym.category === 'column') {
      definition = `«${sym.name}» — дерекқор кестесіндегі баған (өріс) атауы (${token.line}-жолда сұраныста таңдалған немесе сүзгіде қолданылған).`;
      analogy = `Кестедегі «Аты», «Тобы» немесе «Бағасы» деген сияқты жеке баған.`;
    } else if (sym.category === 'function') {
      const fn = analysis.functions.find((f) => f.name === sym.name);
      if (fn) {
        const paramStr = fn.params.length > 0 ? fn.params.join(', ') : 'параметрсіз';
        definition = fn.docstring
          ? `${fn.docstring} (${fn.line}-жолда жарияланған, параметрлері: ${paramStr}).`
          : `«${sym.name}(${paramStr})» — ${fn.line}-жолда анықталған негізгі функция.`;
        analogy = `Бір нақты міндетті атқаратын шағын бөлімше: кіріс дерегін алып, өңдеп, нәтижесін береді.`;
      } else {
        definition = `«${sym.name}()» — ${token.line}-жолда шақырылған функция.`;
        analogy = `Белгілі бір тапсырманы орындауға шақырылған дайын көмекші команда.`;
      }
    } else if (sym.category === 'class') {
      const cls = analysis.classes.find((c) => c.name === sym.name);
      definition = cls?.docstring
        ? cls.docstring
        : `«${sym.name}» — ${cls?.line ?? token.line}-жолда сипатталған класс (${cls?.methods.length ?? 0} әдісі бар).`;
      analogy = `«${sym.name}» — жаңа объектілер жасауға арналған дайын үлгі (шаблон).`;
    } else if (sym.category === 'parameter') {
      if (sym.name === 'self') {
        definition =
          '«self» — кластың нақты ағымдағы объектісіне сілтеме жасайтын бірінші міндетті параметр.';
        analogy =
          '«Менің өзімнің» деген сөз сияқты: әр банк шоты өз теңгерімін (self.balance) басқа шотпен шатастырмай сақтайды.';
      } else {
        definition = `«${sym.name}» — функцияға сырттан дерек қабылдайтын кіріс параметрі. Бұл жолда функцияның негізгі логикасы осы дерекпен жұмыс істеуі үшін тұр.`;
        analogy = `Құрылғыға салынатын шикізат сияқты — функция шақырылған кезде ішіне қандай дерек берілсе, сонымен жұмыс істейді.`;
      }
    } else if (sym.category === 'attribute') {
      definition = `«${sym.name}» — объектінің ішкі қасиеті (атрибуты). Объектінің өз күйін сақтауы үшін қолданылады.`;
      analogy = `Адамның «аты» немесе «жасы» сияқты, объектінің өзіне тиесілі сипаттамасы.`;
    } else {
      const defLine = sym.definedAt ? `${sym.definedAt}-жолда анықталған ` : '';
      const useCount = sym.references.length;
      definition = `«${sym.name}» — ${defLine}деректерді сақтауға және келесі қадамдарда өңдеуге арналған айнымалы (${token.line}-жолда «${currentLineRaw}» ішінде қолданылған, кодта барлығы ${useCount} жерде кездеседі).`;
      analogy = `Ішіне мән салып қоятын атаулы қорапша: керек кезде «${sym.name}» деп атын атап, ішіндегі деректі аласың.`;
    }

    return {
      token,
      categoryLabel,
      definition,
      analogy,
      inferredType: sym.inferredType,
      references: sym.references,
    };
  }

  return {
    token,
    categoryLabel,
    definition: `«${token.text}» — ${token.line}-жолда орналасқан код элементі.`,
    analogy: 'Осы жолдағы команданың құрамдас бөлігі.',
    references: [],
  };
}

function collectLineRangeReferences(
  analysis: AnalysisResult,
  startLine: number,
  endLine: number
): LineReference[] {
  const seen = new Set<string>();
  const refs: LineReference[] = [];

  for (let ln = startLine; ln <= endLine; ln++) {
    const lineObj = analysis.lines[ln - 1];
    if (!lineObj) continue;
    for (const tok of lineObj.tokens) {
      if (!tok.symbolKey || tok.category === 'keyword') continue;
      const sym = analysis.symbols[tok.symbolKey];
      if (!sym) continue;
      for (const r of sym.references) {
        if (r.line >= startLine && r.line <= endLine) continue;
        const key = `${r.line}:${r.role}:${sym.name}`;
        if (!seen.has(key)) {
          seen.add(key);
          refs.push({
            ...r,
            description: `${sym.name} → ${r.description}`,
          });
        }
      }
    }
  }

  return refs.sort((a, b) => a.line - b.line).slice(0, 14);
}

function explainSingleLine(
  analysis: AnalysisResult,
  lineNum: number
): { title: string; purpose: string; analogy: string } {
  const lineObj = analysis.lines[lineNum - 1];
  const raw = lineObj?.raw ?? '';
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      title: 'Бос жол (оқылуды жеңілдету)',
      purpose: `${lineNum}-жол бос қалдырылған. Python-да (PEP 8 стандарты бойынша) функциялар мен логикалық бөліктерді визуалды түрде ажырату үшін қолданылады.`,
      analogy: 'Мәтіндегі азат жол (абзац) сияқты — кодтың оқылуын жеңілдетеді.',
    };
  }

  if (trimmed.startsWith('#') || trimmed.startsWith('--') || trimmed.startsWith('//')) {
    return {
      title: 'Түсініктеме жолы',
      purpose: `Бұл жолды бағдарлама орындамайды — ол тек ${lineNum}-жол маңындағы кодтың мақсатын адамға түсіндіру үшін жазылған.`,
      analogy: 'Дәптердің шетіне қарындашпен жазып қойған ескертпе сияқты.',
    };
  }

  if (trimmed.startsWith('"""') || trimmed.startsWith("'''")) {
    return {
      title: 'Құжаттама жолы (Docstring)',
      purpose: `Функцияның немесе кластың не істейтінін ресми түрде сипаттайтын құжаттама мәтіні. Қорғау кезінде де, help() шақырғанда да осы сипаттама шығады.`,
      analogy: 'Құрылғының қорабындағы қысқаша нұсқаулық сияқты.',
    };
  }

  // __main__ guard
  if (/if\s+__name__\s*==\s*['"]__main__['"]/.test(trimmed)) {
    return {
      title: 'Бағдарламаның негізгі іске қосу нүктесі',
      purpose: 'Бұл шарт файл тікелей іске қосылғанда ғана ішкі кодты орындайды. Егер осы файлды басқа скрипт модуль ретінде импорттаса, ішкі бөлік өздігінен іске қосылмайды.',
      analogy: '«Бұл файлды біреу көмекші ретінде қосты ма, әлде дәл өзін басты бағдарлама ретінде іске қосты ма?» деген тексеріс.',
    };
  }

  // with open(...)
  if (/^with\s+open\s*\(/.test(trimmed)) {
    const hasRead = /['"]r['"]/.test(trimmed);
    const hasWrite = /['"]w['"]/.test(trimmed);
    const hasUtf8 = /utf-8/i.test(trimmed);
    const asMatch = trimmed.match(/\bas\s+([A-Za-z_]\w*)/);
    const handleName = asMatch ? asMatch[1] : 'файл айнымалысы';
    const modeDesc = hasWrite
      ? 'жазу ("w") режимінде'
      : hasRead
        ? 'оқу ("r") режимінде'
        : 'көрсетілген режимде';
    const utfNote = hasUtf8
      ? ' encoding="utf-8" параметрі қазақша әріптер (ә, і, ң, ғ, ү, ұ, қ, ө, һ) мен кириллицаның бұзылмай оқылуы/жазылуы үшін берілген.'
      : '';
    return {
      title: `Файлды қауіпсіз ашу (with open → ${handleName})`,
      purpose: `Файлды ${modeDesc} ашып, оны «${handleName}» айнымалысына байлайды.${utfNote} «with» контекст менеджері блок біткен соң (тіпті қате шықса да) файлды автоматты түрде жабады.`,
      analogy: 'Тоңазытқыш есігін ашып зат алған соң, есік өзі жабылатын жүйе сияқты — файлды жабуды ұмытып кетуден қорғайды.',
    };
  }

  // import / from ... import
  if (/^import\s+/.test(trimmed) || /^from\s+/.test(trimmed) || /^using\s+/.test(trimmed)) {
    const modName = trimmed.replace(/^(import|from|using)\s+/, '').split(/[\s.;]/)[0];
    return {
      title: `Модульді қосу (${modName})`,
      purpose: `«${modName}» кітапханасын осы файлға қосады. Осының арқасында дайын функциялар мен құрылымдарды нөлден жазбай бірден қолдануға болады.`,
      analogy: 'Жұмысты бастамас бұрын дайын құралдар жәшігін үстелге әкеліп қою.',
    };
  }

  // def / class
  if (/^(async\s+)?def\s+([A-Za-z_]\w*)/.test(trimmed)) {
    const fnName = trimmed.match(/def\s+([A-Za-z_]\w*)/)?.[1] || 'функция';
    const fn = analysis.functions.find((f) => f.line === lineNum);
    const paramStr = fn?.params.length ? fn.params.join(', ') : 'параметрсіз';
    return {
      title: `Функцияны жариялау: ${fnName}(${paramStr})`,
      purpose: `«${fnName}» ${fn?.isMethod ? 'әдісін' : 'функциясын'} анықтайды (${fn?.endLine ? `${fn.line}–${fn.endLine}-жолдар` : `${lineNum}-жол`}). ${fn?.docstring ? `Сипаттамасы: ${fn.docstring}` : 'Бір нақты міндетті жеке блокқа бөліп, кодты қайта қолдануға мүмкіндік береді.'}`,
      analogy: 'Дайын рецепт жазып қою сияқты — кейін атын атап шақырған сайын дәл осы әрекеттер тізбегі орындалады.',
    };
  }

  if (/^class\s+([A-Za-z_]\w*)/.test(trimmed) || /\bpublic\s+class\s+([A-Za-z_]\w*)/.test(trimmed)) {
    const clsName = trimmed.match(/class\s+([A-Za-z_]\w*)/)?.[1] || 'Класс';
    return {
      title: `Класты жариялау: ${clsName}`,
      purpose: `«${clsName}» класын (объектілер үлгісін) анықтайды. Деректерді (атрибуттарды) және олармен жұмыс істейтін әдістерді бір құрылымға біріктіреді.`,
      analogy: 'Үйдің сызбасы (чертежы) сияқты — осы үлгі бойынша бірнеше нақты объект жасауға болады.',
    };
  }

  // try / except / finally
  if (/^try\s*:/.test(trimmed) || /^try\s*\{/.test(trimmed)) {
    return {
      title: 'Қатені бақылау блогы (try)',
      purpose: 'Ішінде қате (мысалы, файл табылмауы немесе қате енгізу) туындауы мүмкін кодты қоршап бақылайды, бағдарлама апатты түрде тоқтап қалмауы үшін қойылған.',
      analogy: 'Сақтандыру белдігін тағып алып қадам жасау сияқты.',
    };
  }

  if (/^except\b/.test(trimmed) || /^catch\b/.test(trimmed)) {
    const errType = trimmed.replace(/^(except|catch)\s*/, '').replace(/[:{].*$/, '').trim();
    return {
      title: `Қатені ұстау және өңдеу (${errType || 'кез келген қате'})`,
      purpose: `Егер try блогында ${errType ? `«${errType}» қатесі` : 'қате'} шықса, бағдарламаны құлатпай осы тармаққа өтіп, қауіпсіз түрде өңдейді.`,
      analogy: 'Бірдеңе дұрыс болмай қалғанда дабыл қақпай, тыныш қана «мынадай қате шықты» деп хабарлау.',
    };
  }

  // for / while
  if (/^for\s+/.test(trimmed) || /^foreach\s*\(/.test(trimmed)) {
    return {
      title: 'Цикл (әр элемент бойынша өту)',
      purpose: `Тізбектегі немесе жинақтағы әрбір элементті ретімен алып, ішкі блоктағы амалдарды сол элементке қолданады.`,
      analogy: 'Тізімдегі әр оқушының атын ретімен атап, тексеріп шығу сияқты.',
    };
  }

  if (/^while\s+/.test(trimmed)) {
    return {
      title: 'Шартты цикл (while)',
      purpose: 'Көрсетілген шарт ақиқат (True) болып тұрғанша ішкі кодты қайта-қайта орындай береді.',
      analogy: '«Жасыл шам жанғанша күт» деген сияқты — шарт өзгергенше қайталанады.',
    };
  }

  // if / elif / else
  if (/^if\s+/.test(trimmed) || /^if\s*\(/.test(trimmed)) {
    return {
      title: 'Шартты тексеру (if)',
      purpose: `«${trimmed.replace(/^if\s+/, '').replace(/[:{]$/, '')}» шарты орындалса ғана осы тармақтың ішіндегі кодты іске қосады.`,
      analogy: 'Жол айрығындағы тексеру: егер шарт дұрыс болса ғана осы жолмен жүреді.',
    };
  }

  if (/^elif\b/.test(trimmed) || /^else\s+if\b/.test(trimmed)) {
    return {
      title: 'Балама шарт (elif / else if)',
      purpose: 'Алдыңғы шарт жалған болған кезде келесі қосымша шартты тексереді.',
      analogy: 'Бірінші есік жабық болса, екінші есікті тексеріп көру.',
    };
  }

  if (/^else\s*[:{]?/.test(trimmed)) {
    return {
      title: 'Әдепкі тармақ (else)',
      purpose: 'Жоғарыдағы барлық шарттар орындалмаған жағдайда іске қосылатын соңғы нұсқа.',
      analogy: '«Басқа нұсқалардың ешқайсысы сәйкес келмесе, мынаны істе» деген тармақ.',
    };
  }

  // return / raise
  if (/^return\b/.test(trimmed)) {
    const val = trimmed.replace(/^return\s*/, '').replace(/;$/, '');
    return {
      title: `Нәтижені қайтару (return ${val || 'None'})`,
      purpose: `Функцияның жұмысын осы жерде аяқтап, ${val ? `«${val}» мәнін` : 'бос мәнді'} функцияны шақырған жерге қайтарады.`,
      analogy: 'Тапсырыс дайын болған соң нәтижені тапсырыс берушінің қолына ұстату.',
    };
  }

  if (/^raise\b/.test(trimmed) || /^throw\b/.test(trimmed)) {
    return {
      title: 'Қате тудыру (raise / throw)',
      purpose: 'Жарамсыз дерек немесе қате жағдай байқалғанда бағдарламаны тоқтатып, нақты қате хабарламасын береді.',
      analogy: 'Ереже бұзылған сәтте қызыл дабыл түймесін басу.',
    };
  }

  // Common library calls
  if (/\bjson\.load\b/.test(trimmed)) {
    return {
      title: 'JSON файлынан дерек оқу (json.load)',
      purpose: 'Ашылған JSON файлындағы мәтінді оқып, Python тізіміне немесе сөздігіне (dict/list) айналдырып айнымалыға сақтайды.',
      analogy: 'Файлдағы құрылымдалған жазбаны бағдарлама түсінетін дайын кесте/тізім күйіне көшіру.',
    };
  }

  if (/\bjson\.dump\b/.test(trimmed)) {
    const hasAsciiFalse = /ensure_ascii\s*=\s*False/.test(trimmed);
    return {
      title: 'JSON файлына дерек жазу (json.dump)',
      purpose: `Өңделген Python деректерін JSON форматына айналдырып файлға сақтайды.${hasAsciiFalse ? ' ensure_ascii=False қазақша/кириллица әріптерін \\uXXXX кодына ауыстырмай, таза оқылатын күйде жазу үшін қойылған.' : ''}`,
      analogy: 'Жадта дайындалған тізімді жоғалтпау үшін файлға ұқыптап сақтап қою.',
    };
  }

  if (/\bsqlite3\.connect\b/.test(trimmed) || /\.cursor\s*\(/.test(trimmed) || /\.execute\s*\(/.test(trimmed) || /\.commit\s*\(/.test(trimmed)) {
    if (/\.commit\s*\(/.test(trimmed)) {
      return {
        title: 'Дерекқор өзгерістерін бекіту (commit)',
        purpose: 'INSERT, UPDATE немесе CREATE сұраныстары арқылы жасалған өзгерістерді дискідегі SQLite файлына тұрақты сақтайды (онсыз өзгеріс өшіп кетеді).',
        analogy: 'Құжатты толтырған соң соңғы «Сақтау» батырмасын басып бекіту.',
      };
    }
    if (/\.execute\s*\(/.test(trimmed)) {
      return {
        title: 'SQL сұранысын орындау (execute)',
        purpose: 'Курсор арқылы SQLite дерекқорына SQL командасын (кесте құру, жазба қосу немесе іздеу) жіберіп орындайды.',
        analogy: 'Дерекқорға «мына сұранысты дәл қазір орында» деп бұйрық беру.',
      };
    }
    return {
      title: 'SQLite дерекқорымен байланыс орнату',
      purpose: 'Дерекқор файлына қосылу немесе сұраныстарды орындауға арналған курсор объектісін дайындау.',
      analogy: 'Дерекқор мұрағатының есігін ашып, жұмысқа кірісу.',
    };
  }

  if (/\b(print|Console\.WriteLine|console\.log)\s*\(/.test(trimmed)) {
    return {
      title: 'Нәтижені экранға шығару',
      purpose: `Есептелген мәнді немесе хабарламаны пайдаланушы көруі үшін консольға (экранға) шығарады.`,
      analogy: 'Бағдарлама ішіндегі нәтижені экранға жазып көрсету.',
    };
  }

  // SQL clauses
  if (analysis.language === 'SQL') {
    const upper = trimmed.toUpperCase();
    if (upper.startsWith('SELECT')) {
      return {
        title: 'SQL: Қажетті бағандарды таңдау (SELECT)',
        purpose: 'Дерекқор кестесінен экранға қандай бағандар шығарылатынын көрсетеді.',
        analogy: 'Кестеден тек өзіңе керекті бағандарды таңдап алу.',
      };
    }
    if (upper.startsWith('FROM')) {
      return {
        title: 'SQL: Дереккөз кестесін көрсету (FROM)',
        purpose: 'Деректер қай кестеден алынатынын нақтылайды.',
        analogy: 'Қай жәшіктен немесе қай кестеден іздеу керектігін көрсету.',
      };
    }
    if (upper.startsWith('WHERE')) {
      return {
        title: 'SQL: Шарт бойынша сүзу (WHERE)',
        purpose: 'Кестедегі барлық жолдардың ішінен тек көрсетілген шартқа сай келетін жазбаларды ғана іріктеп алады.',
        analogy: '«Бәрін емес, тек осы талапқа сай келетіндерін қалдыр» деген сүзгі.',
      };
    }
    if (upper.startsWith('ORDER BY')) {
      return {
        title: 'SQL: Нәтижені сұрыптау (ORDER BY)',
        purpose: 'Табылған жазбаларды көрсетілген баған бойынша өсу (ASC) немесе кему (DESC) ретімен тізеді.',
        analogy: 'Тізімді бағасы немесе аты бойынша ретке келтіру.',
      };
    }
  }

  // Assignment
  const eqMatch = trimmed.match(/^([A-Za-z_][\w.]*)\s*(\+=|-=|\*=|\/=|=)\s*(.+)$/);
  if (eqMatch) {
    const target = eqMatch[1];
    const op = eqMatch[2];
    const rhs = eqMatch[3].replace(/;$/, '');
    if (op !== '=') {
      return {
        title: `Айнымалы мәнін жаңарту (${target} ${op} ...)`,
        purpose: `«${target}» айнымалысының бұрынғы мәніне «${rhs}» өрнегін ${op === '+=' ? 'қосып' : 'өзгертіп'}, жаңа нәтижені қайтадан сақтайды.`,
        analogy: `Шоттағы немесе қораптағы бар мәннің үстіне жаңа мән қосып жаңарту.`,
      };
    }
    return {
      title: `Айнымалыға мән сақтау (${target} = ...)`,
      purpose: `Оң жақтағы «${rhs}» өрнегінің нәтижесін есептеп, оны кейін қолдану үшін «${target}» айнымалысына сақтайды.`,
      analogy: `«${target}» деген атаулы қорапшаға «${rhs}» нәтижесін салып қою.`,
    };
  }

  return {
    title: `${lineNum}-жолдағы нұсқаулық`,
    purpose: `Бұл жолда «${trimmed}» командасы орындалады — бағдарлама логикасының кезекті қадамы.`,
    analogy: 'Алгоритмнің осы кезеңдегі нақты әрекетін орындайтын жол.',
  };
}

export function inspectLines(
  analysis: AnalysisResult,
  rawStart: number,
  rawEnd: number
): LineInspection {
  const startLine = Math.max(1, Math.min(rawStart, rawEnd));
  const endLine = Math.min(analysis.lines.length, Math.max(rawStart, rawEnd));
  const slice = analysis.lines.slice(startLine - 1, endLine);
  const codePreview = slice.map((l) => l.raw).join('\n');
  const references = collectLineRangeReferences(analysis, startLine, endLine);

  if (startLine === endLine) {
    const single = explainSingleLine(analysis, startLine);
    return {
      startLine,
      endLine,
      codePreview,
      title: single.title,
      purpose: single.purpose,
      analogy: single.analogy,
      references,
    };
  }

  // Multi-line block explanation
  const nonEmpty = slice.map((l) => l.raw.trim()).filter(Boolean);
  const firstTrimmed = nonEmpty[0] || '';
  const hasTry = nonEmpty.some((t) => /^try\s*[:{]/.test(t));
  const hasExcept = nonEmpty.some((t) => /^(except|catch)\b/.test(t));
  const hasWithOpen = nonEmpty.some((t) => /^with\s+open\s*\(/.test(t));
  const hasFor = nonEmpty.some((t) => /^(for|foreach|while)\b/.test(t));
  const hasReturn = nonEmpty.some((t) => /^return\b/.test(t));

  // Find functions or classes starting inside this range
  const fnInRange = analysis.functions.find((f) => f.line === startLine);
  const clsInRange = analysis.classes.find((c) => c.line === startLine);

  let title = `${startLine}–${endLine}-жолдар блогы (${endLine - startLine + 1} жол)`;
  const purposeParts: string[] = [];
  let analogy = 'Бірнеше қадамды біріктіріп орындайтын біртұтас логикалық блок.';

  if (clsInRange) {
    title = `«${clsInRange.name}» класының блогы (${startLine}–${endLine}-жолдар)`;
    purposeParts.push(
      `Бұл блок «${clsInRange.name}» класының құрылымын сипаттайды: ішінде ${clsInRange.methods.length} әдіс (${clsInRange.methods.join(', ') || 'жоқ'}) және ${clsInRange.attributes.length} атрибут бар.`
    );
    analogy = `«${clsInRange.name}» объектілерін жасауға арналған толық сызба мен ережелер жиынтығы.`;
  } else if (fnInRange) {
    title = `«${fnInRange.name}()» функциясының блогы (${startLine}–${endLine}-жолдар)`;
    purposeParts.push(
      `Бұл блок «${fnInRange.name}» ${fnInRange.isMethod ? 'әдісінің' : 'функциясының'} толық логикасын қамтиды. ${fnInRange.docstring || ''}`
    );
    if (hasReturn) {
      purposeParts.push('Жұмыс соңында есептелген нәтижені return арқылы қайтарады.');
    }
    analogy = `Белгілі бір тапсырманы басынан аяғына дейін орындап беретін шағын бөлімше.`;
  } else if (hasTry && hasExcept) {
    title = `Қауіпсіз орындау блогы: try / except (${startLine}–${endLine}-жолдар)`;
    purposeParts.push(
      `Бұл бөлік негізгі әрекетті try ішінде орындап көреді, ал егер қате туындаса (мысалы, файл табылмаса), except тармағы арқылы бағдарламаны құлатпай қауіпсіз өңдейді.`
    );
    analogy = 'Сақтандыру жүйесі сияқты — сәтсіздік болса да бағдарлама тоқтап қалмай, дұрыс жауап береді.';
  } else if (hasWithOpen) {
    title = `Файлмен қауіпсіз жұмыс блогы (${startLine}–${endLine}-жолдар)`;
    purposeParts.push(
      `Бұл блок файлды with open(...) арқылы ашып, ішіндегі деректерді оқиды немесе жазады, содан соң файлды автоматты түрде жабады.`
    );
    analogy = 'Құжатты папкадан алып, оқып болған соң орнына ұқыптап қайта салып қою.';
  } else if (/if\s+__name__\s*==/.test(firstTrimmed)) {
    title = `Бағдарламаны іске қосу блогы (__main__, ${startLine}–${endLine}-жолдар)`;
    purposeParts.push(
      'Скрипт тікелей іске қосылғанда орындалатын негізгі сценарий: жоғарыда жазылған функцияларды ретімен шақырып, нәтижені шығарады.'
    );
    analogy = 'Барлық дайын бөлшектерді қосып, бағдарламаны іске қосатын «Старт» батырмасы.';
  } else if (hasFor) {
    title = `Циклдік өңдеу блогы (${startLine}–${endLine}-жолдар)`;
    purposeParts.push(
      `Бұл бөлікте деректер жиынтығындағы элементтер цикл арқылы ретімен тексеріліп, сүзіледі немесе жинақталады.`
    );
    analogy = 'Тізімдегі әр элементті бір-бірлеп қарап шығып, сұрыптау немесе санау жұмысы.';
  } else {
    // Summarize individual lines cleanly
    const stepTitles = slice
      .map((l) => l.raw.trim())
      .filter((t) => t.length > 0 && !t.startsWith('#'))
      .slice(0, 4)
      .map((t) => `«${t.length > 42 ? t.slice(0, 39) + '...' : t}»`);
    purposeParts.push(
      `Бұл ${endLine - startLine + 1} жолдан тұратын үзінді келесі әрекеттерді ретімен орындайды: ${stepTitles.join(', ')}.`
    );
  }

  return {
    startLine,
    endLine,
    codePreview,
    title,
    purpose: purposeParts.join(' '),
    analogy,
    references,
  };
}
