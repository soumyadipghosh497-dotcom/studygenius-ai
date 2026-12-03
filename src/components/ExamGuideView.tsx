import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { ExamGuideData } from '../types/study';

interface ExamGuideViewProps {
  data: ExamGuideData;
}

export function ExamGuideView({ data }: ExamGuideViewProps) {
  const [openPrompts, setOpenPrompts] = useState<Record<number, boolean>>({});

  const togglePrompt = (idx: number) => {
    setOpenPrompts((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="space-y-8">
      {/* Header & Strategy */}
      <div className="border-b border-slate-200 pb-5">
        <h3 className="text-xl font-semibold text-slate-900">{data.title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-700">{data.overview}</p>
        {data.examStrategy && (
          <div className="mt-4 rounded-lg border border-violet-200 bg-violet-50/50 p-4">
            <p className="text-xs font-semibold text-violet-800">Recommended Exam Strategy</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">{data.examStrategy}</p>
          </div>
        )}
      </div>

      {/* Phased Study Roadmap */}
      {data.studyRoadmap.length > 0 && (
        <section aria-labelledby="roadmap-heading">
          <h4 id="roadmap-heading" className="font-display text-lg font-semibold text-slate-900">
            Structured Study Roadmap
          </h4>
          <ol className="mt-4 space-y-4">
            {data.studyRoadmap.map((step, idx) => (
              <li
                key={idx}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-medium tabular-nums text-blue-700">
                      0{idx + 1}
                    </span>
                    <p className="text-sm font-semibold text-slate-900">{step.phase}</p>
                  </div>
                  <span className="font-mono text-xs text-slate-500">{step.duration}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.focus}</p>
                <p className="mt-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">Goal: </span>
                  {step.deliverable}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* High-Yield Concepts & Formulas */}
      {data.highYieldConcepts.length > 0 && (
        <section aria-labelledby="concepts-heading" className="border-t border-slate-200 pt-6">
          <h4 id="concepts-heading" className="font-display text-lg font-semibold text-slate-900">
            High-Yield Concepts &amp; Formulas
          </h4>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50">
                  <th className="px-3.5 py-2.5 font-semibold text-slate-900">Concept</th>
                  <th className="px-3.5 py-2.5 font-semibold text-slate-900">Summary</th>
                  <th className="px-3.5 py-2.5 font-semibold text-slate-900">Formula / Rule</th>
                </tr>
              </thead>
              <tbody>
                {data.highYieldConcepts.map((item, idx) => (
                  <tr key={idx} className="border-b border-slate-200 last:border-b-0">
                    <td className="px-3.5 py-3 align-top font-semibold text-slate-900">
                      {item.concept}
                    </td>
                    <td className="px-3.5 py-3 align-top leading-relaxed text-slate-600">
                      {item.summary}
                    </td>
                    <td className="px-3.5 py-3 align-top font-mono text-xs text-blue-900">
                      {item.formulaOrRule || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Common Mistakes */}
      {data.commonMistakes.length > 0 && (
        <section aria-labelledby="mistakes-heading" className="border-t border-slate-200 pt-6">
          <h4 id="mistakes-heading" className="font-display text-lg font-semibold text-slate-900">
            Common Exam Mistakes &amp; Fixes
          </h4>
          <ul className="mt-4 space-y-3">
            {data.commonMistakes.map((item, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-sm"
              >
                <p className="font-semibold text-slate-900">Pitfall: {item.mistake}</p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  <span className="font-semibold text-emerald-700">How to avoid: </span>
                  {item.fix}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Practice Short-Answer Prompts */}
      {data.practicePrompts.length > 0 && (
        <section aria-labelledby="prompts-heading" className="border-t border-slate-200 pt-6">
          <h4 id="prompts-heading" className="font-display text-lg font-semibold text-slate-900">
            Practice Short-Answer Prompts
          </h4>
          <p className="mt-1 text-xs text-slate-500">
            Outline your answer first, then expand to compare against the model rubric.
          </p>
          <div className="mt-4 space-y-3">
            {data.practicePrompts.map((item, idx) => {
              const isOpen = Boolean(openPrompts[idx]);
              return (
                <div key={idx} className="rounded-lg border border-slate-200 bg-white">
                  <button
                    type="button"
                    onClick={() => togglePrompt(idx)}
                    aria-expanded={isOpen}
                    className="flex w-full min-h-[48px] items-center justify-between gap-4 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <span className="flex items-baseline gap-2.5 text-sm font-medium text-slate-900">
                      <span className="font-mono text-xs tabular-nums text-violet-700">
                        P{idx + 1}
                      </span>
                      <span>{item.question}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 whitespace-nowrap shrink-0">
                      <span>{isOpen ? 'Hide Outline' : 'Model Outline'}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-200/80 px-4 py-3.5 text-sm leading-relaxed text-slate-700">
                      {item.modelOutline}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
