import React from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  Boxes,
  Compass,
  GitBranch,
  MessageSquareQuote,
} from 'lucide-react';
import type { CodeOverview } from '../analyzer/types';

interface OverviewViewProps {
  overview: CodeOverview;
  onJumpToLine: (line: number) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  overview,
  onJumpToLine,
}) => {
  return (
    <div className="overview-container">
      {/* Hero Summary Card */}
      <section className="card hero-card">
        <div className="hero-header">
          <div className="hero-badge">
            <span>Тіл: {overview.language}</span>
          </div>
          <div className="metrics-row">
            <span className="metric-pill">
              <strong>{overview.metrics.totalLines}</strong> жол ({overview.metrics.codeLines} код)
            </span>
            <span className="metric-pill">
              <strong>{overview.metrics.functions}</strong> функция
            </span>
            <span className="metric-pill">
              <strong>{overview.metrics.classes}</strong> класс
            </span>
            <span className="metric-pill">
              <strong>{overview.metrics.imports}</strong> модуль
            </span>
          </div>
        </div>
        <h2 className="hero-title">{overview.title}</h2>
        <div className="purpose-block">
          <span className="purpose-label">Мақсаты:</span>
          <p className="hero-purpose">{overview.purpose}</p>
        </div>
      </section>

      {/* Inputs & Outputs */}
      <div className="two-col-grid">
        <section className="card">
          <div className="card-title-row">
            <ArrowDownToLine size={17} className="icon-accent" />
            <h3>Кіріс деректері</h3>
          </div>
          <ul className="clean-list">
            {overview.inputs.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="card">
          <div className="card-title-row">
            <ArrowUpFromLine size={17} className="icon-success" />
            <h3>Шығыс нәтижелері</h3>
          </div>
          <ul className="clean-list">
            {overview.outputs.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>
      </div>

      {/* Step-by-step Logic */}
      <section className="card">
        <div className="card-title-row">
          <GitBranch size={17} className="icon-purple" />
          <h3>Қалай жұмыс істейді? (Қадамдық логика)</h3>
        </div>
        <div className="logic-steps">
          {overview.logicSteps.map((step, idx) => (
            <div key={idx} className="logic-step">
              <div className="logic-step-header">
                <span className="logic-step-title">{step.title}</span>
                <div className="line-chips">
                  {step.lines.map((ln) => (
                    <button
                      key={ln}
                      type="button"
                      className="line-chip"
                      onClick={() => onJumpToLine(ln)}
                      title={`${ln}-жолға өту`}
                    >
                      {ln}-жол
                    </button>
                  ))}
                </div>
              </div>
              <p className="logic-step-detail">{step.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Key Components */}
      {overview.components.length > 0 && (
        <section className="card">
          <div className="card-title-row">
            <Boxes size={17} className="icon-accent" />
            <h3>Негізгі компоненттер мен функциялар</h3>
          </div>
          <div className="components-grid">
            {overview.components.map((comp, idx) => (
              <div key={idx} className="component-item">
                <div className="component-top">
                  <code className="component-name">{comp.name}</code>
                  <div className="component-meta">
                    <span className="category-tag">{comp.category}</span>
                    <button
                      type="button"
                      className="line-chip"
                      onClick={() => onJumpToLine(comp.line)}
                    >
                      {comp.line}-жол
                    </button>
                  </div>
                </div>
                <p className="component-desc">{comp.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Defense Tips */}
      <section className="card defense-card">
        <div className="card-title-row">
          <MessageSquareQuote size={17} className="icon-warning" />
          <h3>Қорғауда не айту керек? (Дайын жауаптар)</h3>
        </div>
        <p className="section-subtitle">
          Оқытушы защита кезінде сұрауы мүмкін негізгі сұрақтар мен қысқаша жауап үлгілері:
        </p>
        <div className="qa-list">
          {overview.defensePoints.map((qa, idx) => (
            <div key={idx} className="qa-item">
              <div className="qa-question-row">
                <div className="qa-question">
                  <BookOpen size={15} className="qa-icon" />
                  <span>{qa.question}</span>
                </div>
                {qa.relatedLines.length > 0 && (
                  <div className="line-chips">
                    {qa.relatedLines.map((ln) => (
                      <button
                        key={ln}
                        type="button"
                        className="line-chip"
                        onClick={() => onJumpToLine(ln)}
                      >
                        <Compass size={11} />
                        {ln}-жол
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <p className="qa-answer">{qa.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
