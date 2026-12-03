import { useState } from 'react';
import { Check, CheckSquare, Square } from 'lucide-react';
import type { RoadmapData } from '../types/study';

interface RoadmapViewProps {
  data: RoadmapData;
}

export function RoadmapView({ data }: RoadmapViewProps) {
  const [completedWeeks, setCompletedWeeks] = useState<Record<number, boolean>>({});

  const totalWeeks = data.weeks.length;
  const completedCount = Object.values(completedWeeks).filter(Boolean).length;
  const progressPercent =
    totalWeeks > 0 ? Math.round((completedCount / totalWeeks) * 100) : 0;

  const toggleWeek = (weekNum: number) => {
    setCompletedWeeks((prev) => ({ ...prev, [weekNum]: !prev[weekNum] }));
  };

  return (
    <div className="space-y-8">
      {/* Header & Overall Progress */}
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xl font-semibold text-slate-900">{data.title}</h3>
          <span className="font-mono text-xs font-medium tabular-nums text-violet-700">
            {totalWeeks} {totalWeeks === 1 ? 'Week' : 'Weeks'}
          </span>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-700">{data.goalSummary}</p>

        {/* Interactive Progress Tracker */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">Plan Completion</span>
            <span className="font-mono font-medium tabular-nums text-slate-900">
              {completedCount}/{totalWeeks} weeks ({progressPercent}%)
            </span>
          </div>
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Roadmap completion progress"
          >
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Prerequisites */}
      {data.prerequisites.length > 0 && (
        <section aria-labelledby="prereq-heading">
          <h4 id="prereq-heading" className="font-display text-base font-semibold text-slate-900">
            Recommended Prerequisites
          </h4>
          <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {data.prerequisites.map((prereq, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700"
              >
                <span className="font-mono text-xs font-medium text-blue-700">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{prereq}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Week-by-Week Schedule */}
      <section aria-labelledby="weekly-schedule-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4
            id="weekly-schedule-heading"
            className="font-display text-lg font-semibold text-slate-900"
          >
            Week-by-Week Learning Plan
          </h4>
          <span className="text-xs text-slate-500">
            Check off each week as you finish its milestone
          </span>
        </div>

        <ol className="mt-4 space-y-4">
          {data.weeks.map((week) => {
            const isDone = Boolean(completedWeeks[week.week]);
            return (
              <li
                key={week.week}
                className={`rounded-xl border p-5 transition-colors ${
                  isDone
                    ? 'border-emerald-300 bg-emerald-50/35'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleWeek(week.week)}
                      aria-label={
                        isDone
                          ? `Mark Week ${week.week} incomplete`
                          : `Mark Week ${week.week} complete`
                      }
                      className="mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 shrink-0"
                    >
                      {isDone ? (
                        <CheckSquare className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                      ) : (
                        <Square className="h-5 w-5 text-slate-400" aria-hidden="true" />
                      )}
                    </button>

                    <div>
                      <p className="font-mono text-xs font-medium tabular-nums text-blue-700">
                        Week {String(week.week).padStart(2, '0')} · {week.estimatedHours} hrs
                        {isDone ? ' · Completed' : ''}
                      </p>
                      <h5
                        className={`mt-0.5 font-display text-base font-semibold ${
                          isDone ? 'text-emerald-950 line-through decoration-emerald-400' : 'text-slate-900'
                        }`}
                      >
                        {week.theme}
                      </h5>
                    </div>
                  </div>

                  {isDone && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Completed</span>
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-700">{week.objective}</p>

                {week.topics.length > 0 && (
                  <div className="mt-3.5">
                    <p className="text-xs font-semibold text-slate-700">Core Topics</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-600">
                      {week.topics.map((topic, tIdx) => (
                        <li key={tIdx}>{topic}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-700">Practice &amp; Application</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {week.practiceTask}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-violet-800">Weekly Milestone</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {week.milestone}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Final Capstone */}
      {data.capstone && (
        <section
          aria-labelledby="capstone-heading"
          className="rounded-xl border border-violet-200 bg-violet-50/50 p-5"
        >
          <h4 id="capstone-heading" className="font-display text-base font-semibold text-slate-900">
            Final Mastery Capstone
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{data.capstone}</p>
        </section>
      )}
    </div>
  );
}
