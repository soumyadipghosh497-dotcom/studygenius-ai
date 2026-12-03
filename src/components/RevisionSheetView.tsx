import { useState } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import type { RevisionData } from '../types/study';

interface RevisionSheetViewProps {
  data: RevisionData;
}

export function RevisionSheetView({ data }: RevisionSheetViewProps) {
  const [revealedCards, setRevealedCards] = useState<Record<number, boolean>>({});
  const [masteredCards, setMasteredCards] = useState<Record<number, boolean>>({});

  const masteredCount = Object.values(masteredCards).filter(Boolean).length;
  const totalCards = data.recallCards.length;

  const toggleReveal = (index: number) => {
    setRevealedCards((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const toggleMastered = (index: number) => {
    setMasteredCards((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const revealAll = () => {
    const next: Record<number, boolean> = {};
    data.recallCards.forEach((_, idx) => {
      next[idx] = true;
    });
    setRevealedCards(next);
  };

  const hideAll = () => {
    setRevealedCards({});
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h3 className="text-xl font-semibold text-slate-900">{data.title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-700">{data.overview}</p>
      </div>

      <section aria-labelledby="revision-points-heading">
        <h4
          id="revision-points-heading"
          className="font-display text-lg font-semibold text-slate-900"
        >
          High-Yield Summary Points
        </h4>
        <ol className="mt-4 space-y-4">
          {data.keyPoints.map((pt, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 border-b border-slate-100 pb-4 last:border-b-0 last:pb-0"
            >
              <span className="mt-0.5 font-mono text-xs font-medium tabular-nums text-blue-700">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{pt.heading}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{pt.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {data.keyTerms.length > 0 && (
        <section aria-labelledby="revision-terms-heading" className="border-t border-slate-200 pt-6">
          <h4
            id="revision-terms-heading"
            className="font-display text-lg font-semibold text-slate-900"
          >
            Key Terms & Formulas
          </h4>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50">
                  <th className="px-3.5 py-2.5 font-semibold text-slate-900">Term</th>
                  <th className="px-3.5 py-2.5 font-semibold text-slate-900">Definition</th>
                </tr>
              </thead>
              <tbody>
                {data.keyTerms.map((item, idx) => (
                  <tr key={idx} className="border-b border-slate-200 last:border-b-0">
                    <td className="w-1/3 px-3.5 py-3 align-top font-semibold text-slate-900">
                      {item.term}
                    </td>
                    <td className="px-3.5 py-3 align-top leading-relaxed text-slate-600">
                      {item.definition}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {totalCards > 0 && (
        <section
          aria-labelledby="revision-recall-heading"
          className="border-t border-slate-200 pt-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4
                id="revision-recall-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Self-Test Active Recall
              </h4>
              <p className="mt-0.5 text-xs text-slate-500">
                Recall the answer aloud before revealing ·{' '}
                <span className="font-mono font-medium tabular-nums text-slate-700">
                  {masteredCount}/{totalCards} mastered
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={revealAll}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
              >
                Reveal All
              </button>
              <button
                type="button"
                onClick={hideAll}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
              >
                Hide All
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {data.recallCards.map((card, idx) => {
              const isOpen = Boolean(revealedCards[idx]);
              const isMastered = Boolean(masteredCards[idx]);

              return (
                <div
                  key={idx}
                  className={`rounded-lg border transition-colors ${
                    isMastered
                      ? 'border-emerald-300 bg-emerald-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleReveal(idx)}
                    aria-expanded={isOpen}
                    className="flex w-full min-h-[48px] items-center justify-between gap-4 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <span className="flex items-baseline gap-2.5 text-sm font-medium text-slate-900">
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        Q{idx + 1}
                      </span>
                      <span>{card.question}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 whitespace-nowrap shrink-0">
                      <span>{isOpen ? 'Hide' : 'Show Answer'}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-200/80 px-4 py-3.5">
                      <p className="text-sm leading-relaxed text-slate-700">{card.answer}</p>
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          onClick={() => toggleMastered(idx)}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 ${
                            isMastered
                              ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isMastered ? 'Mastered' : 'Mark as Mastered'}</span>
                        </button>
                      </div>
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
