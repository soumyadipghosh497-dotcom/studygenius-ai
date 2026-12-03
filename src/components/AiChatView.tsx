import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileDown,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-react';
import { MarkdownStudyView } from './MarkdownStudyView';
import { exportChatTranscriptToPdf } from '../utils/exportPdf';
import { CHAT_STARTERS } from '../types/study';
import type { ChatMessage, CollegeSubject, EducationLevel } from '../types/study';

interface AiChatViewProps {
  subject: CollegeSubject;
  level: EducationLevel;
  onQuestionAnswered?: () => void;
}

export function AiChatView({ subject, level, onQuestionAnswered }: AiChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const endOfChatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endOfChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isSending]);

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setErrorMessage(null);
    setIsSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          level,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Could not reach the AI tutor. Please try again.');
      }

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
      onQuestionAnswered?.();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendQuestion(input);
  };

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const starters = CHAT_STARTERS[subject] ?? CHAT_STARTERS['Computer Science'];

  return (
    <div className="flex min-h-[540px] flex-col">
      {/* Chat Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-violet-700">
            AI Academic Chat · {subject} · {level}
          </p>
          <h3 className="mt-0.5 font-display text-xl font-semibold text-slate-900">
            Ask your college study tutor
          </h3>
        </div>

        {messages.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportChatTranscriptToPdf({ messages, subject, level })}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-blue-700 bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setErrorMessage(null);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Conversation</span>
            </button>
          </div>
        )}
      </div>

      {/* Message Stream */}
      <div className="my-5 flex-1 space-y-5 overflow-y-auto pr-1" style={{ maxHeight: '520px' }}>
        {messages.length === 0 ? (
          <div className="py-4">
            <p className="text-sm leading-relaxed text-slate-600">
              Ask follow-up questions, work through homework problems step by step, or clarify
              lecture concepts in <span className="font-semibold text-slate-900">{subject}</span>.
            </p>

            <div className="mt-5 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Suggested {subject} questions
              </p>
              {starters.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => void sendQuestion(prompt)}
                  className="block w-full rounded-xl border border-slate-200 bg-white p-3.5 text-left text-sm font-medium leading-snug text-slate-800 transition-colors hover:border-violet-400 hover:bg-violet-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl border p-4 ${
                msg.role === 'user'
                  ? 'ml-auto max-w-[88%] border-blue-200 bg-blue-50/70'
                  : 'mr-auto w-full border-slate-200 bg-white'
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800">
                  {msg.role === 'user' ? 'You' : 'Study Buddy Tutor'}
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                  {msg.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 font-medium text-slate-600 transition-colors hover:text-blue-700"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {msg.role === 'user' ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-900">
                  {msg.content}
                </p>
              ) : (
                <MarkdownStudyView content={msg.content} />
              )}
            </div>
          ))
        )}

        {isSending && (
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-violet-700" aria-hidden="true" />
            <span>Working through your {subject} question...</span>
          </div>
        )}

        <div ref={endOfChatRef} />
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-3 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-slate-200 pt-4">
        <label htmlFor="chat-input" className="sr-only">
          Ask a follow-up question
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendQuestion(input);
              }
            }}
            maxLength={4000}
            placeholder={`Ask a ${subject} question... (Press Enter to send)`}
            className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-700 to-violet-700 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Send</span>
          </button>
        </div>
      </form>
    </div>
  );
}
