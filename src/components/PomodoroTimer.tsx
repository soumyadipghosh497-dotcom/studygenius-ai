import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX } from 'lucide-react';

type TimerPhase = 'focus' | 'short_break' | 'long_break';

const PHASE_CONFIG: Record<
  TimerPhase,
  { label: string; minutes: number; accentClass: string; barClass: string }
> = {
  focus: {
    label: 'Focus',
    minutes: 25,
    accentClass: 'text-blue-700',
    barClass: 'bg-blue-600',
  },
  short_break: {
    label: 'Short Break',
    minutes: 5,
    accentClass: 'text-violet-700',
    barClass: 'bg-violet-600',
  },
  long_break: {
    label: 'Long Break',
    minutes: 15,
    accentClass: 'text-indigo-700',
    barClass: 'bg-indigo-600',
  },
};

const SESSIONS_STORAGE_KEY = 'studybuddy_pomodoro_sessions_v1';

function loadSessionCount(): number {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    const today = new Date().toISOString().slice(0, 10);
    return parsed.date === today && typeof parsed.count === 'number' ? parsed.count : 0;
  } catch {
    return 0;
  }
}

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.5);
    });
  } catch {
    // Ignore audio context blocks
  }
}

interface PomodoroTimerProps {
  onFocusSessionComplete?: (newTotal: number) => void;
}

export function PomodoroTimer({ onFocusSessionComplete }: PomodoroTimerProps) {
  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState<number>(PHASE_CONFIG.focus.minutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [completedSessions, setCompletedSessions] = useState<number>(() => loadSessionCount());
  const [phaseNotice, setPhaseNotice] = useState<string | null>(null);

  const completedRef = useRef(completedSessions);
  completedRef.current = completedSessions;

  useEffect(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      localStorage.setItem(
        SESSIONS_STORAGE_KEY,
        JSON.stringify({ date: today, count: completedSessions })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [completedSessions]);

  useEffect(() => {
    if (!isRunning) return;

    const timerId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) {
          return prev - 1;
        }

        // Phase finished
        if (soundEnabled) {
          playGentleChime();
        }
        setIsRunning(false);

        if (phase === 'focus') {
          const nextCount = completedRef.current + 1;
          setCompletedSessions(nextCount);
          onFocusSessionComplete?.(nextCount);
          const nextPhase: TimerPhase = nextCount % 4 === 0 ? 'long_break' : 'short_break';
          setPhase(nextPhase);
          setPhaseNotice(
            nextPhase === 'long_break'
              ? 'Focus session complete. Time for a 15-minute long break.'
              : 'Focus session complete. Take a 5-minute short break.'
          );
          return PHASE_CONFIG[nextPhase].minutes * 60;
        } else {
          setPhase('focus');
          setPhaseNotice('Break complete. Ready for your next 25-minute focus session.');
          return PHASE_CONFIG.focus.minutes * 60;
        }
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isRunning, phase, soundEnabled, onFocusSessionComplete]);

  const totalSeconds = PHASE_CONFIG[phase].minutes * 60;
  const elapsedPercent = Math.min(
    100,
    Math.max(0, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))
  );

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleSwitchPhase = (nextPhase: TimerPhase) => {
    setIsRunning(false);
    setPhase(nextPhase);
    setSecondsLeft(PHASE_CONFIG[nextPhase].minutes * 60);
    setPhaseNotice(null);
  };

  const handleReset = () => {
    setIsRunning(false);
    setSecondsLeft(PHASE_CONFIG[phase].minutes * 60);
    setPhaseNotice(null);
  };

  const handleSkip = () => {
    const nextPhase: TimerPhase = phase === 'focus' ? 'short_break' : 'focus';
    handleSwitchPhase(nextPhase);
  };

  return (
    <section
      aria-label="Pomodoro study focus timer"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Focus Timer
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Pomodoro method ·{' '}
            <span className="font-mono font-medium tabular-nums text-slate-700">
              {completedSessions} {completedSessions === 1 ? 'session' : 'sessions'} today
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((prev) => !prev)}
          aria-label={soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
          title={soundEnabled ? 'Mute chime' : 'Enable chime'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Phase Segmented Control */}
      <div
        role="group"
        aria-label="Timer mode"
        className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
      >
        {(Object.keys(PHASE_CONFIG) as TimerPhase[]).map((key) => {
          const active = phase === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleSwitchPhase(key)}
              className={`min-h-[34px] rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {PHASE_CONFIG[key].label}
            </button>
          );
        })}
      </div>

      {/* Countdown & Progress */}
      <div className="mt-5 flex items-baseline justify-between">
        <span
          className={`font-mono text-4xl font-semibold tracking-tight tabular-nums ${PHASE_CONFIG[phase].accentClass}`}
          aria-live="off"
        >
          {mins}:{secs}
        </span>
        <span className="text-xs font-medium text-slate-500">
          {isRunning ? `${PHASE_CONFIG[phase].label} in progress` : `${PHASE_CONFIG[phase].label} paused`}
        </span>
      </div>

      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={elapsedPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Session progress"
      >
        <div
          className={`h-full transition-all duration-300 ${PHASE_CONFIG[phase].barClass}`}
          style={{ width: `${elapsedPercent}%` }}
        />
      </div>

      {phaseNotice && (
        <p
          role="status"
          className="mt-3 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs leading-relaxed text-blue-900"
        >
          {phaseNotice}
        </p>
      )}

      {/* Controls */}
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setPhaseNotice(null);
            setIsRunning((prev) => !prev);
          }}
          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap"
        >
          {isRunning ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{secondsLeft < totalSeconds ? 'Resume' : 'Start Focus'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset timer"
          title="Reset timer"
          className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={handleSkip}
          aria-label="Skip to next phase"
          title="Skip to next phase"
          className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
