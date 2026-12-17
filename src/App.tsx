import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Code2,
  FileCode2,
  LayoutDashboard,
  Moon,
  Play,
  Sun,
  Upload,
} from 'lucide-react';
import { analyzeCode, inspectLines, inspectToken } from './analyzer/analyzer';
import { detectLanguage } from './analyzer/langDetect';
import type { AnalysisResult, DetectedLanguage, Token } from './analyzer/types';
import { CodeInspectorView } from './components/CodeInspectorView';
import { OverviewView } from './components/OverviewView';
import { PYTHON_SAMPLES } from './data/samples';
import './App.css';

type ActiveTab = 'overview' | 'inspector';

const LANG_EXTENSIONS: Record<DetectedLanguage, string> = {
  Python: 'py',
  SQL: 'sql',
  'C#': 'cs',
  JavaScript: 'js',
  TypeScript: 'ts',
  HTML: 'html',
  CSS: 'css',
  Java: 'java',
  'C++': 'cpp',
};

function getCustomFileName(lang: DetectedLanguage): string {
  return `custom_code.${LANG_EXTENSIONS[lang] || 'txt'}`;
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [draftCode, setDraftCode] = useState<string>(PYTHON_SAMPLES[0].code);
  const [analyzedCode, setAnalyzedCode] = useState<string>(
    PYTHON_SAMPLES[0].code
  );
  const [activeSampleId, setActiveSampleId] = useState<string | null>(
    PYTHON_SAMPLES[0].id
  );
  const [fileName, setFileName] = useState<string | undefined>(
    PYTHON_SAMPLES[0].filename
  );
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('inspector');

  const [selectedToken, setSelectedToken] = useState<Token | null>(null);
  const [selectedLineRange, setSelectedLineRange] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [inspectorMode, setInspectorMode] = useState<'token' | 'line'>('token');
  const [activeLine, setActiveLine] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const draftLanguage = useMemo(
    () => detectLanguage(draftCode, activeSampleId ? fileName : undefined),
    [draftCode, activeSampleId, fileName]
  );

  const analysis: AnalysisResult = useMemo(
    () => analyzeCode(analyzedCode, activeSampleId ? fileName : undefined),
    [analyzedCode, activeSampleId, fileName]
  );

  const inspection = useMemo(() => {
    if (!selectedToken) return null;
    return inspectToken(analysis, selectedToken);
  }, [analysis, selectedToken]);

  const lineInspection = useMemo(() => {
    if (!selectedLineRange) return null;
    return inspectLines(analysis, selectedLineRange.start, selectedLineRange.end);
  }, [analysis, selectedLineRange]);

  const hasUnanalyzedChanges = draftCode !== analyzedCode;

  const handleAnalyze = () => {
    if (!draftCode.trim()) return;
    setAnalyzedCode(draftCode);
    setSelectedToken(null);
    setSelectedLineRange(null);
    setActiveLine(null);
  };

  const handleSelectSample = (sampleId: string) => {
    const sample = PYTHON_SAMPLES.find((s) => s.id === sampleId);
    if (!sample) return;
    setActiveSampleId(sample.id);
    setFileName(sample.filename);
    setDraftCode(sample.code);
    setAnalyzedCode(sample.code);
    setSelectedToken(null);
    setSelectedLineRange(null);
    setActiveLine(null);
  };

  const loadUploadedFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      setActiveSampleId(null);
      setFileName(file.name);
      setDraftCode(text);
      setAnalyzedCode(text);
      setSelectedToken(null);
      setSelectedLineRange(null);
      setActiveLine(null);
    };
    reader.readAsText(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    loadUploadedFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      loadUploadedFile(file);
    }
  };

  const handleSelectToken = (token: Token) => {
    setSelectedToken(token);
    setInspectorMode('token');
    setActiveLine(token.line);
  };

  const handleSelectLineRange = (start: number, end: number) => {
    const lo = Math.min(start, end);
    const hi = Math.max(start, end);
    setSelectedLineRange({ start: lo, end: hi });
    setInspectorMode('line');
    setActiveLine(lo);
  };

  const handleJumpToLine = (line: number) => {
    setActiveTab('inspector');
    setActiveLine(line);
  };

  return (
    <div className="app-shell">
      {/* Top Navigation */}
      <header className="top-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-icon">
              <Code2 size={20} />
            </div>
            <div>
              <h1 className="brand-title">PyQorgau</h1>
              <p className="brand-sub">Кодты қорғауға дайындық</p>
            </div>
          </div>

          <div className="header-actions">
            <div className="sample-pills" aria-label="Дайын мысалдар">
              {PYTHON_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  className={`sample-pill ${
                    activeSampleId === sample.id ? 'is-active' : ''
                  }`}
                  onClick={() => handleSelectSample(sample.id)}
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <div className="action-buttons">
              <input
                ref={fileInputRef}
                type="file"
                accept=".py,.sql,.cs,.js,.ts,.tsx,.jsx,.html,.css,.java,.cpp,.txt"
                onChange={handleFileUpload}
                className="sr-only"
                aria-label="Код файлын жүктеу"
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} />
                <span>Файл таңдау</span>
              </button>

              <button
                type="button"
                className="btn btn-icon"
                onClick={() =>
                  setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
                }
                title={
                  theme === 'light'
                    ? 'Қараңғы режимге ауысу'
                    : 'Ашық режимге ауысу'
                }
                aria-label="Тақырыпты ауыстыру"
              >
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {/* Code Input & Drag-and-Drop Card */}
        <section
          className={`editor-card card ${isDragging ? 'is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <div className="editor-header">
            <div className="editor-title-group">
              <div className="editor-title">
                <FileCode2 size={17} className="icon-accent" />
                <span>Кодты енгізу немесе файлды осында тастау</span>
              </div>
              <span className="lang-badge">
                Тіл: {draftLanguage} (автоматты анықталды)
              </span>
            </div>

            <div className="editor-controls">
              {hasUnanalyzedChanges && (
                <span className="unsaved-badge">Жаңа өзгерістер бар</span>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAnalyze}
              >
                <Play size={15} />
                <span>Талдау</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setIsEditorOpen((prev) => !prev)}
                aria-label="Енгізу өрісін жию немесе ашу"
              >
                {isEditorOpen ? (
                  <>
                    <ChevronUp size={14} />
                    <span>Жасыру</span>
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} />
                    <span>Кодты өңдеу</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {isEditorOpen && (
            <textarea
              className="code-textarea mono"
              value={draftCode}
              onChange={(e) => {
                setDraftCode(e.target.value);
                setActiveSampleId(null);
                setFileName(undefined);
              }}
              placeholder="Осы жерге кодты қойыңыз немесе файлды таңдаңыз..."
              spellCheck={false}
              rows={7}
            />
          )}
        </section>

        {/* View Switcher Bar */}
        <div className="toolbar-row">
          <div className="view-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              className={`view-tab ${
                activeTab === 'overview' ? 'is-active' : ''
              }`}
              onClick={() => setActiveTab('overview')}
            >
              <LayoutDashboard size={16} />
              <span>Кодтың жалпы анықтамасы мен мақсаты</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'inspector'}
              className={`view-tab ${
                activeTab === 'inspector' ? 'is-active' : ''
              }`}
              onClick={() => setActiveTab('inspector')}
            >
              <Code2 size={16} />
              <span>Интерактивті код және инспектор</span>
            </button>
          </div>

          <div className="file-status">
            <span className="file-pill mono">
              {fileName || getCustomFileName(analysis.language)} • {analysis.language}
            </span>
          </div>
        </div>

        {/* Active View */}
        {activeTab === 'overview' ? (
          <OverviewView
            overview={analysis.overview}
            onJumpToLine={handleJumpToLine}
          />
        ) : (
          <CodeInspectorView
            analysis={analysis}
            selectedToken={selectedToken}
            inspection={inspection}
            selectedLineRange={selectedLineRange}
            lineInspection={lineInspection}
            inspectorMode={inspectorMode}
            activeLine={activeLine}
            onSelectToken={handleSelectToken}
            onSelectLineRange={handleSelectLineRange}
            onChangeInspectorMode={setInspectorMode}
            onJumpToLine={handleJumpToLine}
          />
        )}
      </main>
    </div>
  );
}

export default App;
