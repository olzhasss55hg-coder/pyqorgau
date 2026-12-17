import type { DetectedLanguage } from './types';

export function detectLanguage(code: string, filename?: string): DetectedLanguage {
  const text = code.trim();
  if (!text) return 'Python';

  // File extension strong hint if present
  if (filename) {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.py')) return 'Python';
    if (lower.endsWith('.sql')) return 'SQL';
    if (lower.endsWith('.cs')) return 'C#';
    if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'TypeScript';
    if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'JavaScript';
    if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'HTML';
    if (lower.endsWith('.css')) return 'CSS';
    if (lower.endsWith('.java')) return 'Java';
    if (lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.hpp')) return 'C++';
  }

  const scores: Record<DetectedLanguage, number> = {
    Python: 0,
    SQL: 0,
    'C#': 0,
    JavaScript: 0,
    TypeScript: 0,
    HTML: 0,
    CSS: 0,
    Java: 0,
    'C++': 0,
  };

  // HTML
  if (/<(!DOCTYPE|html|head|body|div|span|script|style|p|h1|a|form|table)\b[^>]*>/i.test(text)) {
    scores.HTML += 10;
  }

  // CSS
  if (/[.#a-zA-Z0-9_-]+\s*\{[^}]*:[^{}]*;[^}]*\}/.test(text) && !/\b(function|class|def|public|SELECT)\b/.test(text)) {
    scores.CSS += 9;
  }
  if (/\b(display|background-color|font-size|margin|padding|border-radius|flex-direction)\s*:/.test(text)) {
    scores.CSS += 5;
  }

  // SQL
  const sqlMatches = text.match(/\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|DROP\s+TABLE|FROM|WHERE|JOIN|GROUP\s+BY|ORDER\s+BY|PRIMARY\s+KEY|VALUES)\b/gi);
  if (sqlMatches) {
    scores.SQL += sqlMatches.length * 3;
  }

  // Python
  if (/\bdef\s+[a-zA-Z_]\w*\s*\(/.test(text)) scores.Python += 6;
  if (/\bimport\s+\w+/.test(text) && !/;/.test(text.split('\n')[0])) scores.Python += 3;
  if (/\bfrom\s+\w+\s+import\b/.test(text)) scores.Python += 6;
  if (/\b(elif|__name__|__init__|self|print\s*\(|with\s+open)\b/.test(text)) scores.Python += 5;
  if (/:\s*(#.*)?$/m.test(text) && !/\{/.test(text)) scores.Python += 3;

  // C#
  if (/\busing\s+System\b/.test(text)) scores['C#'] += 8;
  if (/\bnamespace\s+[A-Za-z_]\w*/.test(text)) scores['C#'] += 6;
  if (/\bConsole\.(WriteLine|ReadLine)\b/.test(text)) scores['C#'] += 7;
  if (/\b(public|private|internal|protected)\s+(static\s+)?(void|int|string|bool|async\s+Task)\b/.test(text)) scores['C#'] += 5;
  if (/\bvar\s+\w+\s*=/.test(text) && /;\s*$/m.test(text)) scores['C#'] += 2;

  // Java
  if (/\bpublic\s+class\s+\w+/.test(text)) scores.Java += 5;
  if (/\bSystem\.out\.println\b/.test(text)) scores.Java += 8;
  if (/\bpublic\s+static\s+void\s+main\s*\(\s*String/.test(text)) scores.Java += 9;
  if (/\bimport\s+java\./.test(text)) scores.Java += 8;

  // C++
  if (/#include\s*<\w+>/.test(text)) scores['C++'] += 9;
  if (/\bstd::(cout|cin|string|vector|endl)\b/.test(text)) scores['C++'] += 8;
  if (/\busing\s+namespace\s+std\b/.test(text)) scores['C++'] += 8;
  if (/\bcout\s*<</.test(text)) scores['C++'] += 6;

  // TypeScript & JavaScript
  if (/\b(const|let|var)\s+\w+\s*=/.test(text)) {
    scores.JavaScript += 4;
    scores.TypeScript += 4;
  }
  if (/=>/.test(text)) {
    scores.JavaScript += 3;
    scores.TypeScript += 3;
  }
  if (/\bconsole\.log\s*\(/.test(text)) {
    scores.JavaScript += 4;
    scores.TypeScript += 3;
  }
  if (/\b(interface|type)\s+[A-Z]\w*\s*[={]/.test(text)) scores.TypeScript += 8;
  if (/:\s*(string|number|boolean|void|any)\b/.test(text)) scores.TypeScript += 6;
  if (/\bfunction\s+\w+\s*\(/.test(text)) {
    scores.JavaScript += 4;
    scores.TypeScript += 3;
  }

  let bestLang: DetectedLanguage = 'Python';
  let bestScore = -1;
  for (const [lang, score] of Object.entries(scores) as [DetectedLanguage, number][]) {
    if (score > bestScore) {
      bestScore = score;
      bestLang = lang;
    }
  }

  return bestScore > 0 ? bestLang : 'Python';
}
