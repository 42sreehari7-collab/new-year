'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface TimeLeft {
  isPast: boolean;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  label: string;
}

const DEFAULT_TARGET_ISO =
  process.env.NEXT_PUBLIC_EVENT_TARGET_ISO || '2027-01-01T00:00:00+05:30';

function computeTimeState(nowMs: number): TimeLeft {
  const targetMs = new Date(DEFAULT_TARGET_ISO).getTime();
  const diff = targetMs - nowMs;

  if (!Number.isNaN(targetMs) && diff > 0) {
    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return {
      isPast: false,
      days: String(days).padStart(2, '0'),
      hours: String(hours).padStart(2, '0'),
      minutes: String(minutes).padStart(2, '0'),
      seconds: String(seconds).padStart(2, '0'),
      label: 'Countdown to New Year 2027',
    };
  }

  const now = new Date(nowMs);
  return {
    isPast: true,
    days: '20',
    hours: String(now.getHours()).padStart(2, '0'),
    minutes: String(now.getMinutes()).padStart(2, '0'),
    seconds: String(now.getSeconds()).padStart(2, '0'),
    label: 'Happy New Year 2027 · Live Clock',
  };
}

function DigitTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="glass-card relative flex min-w-[70px] flex-col items-center justify-center rounded-2xl px-3 py-3.5 sm:min-w-[92px] sm:px-5 sm:py-4">
      <div className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-gold-300/60 to-transparent" />
      <div className="relative h-9 overflow-hidden sm:h-11">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -18, opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="text-gold-gradient block font-mono text-3xl font-bold tracking-wider sm:text-4xl"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-300/75">
        {label}
      </span>
    </div>
  );
}

export function CountdownClock() {
  const [state, setState] = useState<TimeLeft | null>(null);

  useEffect(() => {
    setState(computeTimeState(Date.now()));
    const timer = window.setInterval(() => {
      setState(computeTimeState(Date.now()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (!state) {
    return (
      <div className="flex flex-col items-center gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.28em] text-gold-200/75">
          Countdown to New Year 2027
        </span>
        <div className="flex items-center gap-2.5 sm:gap-4">
          {['Days', 'Hours', 'Min', 'Sec'].map((label) => (
            <DigitTile key={label} value="--" label={label} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/25 bg-midnight-800/60 px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.24em] text-gold-200/85">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold-300" />
        {state.label}
      </div>

      {!state.isPast ? (
        <div className="flex items-center gap-2 sm:gap-3.5">
          <DigitTile value={state.days} label="Days" />
          <span className="pb-5 font-mono text-2xl text-gold-400/50">:</span>
          <DigitTile value={state.hours} label="Hours" />
          <span className="pb-5 font-mono text-2xl text-gold-400/50">:</span>
          <DigitTile value={state.minutes} label="Min" />
          <span className="pb-5 font-mono text-2xl text-gold-400/50">:</span>
          <DigitTile value={state.seconds} label="Sec" />
        </div>
      ) : (
        <div className="flex items-center gap-2 sm:gap-3.5">
          <DigitTile value="2027" label="Year" />
          <span className="pb-5 font-mono text-2xl text-gold-400/50">·</span>
          <DigitTile value={state.hours} label="Hours" />
          <span className="pb-5 font-mono text-2xl text-gold-400/50">:</span>
          <DigitTile value={state.minutes} label="Min" />
          <span className="pb-5 font-mono text-2xl text-gold-400/50">:</span>
          <DigitTile value={state.seconds} label="Sec" />
        </div>
      )}
    </div>
  );
}
