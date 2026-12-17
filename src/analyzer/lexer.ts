import type { DetectedLanguage, Token, TokenKind, TokenizedLine } from './types';

export const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
  'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
  'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield', 'match', 'case',
]);

export const PYTHON_BUILTINS = new Set([
  'abs', 'all', 'any', 'ascii', 'bin', 'bool', 'breakpoint', 'bytearray',
  'bytes', 'callable', 'chr', 'classmethod', 'compile', 'complex', 'delattr',
  'dict', 'dir', 'divmod', 'enumerate', 'eval', 'exec', 'filter', 'float',
  'format', 'frozenset', 'getattr', 'globals', 'hasattr', 'hash', 'help',
  'hex', 'id', 'input', 'int', 'isinstance', 'issubclass', 'iter', 'len',
  'list', 'locals', 'map', 'max', 'memoryview', 'min', 'next', 'object',
  'oct', 'open', 'ord', 'pow', 'print', 'property', 'range', 'repr',
  'reversed', 'round', 'set', 'setattr', 'slice', 'sorted', 'staticmethod',
  'str', 'sum', 'super', 'tuple', 'type', 'vars', 'zip', '__import__',
  'Exception', 'ValueError', 'TypeError', 'KeyError', 'IndexError',
  'FileNotFoundError', 'ZeroDivisionError', 'RuntimeError', 'AttributeError',
  'ImportError', 'OSError', 'IOError', 'StopIteration',
]);

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE', 'CREATE', 'TABLE', 'ALTER', 'DROP', 'IF', 'NOT', 'EXISTS',
  'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'JOIN', 'INNER', 'LEFT', 'RIGHT',
  'ON', 'GROUP', 'BY', 'ORDER', 'ASC', 'DESC', 'HAVING', 'LIMIT', 'AS',
  'AND', 'OR', 'IN', 'IS', 'NULL', 'AUTOINCREMENT', 'UNIQUE', 'DEFAULT',
  'DISTINCT', 'UNION', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
]);

const SQL_BUILTINS = new Set([
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'UPPER', 'LOWER', 'LENGTH',
  'ROUND', 'NOW', 'DATE', 'INT', 'INTEGER', 'TEXT', 'VARCHAR', 'BOOLEAN',
  'REAL', 'FLOAT', 'DECIMAL', 'SERIAL', 'TIMESTAMP',
]);

const CSHARP_KEYWORDS = new Set([
  'using', 'namespace', 'class', 'struct', 'interface', 'enum', 'public',
  'private', 'protected', 'internal', 'static', 'readonly', 'const', 'void',
  'int', 'string', 'bool', 'double', 'float', 'decimal', 'var', 'new',
  'return', 'if', 'else', 'switch', 'case', 'default', 'for', 'foreach',
  'in', 'while', 'do', 'break', 'continue', 'try', 'catch', 'finally',
  'throw', 'async', 'await', 'true', 'false', 'null', 'this', 'base', 'get', 'set',
]);

const CSHARP_BUILTINS = new Set([
  'Console', 'WriteLine', 'ReadLine', 'List', 'Dictionary', 'Task', 'String',
  'Math', 'Convert', 'Exception', 'ArgumentException', 'IEnumerable', 'Linq',
  'ToList', 'Where', 'Select', 'FirstOrDefault', 'Count', 'Add', 'Remove',
]);

const JS_TS_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
  'do', 'switch', 'case', 'break', 'continue', 'try', 'catch', 'finally',
  'throw', 'new', 'class', 'extends', 'super', 'this', 'import', 'from',
  'export', 'default', 'async', 'await', 'typeof', 'instanceof', 'in', 'of',
  'true', 'false', 'null', 'undefined', 'interface', 'type', 'enum', 'implements',
  'public', 'private', 'readonly',
]);

const JS_TS_BUILTINS = new Set([
  'console', 'log', 'error', 'warn', 'document', 'window', 'fetch', 'Promise',
  'Array', 'Object', 'String', 'Number', 'Boolean', 'Math', 'JSON', 'Date',
  'Map', 'Set', 'parseInt', 'parseFloat', 'setTimeout', 'setInterval',
  'map', 'filter', 'reduce', 'forEach', 'find', 'push', 'length',
]);

const JAVA_CPP_KEYWORDS = new Set([
  'public', 'private', 'protected', 'class', 'interface', 'extends', 'implements',
  'static', 'final', 'void', 'int', 'double', 'float', 'boolean', 'bool',
  'char', 'String', 'string', 'return', 'if', 'else', 'for', 'while', 'switch',
  'case', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'new',
  'import', 'package', 'using', 'namespace', 'std', 'include', 'const',
  'auto', 'struct', 'true', 'false', 'null', 'nullptr', 'this', 'super',
]);

