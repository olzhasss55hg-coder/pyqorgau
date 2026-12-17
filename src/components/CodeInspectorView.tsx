import React, { useEffect, useMemo, useRef } from 'react';
import {
  Crosshair,
  Info,
  Lightbulb,
  Link2,
  MousePointerClick,
  Tag,
} from 'lucide-react';
import type {
  AnalysisResult,
  Token,
  TokenInspection,
} from '../analyzer/types';

interface CodeInspectorViewProps {
  analysis: AnalysisResult;
  selectedToken: Token | null;
  inspection: TokenInspection | null;
  activeLine: number | null;
  onSelectToken: (token: Token) => void;
  onJumpToLine: (line: number) => void;
}

function isTokenClickable(token: Token): boolean {
  return token.kind !== 'whitespace' && token.kind !== 'punctuation';
}

function getTokenCssClass(token: Token): string {
  const cat = token.category || token.kind;
  switch (cat) {
    case 'keyword':
      return 'tok-keyword';
    case 'builtin':
      return 'tok-builtin';
    case 'function':
      return 'tok-function';
    case 'class':
    case 'table':
      return 'tok-class';
    case 'method':
      return 'tok-method';
    case 'parameter':
    case 'argument':
      return 'tok-parameter';
    case 'module':
      return 'tok-module';
    case 'attribute':
    case 'column':
      return 'tok-attribute';
    case 'string':
      return 'tok-string';
    case 'number':
      return 'tok-number';
    case 'comment':
      return 'tok-comment';
    case 'operator':
      return 'tok-operator';
    case 'decorator':
      return 'tok-decorator';
    case 'punctuation':
      return 'tok-punctuation';
    default:
      return 'tok-variable';
  }
}

