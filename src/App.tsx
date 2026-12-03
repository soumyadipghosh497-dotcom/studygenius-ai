import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Copy,
  Download,
  FileDown,
  Loader2,
  Menu,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { exportStudyResultToPdf } from './utils/exportPdf';
import { AiChatView } from './components/AiChatView';
import { ExamGuideView } from './components/ExamGuideView';
import { InteractiveMcqView } from './components/InteractiveMcqView';
import { MarkdownStudyView } from './components/MarkdownStudyView';
import { PomodoroTimer } from './components/PomodoroTimer';
import { RevisionSheetView } from './components/RevisionSheetView';
import { RoadmapView } from './components/RoadmapView';
import {
  COLLEGE_SUBJECTS,
  EDUCATION_LEVELS,
  MCQ_COUNTS,
  QUIZ_DIFFICULTIES,
  ROADMAP_WEEKS,
  STUDY_TOOLS,
  WEEKLY_HOURS_OPTIONS,
} from './types/study';
import type {
  CollegeSubject,
  EducationLevel,
  GeneratorMode,
  HistoryEntry,
  QuizDifficulty,
  StudyResult,
  WorkspaceTab,
} from './types/study';

const HISTORY_STORAGE_KEY = 'studybuddy_recent_sessions_v2';
const HERO_IMAGE_PATH = '/src/assets/images/hero_academic_study_desk_1795818519791.jpg';

function loadSavedHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [subject, setSubject] = useState<CollegeSubject>('Computer Science');
  const [level, setLevel] = useState<EducationLevel>('Undergraduate');
  const [topic, setTopic] = useState('');
  const [mcqCount, setMcqCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('Mixed');
  const [roadmapWeeks, setRoadmapWeeks] = useState<number>(6);
  const [weeklyHours, setWeeklyHours] = useState<number>(8);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<StudyResult | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadSavedHistory());
  const [chatQuestionsCount, setChatQuestionsCount] = useState(0);

  const topicInputRef = useRef<HTMLTextAreaElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);

  const currentTool = useMemo(
    () => STUDY_TOOLS.find((t) => t.id === activeTab) ?? STUDY_TOOLS[0],
    [activeTab]
  );

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 10)));
    } catch {
      // Ignore storage quota issues
    }
  }, [history]);

  const scrollToWorkspace = (focusTopic = false) => {
    setMobileMenuOpen(false);
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focusTopic) {
      window.setTimeout(() => {
        topicInputRef.current?.focus();
      }, 320);
    }
  };

  const handleOpenTool = (tab: WorkspaceTab, shouldScroll = true) => {
    setActiveTab(tab);
    setErrorMessage(null);
    setMobileMenuOpen(false);
    if (shouldScroll) {
      scrollToWorkspace(tab !== 'chat');
    }
  };

  const handleUseSamplePrompt = (sample: {
    subject: CollegeSubject;
    level: EducationLevel;
    topic: string;
  }) => {
    setSubject(sample.subject);
    setLevel(sample.level);
    setTopic(sample.topic);
    setErrorMessage(null);
    topicInputRef.current?.focus();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (activeTab === 'chat') return;

    const trimmedTopic = topic.trim();
    if (!trimmedTopic) {
      setErrorMessage('Please enter a topic or syllabus unit before generating.');
      topicInputRef.current?.focus();
      return;
    }

    const generatorMode: GeneratorMode = activeTab;
    setIsLoading(true);
    setErrorMessage(null);
    setCopyStatus('idle');

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mode: generatorMode,
          topic: trimmedTopic,
          subject,
          level,
          count: mcqCount,
          difficulty,
          weeks: roadmapWeeks,
          weeklyHours,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Could not generate study material. Please try again.');
      }

      const nextResult: StudyResult = {
        mode: generatorMode,
        subject,
        level,
        topic: trimmedTopic,
        text: data.text,
        mcqData: data.mcqData,
        examGuideData: data.examGuideData,
        roadmapData: data.roadmapData,
        revisionData: data.revisionData,
        createdAt: new Date().toISOString(),
      };

      setResult(nextResult);

      const newEntry: HistoryEntry = {
        ...nextResult,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };
      setHistory((prev) => [newEntry, ...prev].slice(0, 10));
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopyStatus('copied');
      window.setTimeout(() => setCopyStatus('idle'), 2200);
    } catch {
      setCopyStatus('failed');
      window.setTimeout(() => setCopyStatus('idle'), 2500);
    }
  };

  const handleDownload = () => {
    if (!result?.text) return;
    const slug = result.topic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36);

    const blob = new Blob([result.text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `AI-Study-Buddy-${result.mode}-${slug || 'notes'}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    if (!result) return;
    exportStudyResultToPdf(result);
  };

  const handleLoadHistory = (entry: HistoryEntry) => {
    setActiveTab(entry.mode);
    if (COLLEGE_SUBJECTS.includes(entry.subject as CollegeSubject)) {
      setSubject(entry.subject as CollegeSubject);
    }
    setLevel(entry.level);
    setTopic(entry.topic);
    setResult(entry);
    setErrorMessage(null);
    setCopyStatus('idle');
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const activeResultToolName = result
    ? STUDY_TOOLS.find((t) => t.id === result.mode)?.name ?? 'Study Material'
    : '';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar: Brand | 5 Nav Links | 1 Primary Action */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-[#F8FAFC]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-8 px-4 py-3.5 sm:px-8">
          <a
            href="#home"
            className="font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-xl"
          >
            AI Student Study Buddy
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <a
              href="#home"
              className="border-b-2 border-transparent py-0.5 transition-colors hover:border-blue-700 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <button
              type="button"
              onClick={() => handleOpenTool('chat', true)}
              className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'chat'
                  ? 'border-violet-700 text-slate-900'
                  : 'border-transparent hover:border-blue-700 hover:text-slate-900'
              }`}
            >
              AI Chat
            </button>
            <button
              type="button"
              onClick={() => handleOpenTool('notes', true)}
              className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'notes'
                  ? 'border-violet-700 text-slate-900'
                  : 'border-transparent hover:border-blue-700 hover:text-slate-900'
              }`}
            >
              Notes
            </button>
            <button
              type="button"
              onClick={() => handleOpenTool('mcq', true)}
              className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'mcq'
                  ? 'border-violet-700 text-slate-900'
                  : 'border-transparent hover:border-blue-700 hover:text-slate-900'
              }`}
            >
              MCQ Generator
            </button>
            <a
              href="#about"
              className="border-b-2 border-transparent py-0.5 transition-colors hover:border-blue-700 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              About
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenTool('exam_guide', true)}
              className="hidden min-h-[40px] items-center rounded-lg bg-gradient-to-r from-blue-700 to-violet-700 px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0 md:inline-flex"
            >
              Exam Guide
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col space-y-1">
              <a
                href="#home"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                Home
              </a>
              <button
                type="button"
                onClick={() => handleOpenTool('chat', true)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                AI Chat
              </button>
              <button
                type="button"
                onClick={() => handleOpenTool('notes', true)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                Notes
              </button>
              <button
                type="button"
                onClick={() => handleOpenTool('mcq', true)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                MCQ Generator
              </button>
              <button
                type="button"
                onClick={() => handleOpenTool('exam_guide', true)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-violet-700 hover:bg-violet-50"
              >
                Exam Prep Guide
              </button>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                About
              </a>
            </div>
          </nav>
        )}
      </header>

      <main>
        {/* Editorial 2-Column Hero */}
        <section id="home" className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-stretch gap-10 px-4 py-10 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:py-14">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-sm font-medium text-violet-700">
                College Study Dashboard · AI Tutor, Notes, 50-MCQ Exams &amp; Pomodoro Focus
              </p>

              <h1
                className="mt-3.5 max-w-xl font-display text-4xl font-semibold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem]"
                style={{ textWrap: 'balance' }}
              >
                Master every college course with focused AI study tools.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                Ask multi-turn questions in AI Chat, condense lectures into crisp short notes,
                practice 10, 20, or 50 multiple-choice exam questions with explanations, build
                structured exam prep guides, and stay locked in with a built-in Pomodoro timer.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => handleOpenTool('chat', true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-blue-700 to-violet-700 px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
                >
                  <span>Launch Study Workspace</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTool('mcq', true)}
                  className="text-sm font-semibold text-blue-700 underline decoration-blue-200 underline-offset-4 transition-colors hover:text-violet-700 hover:decoration-violet-400 whitespace-nowrap shrink-0"
                >
                  Practice 10, 20, or 50 MCQs
                </button>
              </div>

              {/* Clean unboxed workspace summary */}
              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 pt-5 text-xs text-slate-500">
                <span>6 college STEM disciplines</span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-mono font-medium tabular-nums text-slate-700">
                    {history.length}
                  </span>{' '}
                  saved study sheets
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-mono font-medium tabular-nums text-slate-700">
                    {chatQuestionsCount}
                  </span>{' '}
                  tutor Q&amp;As this session
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-full min-h-[240px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="Sunlit modern university study desk with an open notebook containing geometric diagrams and calculus equations"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-violet-50 to-slate-100 p-8 text-center">
                    <BookOpen className="h-10 w-10 text-blue-700" aria-hidden="true" />
                    <p className="mt-3 font-display text-lg font-semibold text-slate-900">
                      AI Student Study Buddy
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-slate-600">
                      College AI tutor, short notes, interactive MCQs, and exam preparation guides.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Dashboard Controls: Subject Selection & Study Modules */}
        <section id="dashboard" className="mx-auto max-w-[1240px] px-4 pt-12 pb-8 sm:px-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                Study Dashboard
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Select your college subject and pick any study module below.
              </p>
            </div>

            {/* 6 College Subjects Selector */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="College subject selection">
              {COLLEGE_SUBJECTS.map((subj) => {
                const isSelected = subject === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSubject(subj)}
                    className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:text-violet-800'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Study Module Cards */}
          <div
            role="tablist"
            aria-label="Study tools"
            className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            {STUDY_TOOLS.map((tool) => {
              const isActive = tool.id === activeTab;
              return (
                <button
                  key={tool.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleOpenTool(tool.id, true)}
                  className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    isActive
                      ? 'border-violet-600 bg-white ring-1 ring-violet-600'
                      : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/20'
                  }`}
                >
                  <span
                    className={`font-mono text-xs font-medium tabular-nums ${
                      isActive ? 'text-violet-700' : 'text-slate-400'
                    }`}
                  >
                    {tool.index}
                  </span>
                  <span className="mt-2 font-display text-base font-semibold text-slate-900">
                    {tool.name}
                  </span>
                  <span className="mt-1 text-xs leading-relaxed text-slate-600">
                    {tool.shortDesc}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Two-Zone Academic Workspace + Pomodoro Focus Sidebar */}
        <section
          id="workspace"
          ref={workspaceRef}
          className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-8"
        >
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left Sidebar Column: Form / Context + Pomodoro Focus Timer + Recent Sessions */}
            <aside className="no-print space-y-6 lg:col-span-4">
              {/* Pomodoro Focus Timer */}
              <PomodoroTimer />

              {/* Context / Generator Form Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="border-b border-slate-200 pb-4">
                  <p className="text-xs font-medium text-violet-700">
                    {currentTool.index} · {currentTool.name}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-slate-900">
                    {currentTool.workspaceTitle}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {currentTool.workspaceDescription}
                  </p>
                </div>

                {activeTab === 'chat' ? (
                  <div className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="chat-subject"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Subject
                      </label>
                      <select
                        id="chat-subject"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value as CollegeSubject)}
                        className="mt-1.5 w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      >
                        {COLLEGE_SUBJECTS.map((subj) => (
                          <option key={subj} value={subj}>
                            {subj}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="chat-level"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Academic Level
                      </label>
                      <select
                        id="chat-level"
                        value={level}
                        onChange={(e) => setLevel(e.target.value as EducationLevel)}
                        className="mt-1.5 w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      >
                        {EDUCATION_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
                      Your tutor remembers the full thread as you ask follow-up questions. Switch
                      to <button type="button" onClick={() => setActiveTab('notes')} className="font-semibold text-blue-700 underline underline-offset-2">Short Notes</button>,{' '}
                      <button type="button" onClick={() => setActiveTab('mcq')} className="font-semibold text-blue-700 underline underline-offset-2">MCQ Generator</button>, or{' '}
                      <button type="button" onClick={() => setActiveTab('exam_guide')} className="font-semibold text-blue-700 underline underline-offset-2">Exam Prep Guide</button> anytime.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="subject"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Subject
                      </label>
                      <select
                        id="subject"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value as CollegeSubject)}
                        className="mt-1.5 w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      >
                        {COLLEGE_SUBJECTS.map((subj) => (
                          <option key={subj} value={subj}>
                            {subj}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="level"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Academic Level
                      </label>
                      <select
                        id="level"
                        value={level}
                        onChange={(e) => setLevel(e.target.value as EducationLevel)}
                        className="mt-1.5 w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      >
                        {EDUCATION_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>

                    {activeTab === 'mcq' && (
                      <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                        <div>
                          <label
                            htmlFor="count"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            MCQ Count
                          </label>
                          <select
                            id="count"
                            value={mcqCount}
                            onChange={(e) => setMcqCount(Number(e.target.value))}
                            className="mt-1.5 w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                          >
                            {MCQ_COUNTS.map((num) => (
                              <option key={num} value={num}>
                                {num} MCQs
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="difficulty"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Difficulty
                          </label>
                          <select
                            id="difficulty"
                            value={difficulty}
                            onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
                            className="mt-1.5 w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                          >
                            {QUIZ_DIFFICULTIES.map((diff) => (
                              <option key={diff} value={diff}>
                                {diff}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {activeTab === 'roadmap' && (
                      <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                        <div>
                          <label
                            htmlFor="roadmap-weeks"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Duration
                          </label>
                          <select
                            id="roadmap-weeks"
                            value={roadmapWeeks}
                            onChange={(e) => setRoadmapWeeks(Number(e.target.value))}
                            className="mt-1.5 w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                          >
                            {ROADMAP_WEEKS.map((w) => (
                              <option key={w} value={w}>
                                {w} Weeks
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="weekly-hours"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Weekly Pace
                          </label>
                          <select
                            id="weekly-hours"
                            value={weeklyHours}
                            onChange={(e) => setWeeklyHours(Number(e.target.value))}
                            className="mt-1.5 w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                          >
                            {WEEKLY_HOURS_OPTIONS.map((hrs) => (
                              <option key={hrs} value={hrs}>
                                {hrs} hrs / wk
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="topic"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          {currentTool.topicLabel}
                        </label>
                        <span className="font-mono text-xs tabular-nums text-slate-400">
                          {topic.length}/5000
                        </span>
                      </div>
                      <textarea
                        id="topic"
                        ref={topicInputRef}
                        rows={4}
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        maxLength={5000}
                        required
                        placeholder={currentTool.topicPlaceholder}
                        className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>

                    {errorMessage && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800"
                      >
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                          aria-hidden="true"
                        />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-700 to-violet-700 px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>
                            {activeTab === 'mcq' && mcqCount === 50
                              ? 'Generating 50 MCQs...'
                              : 'Generating material...'}
                          </span>
                        </>
                      ) : (
                        <span>{currentTool.buttonLabel}</span>
                      )}
                    </button>
                  </form>
                )}
              </div>

              {/* Recent Saved Study Sessions */}
              {history.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 font-sans text-xs font-semibold text-slate-800">
                      <Clock className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                      <span>Recent Study Sheets</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setHistory([])}
                      className="text-xs font-medium text-slate-500 transition-colors hover:text-red-700"
                    >
                      Clear All
                    </button>
                  </div>

                  <ul className="mt-3 divide-y divide-slate-100">
                    {history.map((entry) => {
                      const toolLabel =
                        STUDY_TOOLS.find((t) => t.id === entry.mode)?.name ?? entry.mode;
                      return (
                        <li
                          key={entry.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => handleLoadHistory(entry)}
                            className="min-w-0 flex-1 text-left transition-colors hover:text-blue-700"
                          >
                            <p className="truncate text-sm font-medium text-slate-800">
                              {entry.topic}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {toolLabel} · {entry.subject}
                            </p>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${entry.topic} from history`}
                            onClick={() => handleDeleteHistory(entry.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </aside>

            {/* Right Main Stage: AI Chat OR Generated Study Material Canvas */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-8">
              {activeTab === 'chat' ? (
                <AiChatView
                  subject={subject}
                  level={level}
                  onQuestionAnswered={() => setChatQuestionsCount((c) => c + 1)}
                />
              ) : result && result.mode === activeTab && !isLoading ? (
                <>
                  <div className="no-print flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        <span>{activeResultToolName}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{result.subject}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{result.level}</span>
                      </p>
                      <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                        Generated Study Material
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
                      >
                        {copyStatus === 'copied' ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : copyStatus === 'failed' ? (
                          <span className="text-red-700">Copy failed</span>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadPdf}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-blue-700 bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
                      >
                        <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownload}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download .txt</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Print</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-6">
                    {result.mode === 'mcq' && result.mcqData ? (
                      <InteractiveMcqView key={result.createdAt} data={result.mcqData} />
                    ) : result.mode === 'exam_guide' && result.examGuideData ? (
                      <ExamGuideView key={result.createdAt} data={result.examGuideData} />
                    ) : result.mode === 'roadmap' && result.roadmapData ? (
                      <RoadmapView key={result.createdAt} data={result.roadmapData} />
                    ) : result.mode === 'revision' && result.revisionData ? (
                      <RevisionSheetView key={result.createdAt} data={result.revisionData} />
                    ) : (
                      <MarkdownStudyView content={result.text} />
                    )}
                  </div>
                </>
              ) : isLoading ? (
                <div className="flex min-h-[420px] flex-col justify-center py-10">
                  <div className="mx-auto w-full max-w-md space-y-5">
                    <div className="flex items-center gap-3 text-slate-900">
                      <Loader2
                        className="h-5 w-5 animate-spin text-violet-700"
                        aria-hidden="true"
                      />
                      <p className="font-display text-lg font-semibold">
                        {activeTab === 'mcq'
                          ? `Building your ${mcqCount}-question ${subject} exam...`
                          : `Preparing your ${currentTool.name.toLowerCase()}...`}
                      </p>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-600">
                      Tailoring definitions, worked steps, and exam rigor for{' '}
                      <span className="font-medium text-slate-900">{level}</span>{' '}
                      <span className="font-medium text-slate-900">{subject}</span>.
                      {activeTab === 'mcq' && mcqCount === 50
                        ? ' Generating 50 unique questions in two structured batches for accuracy.'
                        : ''}
                    </p>
                    <div className="space-y-3 pt-2" aria-hidden="true">
                      <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200" />
                      <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
                      <div className="h-3 w-5/6 animate-pulse rounded bg-slate-200" />
                      <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-[420px] flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-violet-700">
                      {currentTool.name} · {subject} · {level}
                    </p>
                    <h3 className="mt-1.5 font-display text-xl font-semibold text-slate-900">
                      Ready to generate your {currentTool.name.toLowerCase()}
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
                      Enter a lecture topic or syllabus unit on the left, or click a starter prompt
                      below to populate the form immediately.
                    </p>

                    <div className="mt-6 space-y-3">
                      <p className="text-xs font-semibold text-slate-700">
                        Starter prompts for {currentTool.name}
                      </p>
                      {currentTool.samplePrompts.map((sample, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleUseSamplePrompt(sample)}
                          className="group block w-full rounded-xl border border-slate-200 bg-slate-50/40 p-4 text-left transition-colors hover:border-violet-400 hover:bg-violet-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                        >
                          <p className="text-xs font-medium text-slate-500">
                            {sample.subject} · {sample.level}
                          </p>
                          <p className="mt-1 text-sm font-medium leading-snug text-slate-900 group-hover:text-violet-800">
                            {sample.topic}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-8 border-t border-slate-200 pt-5 text-xs text-slate-500">
                    Tip: Start the 25-minute Pomodoro timer on the left before beginning a 20- or
                    50-question practice exam to simulate real test pacing.
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* About Section */}
        <section id="about" className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-[1240px] px-4 py-16 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                Designed for rigorous college coursework and exam preparation
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                AI Student Study Buddy brings together interactive tutoring, concise note
                synthesis, large-scale MCQ exam drills, structured study roadmaps, and timed focus
                sessions in a single clutter-free workspace.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-8 border-t border-slate-200 pt-8 md:grid-cols-3">
              <div>
                <p className="font-mono text-xs font-medium text-blue-700">01</p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                  Interactive tutoring &amp; active recall
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Move beyond passive reading with multi-turn AI tutoring, self-test recall cards,
                  and 10, 20, or 50 multiple-choice practice tests with instant rationales.
                </p>
              </div>

              <div>
                <p className="font-mono text-xs font-medium text-violet-700">02</p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                  Built-in Pomodoro focus cadence
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Pair every reading, note-taking, or exam drill block with structured 25-minute
                  focus intervals and scheduled breaks to sustain concentration.
                </p>
              </div>

              <div>
                <p className="font-mono text-xs font-medium text-blue-700">03</p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                  Server-side Gemini integration
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  All AI generation runs through dedicated Express API routes so credentials stay
                  strictly on the server while study sheets remain exportable to text or print.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#F8FAFC]">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-8">
          <p>© 2026 AI Student Study Buddy · Focused college learning workspace.</p>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#home" className="transition-colors hover:text-slate-900">
              Home
            </a>
            <button
              type="button"
              onClick={() => handleOpenTool('chat', true)}
              className="transition-colors hover:text-slate-900"
            >
              AI Chat
            </button>
            <button
              type="button"
              onClick={() => handleOpenTool('notes', true)}
              className="transition-colors hover:text-slate-900"
            >
              Notes
            </button>
            <button
              type="button"
              onClick={() => handleOpenTool('mcq', true)}
              className="transition-colors hover:text-slate-900"
            >
              MCQ Generator
            </button>
            <a href="#about" className="transition-colors hover:text-slate-900">
              About
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