const JAVA_CPP_BUILTINS = new Set([
  'System', 'out', 'println', 'print', 'Scanner', 'ArrayList', 'HashMap',
  'cout', 'cin', 'endl', 'vector', 'iostream', 'Exception', 'main',
]);

const MULTI_CHAR_OPERATORS = [
  '//=', '**=', '>>=', '<<=', '===', '!==', '==', '!=', '<=', '>=', '=>',
  '//', '**', '+=', '-=', '*=', '/=', '%=', '@=', '&=', '|=', '^=', '->',
  ':=', '<<', '>>', '&&', '||', '++', '--', '::',
];

const SINGLE_CHAR_OPERATORS = new Set([
  '=', '+', '-', '*', '/', '%', '<', '>', '&', '|', '^', '~', '!', '?',
]);

const PUNCTUATION = new Set(['(', ')', '[', ']', '{', '}', ',', ':', '.', ';']);

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_]/.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[A-Za-z0-9_]/.test(ch);
}

function isDigit(ch: string): boolean {
  return /[0-9]/.test(ch);
}

function classifyWord(word: string, language: DetectedLanguage): TokenKind {
  if (language === 'Python') {
    if (PYTHON_KEYWORDS.has(word)) return 'keyword';
    if (PYTHON_BUILTINS.has(word)) return 'builtin';
    return 'identifier';
  }
  if (language === 'SQL') {
    const upper = word.toUpperCase();
    if (SQL_KEYWORDS.has(upper)) return 'keyword';
    if (SQL_BUILTINS.has(upper)) return 'builtin';
    return 'identifier';
  }
  if (language === 'C#') {
    if (CSHARP_KEYWORDS.has(word)) return 'keyword';
    if (CSHARP_BUILTINS.has(word)) return 'builtin';
    return 'identifier';
  }
  if (language === 'JavaScript' || language === 'TypeScript') {
    if (JS_TS_KEYWORDS.has(word)) return 'keyword';
    if (JS_TS_BUILTINS.has(word)) return 'builtin';
    return 'identifier';
  }
  if (language === 'Java' || language === 'C++') {
    if (JAVA_CPP_KEYWORDS.has(word)) return 'keyword';
    if (JAVA_CPP_BUILTINS.has(word)) return 'builtin';
    return 'identifier';
  }
  return 'identifier';
}

