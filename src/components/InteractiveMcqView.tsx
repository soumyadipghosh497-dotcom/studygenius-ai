import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { McqData } from '../types/study';

interface InteractiveMcqViewProps {
  data: McqData;
}

type QuestionFilter = 'all' | 'unanswered' | 'incorrect';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const PAGE_SIZE = 10;

export function InteractiveMcqView({ data }: InteractiveMcqViewProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [filter, setFilter] = useState<QuestionFilter>('all');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(data.questions.length <= PAGE_SIZE);

  const stats = useMemo(() => {
    const total = data.questions.length;
    const answered = Object.keys(selectedAnswers).length;
    let correct = 0;
    let incorrect = 0;
    data.questions.forEach((q) => {
      if (selectedAnswers[q.id] !== undefined) {
        if (selectedAnswers[q.id] === q.correctIndex) {
          correct += 1;
        } else {
          incorrect += 1;
        }
      }
    });
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    return { total, answered, correct, incorrect, accuracy };
  }, [data.questions, selectedAnswers]);

  const filteredQuestions = useMemo(() => {
    return data.questions.filter((q) => {
      const picked = selectedAnswers[q.id];
      if (filter === 'unanswered') return picked === undefined;
      if (filter === 'incorrect') return picked !== undefined && picked !== q.correctIndex;
      return true;
    });
  }, [data.questions, selectedAnswers, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const visibleQuestions = showAll
    ? filteredQuestions
    : filteredQuestions.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleSelect = (questionId: number, optionIndex: number) => {
    if (showAnswerKey) return;
    if (selectedAnswers[questionId] !== undefined) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleReset = () => {
    setSelectedAnswers({});
    setShowAnswerKey(false);
    setFilter('all');
    setPage(1);
  };

  const handleFilterChange = (next: QuestionFilter) => {
    setFilter(next);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header & Score Summary */}
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xl font-semibold text-slate-900">{data.title}</h3>
          <span className="font-mono text-xs font-medium tabular-nums text-violet-700">
            {stats.total} Questions
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{data.summary}</p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div>
              <span className="text-slate-500">Answered </span>
              <span className="font-mono font-medium tabular-nums text-slate-900">
                {stats.answered}/{stats.total}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Correct </span>
              <span className="font-mono font-medium tabular-nums text-emerald-700">
                {stats.correct}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Accuracy </span>
              <span className="font-mono font-medium tabular-nums text-slate-900">
                {stats.answered > 0 ? `${stats.accuracy}%` : '—'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAnswerKey((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              {showAnswerKey ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hide Answer Key</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reveal Answer Key</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={stats.answered === 0 && !showAnswerKey}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Quiz</span>
            </button>
          </div>
        </div>

        {/* Filter Bar & Pagination Toggle for 20/50 MCQ Exams */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: `All (${stats.total})` },
                { id: 'unanswered', label: `Unanswered (${stats.total - stats.answered})` },
                { id: 'incorrect', label: `Incorrect (${stats.incorrect})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterChange(tab.id)}
                className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredQuestions.length > PAGE_SIZE && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs font-semibold text-blue-700 transition-colors hover:text-violet-700 whitespace-nowrap"
            >
              {showAll ? 'Paginate (10 per page)' : `Show all ${filteredQuestions.length} questions`}
            </button>
          )}
        </div>
      </div>

      {/* Question List */}
      {visibleQuestions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
          No questions match this filter right now.
        </div>
      ) : (
        <ol className="space-y-8">
          {visibleQuestions.map((q) => {
            const picked = selectedAnswers[q.id];
            const isAnswered = picked !== undefined;
            const isRevealed = isAnswered || showAnswerKey;
            const isCorrect = picked === q.correctIndex;

            return (
              <li
                key={q.id}
                className="border-b border-slate-200 pb-7 last:border-b-0 last:pb-0"
              >
                <div className="mb-3 flex items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-medium tabular-nums text-blue-700">
                      {String(q.id).padStart(2, '0')}.
                    </span>
                    <p className="text-[15px] font-semibold leading-snug text-slate-900">
                      {q.question}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                    {q.difficulty}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.options.map((option, optIdx) => {
                    const isThisCorrect = optIdx === q.correctIndex;
                    const isThisPicked = picked === optIdx;

                    let buttonClasses =
                      'border-slate-200 bg-white text-slate-800 hover:border-violet-400 hover:bg-violet-50/40';
                    let statusLabel: string | null = null;

                    if (isRevealed) {
                      if (isThisCorrect) {
                        buttonClasses =
                          'border-emerald-600 bg-emerald-50/70 text-emerald-950';
                        statusLabel = 'Correct';
                      } else if (isThisPicked && !isThisCorrect) {
                        buttonClasses = 'border-red-600 bg-red-50/70 text-red-950';
                        statusLabel = 'Incorrect';
                      } else {
                        buttonClasses = 'border-slate-200 bg-slate-50/60 text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleSelect(q.id, optIdx)}
                        disabled={isRevealed}
                        className={`group flex min-h-[44px] items-start justify-between gap-3 rounded-lg border px-3.5 py-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-default ${buttonClasses}`}
                      >
                        <span className="flex items-start gap-2.5">
                          <span className="font-mono text-xs font-semibold leading-5 text-slate-500">
                            {OPTION_LETTERS[optIdx] ?? optIdx + 1}.
                          </span>
                          <span className="leading-snug">{option}</span>
                        </span>

                        {statusLabel === 'Correct' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span>Correct</span>
                          </span>
                        )}
                        {statusLabel === 'Incorrect' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            <span>Incorrect</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {isRevealed && (
                  <div className="mt-3.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
                    <span className="font-semibold text-slate-900">
                      {isAnswered
                        ? isCorrect
                          ? 'Correct — '
                          : `Incorrect (Correct answer: ${OPTION_LETTERS[q.correctIndex]}) — `
                        : `Correct Answer: ${OPTION_LETTERS[q.correctIndex]} — `}
                    </span>
                    <span>{q.explanation}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {/* Pagination Controls */}
      {!showAll && totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <span className="font-mono text-xs tabular-nums text-slate-600">
            Page {safePage} of {totalPages}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