export const CodeInspectorView: React.FC<CodeInspectorViewProps> = ({
  analysis,
  selectedToken,
  inspection,
  activeLine,
  onSelectToken,
  onJumpToLine,
}) => {
  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    if (activeLine && lineRefs.current[activeLine]) {
      lineRefs.current[activeLine]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeLine]);

  const relatedLineSet = useMemo(() => {
    const set = new Set<number>();
    if (inspection) {
      for (const ref of inspection.references) {
        set.add(ref.line);
      }
    }
    return set;
  }, [inspection]);

  const quickSymbols = useMemo(() => {
    const list: { label: string; token: Token }[] = [];
    const seen = new Set<string>();
    for (const line of analysis.lines) {
      for (const tok of line.tokens) {
        if (
          tok.symbolKey &&
          !seen.has(tok.symbolKey) &&
          (tok.category === 'function' ||
            tok.category === 'class' ||
            tok.category === 'module' ||
            tok.category === 'keyword' ||
            tok.category === 'variable')
        ) {
          seen.add(tok.symbolKey);
          list.push({ label: tok.text, token: tok });
          if (list.length >= 8) return list;
        }
      }
    }
    return list;
  }, [analysis]);

  return (
    <div className="inspector-layout">
      {/* Left: Interactive Code Viewer */}
      <div className="code-pane card">
        <div className="pane-header">
          <div className="pane-title">
            <MousePointerClick size={15} className="icon-accent" />
            <span>Интерактивті код</span>
            <span className="pane-hint">
              — түсіндірмені көру үшін кез келген сөзді басыңыз
            </span>
          </div>
          <span className="line-count-badge">
            {analysis.language} • {analysis.lines.length} жол
          </span>
        </div>

        <div className="code-scroll-area mono" role="region" aria-label="Бағдарлама коды">
          {analysis.lines.map((lineObj) => {
            const isActive = activeLine === lineObj.lineNumber;
            const isRelated =
              !isActive && relatedLineSet.has(lineObj.lineNumber);

            return (
              <div
                key={lineObj.lineNumber}
                ref={(el) => {
                  lineRefs.current[lineObj.lineNumber] = el;
                }}
                className={`code-line ${isActive ? 'is-active' : ''} ${
                  isRelated ? 'is-related' : ''
                }`}
              >
                <button
                  type="button"
                  className="line-number"
                  onClick={() => onJumpToLine(lineObj.lineNumber)}
                  title={`${lineObj.lineNumber}-жолды белгілеу`}
                >
                  {lineObj.lineNumber}
                </button>
                <div className="line-content">
                  {lineObj.tokens.length === 0 ? (
                    <span>&nbsp;</span>
                  ) : (
                    lineObj.tokens.map((tok) => {
                      const clickable = isTokenClickable(tok);
                      const isSelected = selectedToken?.id === tok.id;
                      const isSameSymbol =
                        !isSelected &&
                        selectedToken?.symbolKey &&
                        tok.symbolKey === selectedToken.symbolKey;

                      if (!clickable) {
                        return (
                          <span key={tok.id} className={getTokenCssClass(tok)}>
                            {tok.text}
                          </span>
                        );
                      }

                      return (
                        <span
                          key={tok.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => onSelectToken(tok)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectToken(tok);
                            }
                          }}
                          className={`code-token ${getTokenCssClass(tok)} ${
                            isSelected ? 'tok-selected' : ''
                          } ${isSameSymbol ? 'tok-same-symbol' : ''}`}
                        >
                          {tok.text}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: 4-Section Inspector Panel */}
      <aside className="inspector-pane card" aria-label="Элемент инспекторы">
        <div className="pane-header">
          <div className="pane-title">
            <Crosshair size={15} className="icon-accent" />
            <span>Элемент инспекторы</span>
          </div>
          {inspection && (
            <span className="line-chip static">
              {inspection.token.line}-жол
            </span>
          )}
        </div>

        {!inspection ? (
          <div className="inspector-empty">
            <div className="empty-icon-wrap">
              <MousePointerClick size={26} />
            </div>
            <h3>Сөзді немесе элементті басыңыз</h3>
            <p>
              Сол жақтағы кодтан кез келген сөзді таңдасаңыз, мұнда оның ресми
              анықтамасы, қарапайым тілдегі мысалы және жол байланыстары
              шығады.
            </p>
            {quickSymbols.length > 0 && (
              <div className="quick-symbols">
                <span className="quick-label">Жылдам тексеру:</span>
                <div className="quick-chips">
                  {quickSymbols.map((item) => (
                    <button
                      key={item.token.id}
                      type="button"
                      className="quick-chip mono"
                      onClick={() => onSelectToken(item.token)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="inspector-body">
            {/* 1. Сөз / Элемент және санаты */}
            <div className="inspector-section">
              <div className="inspector-label">
                <Tag size={13} />
                <span>1. Сөз / Элемент және санаты</span>
              </div>
              <div className="token-hero">
                <code className="token-hero-name">
                  {inspection.token.text}
                </code>
                <span className="category-badge">
                  {inspection.categoryLabel}
                </span>
              </div>
              {inspection.inferredType && (
                <div className="inferred-type">
                  Дерек типі: <strong>{inspection.inferredType}</strong>
                </div>
              )}
            </div>

            {/* 2. Анықтамасы мен қызметі */}
            <div className="inspector-section">
              <div className="inspector-label">
                <Info size={13} />
                <span>2. Анықтамасы мен қызметі</span>
              </div>
              <p className="definition-text">{inspection.definition}</p>
            </div>

            {/* 3. Қарапайым тілде */}
            <div className="inspector-section">
              <div className="analogy-callout">
                <div className="analogy-header">
                  <Lightbulb size={15} />
                  <span>Қарапайым тілде:</span>
                </div>
                <p className="analogy-text">{inspection.analogy}</p>
              </div>
            </div>

            {/* 4. Жол байланыстары */}
            <div className="inspector-section">
              <div className="inspector-label">
                <Link2 size={13} />
                <span>
                  4. Жол байланыстары ({inspection.references.length})
                </span>
              </div>

              {inspection.references.length === 0 ? (
                <p className="muted-note">
                  Бұл элемент тек ағымдағы {inspection.token.line}-жолда
                  орналасқан.
                </p>
              ) : (
                <div className="references-list">
                  {inspection.references.map((ref, idx) => {
                    const isCurrent = ref.line === activeLine;
                    return (
                      <button
                        key={`${ref.line}-${ref.role}-${idx}`}
                        type="button"
                        className={`reference-item ${
                          isCurrent ? 'is-current' : ''
                        }`}
                        onClick={() => onJumpToLine(ref.line)}
                      >
                        <div className="ref-top">
                          <span className="line-chip">{ref.line}-жол</span>
                          <span className={`role-badge role-${ref.role}`}>
                            {ref.roleLabel}
                          </span>
                          <span className="ref-scope">{ref.scope}</span>
                        </div>
                        <div className="ref-desc">{ref.description}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