export function tokenizeCode(
  source: string,
  language: DetectedLanguage = 'Python'
): TokenizedLine[] {
  const rawLines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const result: TokenizedLine[] = [];

  let inMultilineString: '"""' | "'''" | null = null;
  let inBlockComment = false;
  let tokenCounter = 0;

  const makeToken = (
    text: string,
    kind: TokenKind,
    line: number,
    startCol: number,
    endCol: number
  ): Token => ({
    id: `t-${line}-${tokenCounter++}`,
    text,
    kind,
    line,
    startCol,
    endCol,
  });

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    const lineNum = i + 1;
    const tokens: Token[] = [];

    let indent = 0;
    while (indent < raw.length && (raw[indent] === ' ' || raw[indent] === '\t')) {
      indent += raw[indent] === '\t' ? 4 : 1;
    }

    let pos = 0;
    const len = raw.length;

    // Continue block comment /* ... */
    if (inBlockComment) {
      const closeIdx = raw.indexOf('*/', pos);
      if (closeIdx === -1) {
        if (raw.length > 0) {
          tokens.push(makeToken(raw, 'comment', lineNum, 0, raw.length));
        }
        result.push({ lineNumber: lineNum, raw, indent, tokens });
        continue;
      } else {
        const end = closeIdx + 2;
        tokens.push(makeToken(raw.slice(0, end), 'comment', lineNum, 0, end));
        pos = end;
        inBlockComment = false;
      }
    }

    // Continue multiline string in Python
    if (inMultilineString) {
      const closeIdx = raw.indexOf(inMultilineString, pos);
      if (closeIdx === -1) {
        if (raw.length > 0) {
          tokens.push(makeToken(raw, 'string', lineNum, 0, raw.length));
        }
        result.push({ lineNumber: lineNum, raw, indent, tokens });
        continue;
      } else {
        const end = closeIdx + 3;
        tokens.push(makeToken(raw.slice(0, end), 'string', lineNum, 0, end));
        pos = end;
        inMultilineString = null;
      }
    }

    while (pos < len) {
      const ch = raw[pos];

      // Whitespace
      if (ch === ' ' || ch === '\t') {
        const start = pos;
        while (pos < len && (raw[pos] === ' ' || raw[pos] === '\t')) {
          pos++;
        }
        tokens.push(makeToken(raw.slice(start, pos), 'whitespace', lineNum, start, pos));
        continue;
      }

      // Python comment (#) or C++ preprocessor (#include)
      if (ch === '#') {
        if (language === 'C++' && raw.slice(pos).startsWith('#include')) {
          tokens.push(makeToken('#include', 'keyword', lineNum, pos, pos + 8));
          pos += 8;
          continue;
        }
        if (language === 'Python') {
          tokens.push(makeToken(raw.slice(pos), 'comment', lineNum, pos, len));
          break;
        }
      }

      // SQL -- comment
      if (language === 'SQL' && raw.startsWith('--', pos)) {
        tokens.push(makeToken(raw.slice(pos), 'comment', lineNum, pos, len));
        break;
      }

      // C-style // comment
      if (
        language !== 'Python' &&
        language !== 'SQL' &&
        raw.startsWith('//', pos)
      ) {
        tokens.push(makeToken(raw.slice(pos), 'comment', lineNum, pos, len));
        break;
      }

      // C-style / SQL /* ... */ block comment
      if (language !== 'Python' && raw.startsWith('/*', pos)) {
        const closeIdx = raw.indexOf('*/', pos + 2);
        if (closeIdx === -1) {
          tokens.push(makeToken(raw.slice(pos), 'comment', lineNum, pos, len));
          inBlockComment = true;
          break;
        } else {
          tokens.push(makeToken(raw.slice(pos, closeIdx + 2), 'comment', lineNum, pos, closeIdx + 2));
          pos = closeIdx + 2;
          continue;
        }
      }

      // Decorator (@...)
      if (ch === '@' && tokens.every((t) => t.kind === 'whitespace')) {
        const start = pos;
        pos++;
        while (pos < len && (isIdentPart(raw[pos]) || raw[pos] === '.')) {
          pos++;
        }
        tokens.push(makeToken(raw.slice(start, pos), 'decorator', lineNum, start, pos));
        continue;
      }

      // Strings
      const rest = raw.slice(pos);
      const prefixMatch =
        language === 'Python'
          ? rest.match(/^([fFrRbBuU]{1,2})("""|'''|"|')/)
          : null;
      if (prefixMatch || ch === '"' || ch === "'" || ch === '`') {
        const start = pos;
        const prefixLen = prefixMatch ? prefixMatch[1].length : 0;
        pos += prefixLen;
        const triple = raw.slice(pos, pos + 3);

        if (language === 'Python' && (triple === '"""' || triple === "'''")) {
          pos += 3;
          const closeIdx = raw.indexOf(triple, pos);
          if (closeIdx === -1) {
            tokens.push(makeToken(raw.slice(start), 'string', lineNum, start, len));
            inMultilineString = triple;
            pos = len;
          } else {
            pos = closeIdx + 3;
            tokens.push(makeToken(raw.slice(start, pos), 'string', lineNum, start, pos));
          }
          continue;
        }

        const quote = raw[pos];
        pos++;
        while (pos < len) {
          if (raw[pos] === '\\') {
            pos += 2;
            continue;
          }
          if (raw[pos] === quote) {
            pos++;
            break;
          }
          pos++;
        }
        tokens.push(makeToken(raw.slice(start, pos), 'string', lineNum, start, pos));
        continue;
      }

      // Numbers
      if (isDigit(ch) || (ch === '.' && pos + 1 < len && isDigit(raw[pos + 1]))) {
        const start = pos;
        const numMatch = raw
          .slice(pos)
          .match(/^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d[\d_]*)?|\.\d[\d_]*(?:[eE][+-]?\d[\d_]*)?)[jJfFdDmM]?/);
        if (numMatch) {
          pos += numMatch[0].length;
          tokens.push(makeToken(raw.slice(start, pos), 'number', lineNum, start, pos));
          continue;
        }
      }

      // Identifiers, keywords, built-ins
      if (isIdentStart(ch)) {
        const start = pos;
        while (pos < len && isIdentPart(raw[pos])) {
          pos++;
        }
        const word = raw.slice(start, pos);
        const kind = classifyWord(word, language);
        tokens.push(makeToken(word, kind, lineNum, start, pos));
        continue;
      }

      // Multi-char operators
      const multiOp = MULTI_CHAR_OPERATORS.find((op) => raw.startsWith(op, pos));
      if (multiOp) {
        tokens.push(makeToken(multiOp, 'operator', lineNum, pos, pos + multiOp.length));
        pos += multiOp.length;
        continue;
      }

      // Single-char operators
      if (SINGLE_CHAR_OPERATORS.has(ch)) {
        tokens.push(makeToken(ch, 'operator', lineNum, pos, pos + 1));
        pos++;
        continue;
      }

      // Punctuation
      if (PUNCTUATION.has(ch)) {
        tokens.push(makeToken(ch, 'punctuation', lineNum, pos, pos + 1));
        pos++;
        continue;
      }

      tokens.push(makeToken(ch, 'punctuation', lineNum, pos, pos + 1));
      pos++;
    }

    result.push({ lineNumber: lineNum, raw, indent, tokens });
  }

  return result;
}
