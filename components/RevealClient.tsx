'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  Clock,
  Gift,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { StudentOwnStatus } from '@/lib/db/types';
import { formatRollNumber, formatTimestamp } from '@/lib/utils';
import { FireworksCanvas, type FireworksCanvasHandle } from './FireworksCanvas';
import { BrandHeader } from './BrandHeader';

interface RevealClientProps {
  initialStatus: StudentOwnStatus;
}

export function RevealClient({ initialStatus }: RevealClientProps) {
  const router = useRouter();
  const fireworksRef = useRef<FireworksCanvasHandle | null>(null);

  const [status, setStatus] = useState<StudentOwnStatus>(initialStatus);
  const [phase, setPhase] = useState<'idle' | 'opening' | 'revealed'>(
    initialStatus.hasRevealed && initialStatus.secretFriendName ? 'revealed' : 'idle'
  );
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'student' }),
      });
    } finally {
      router.push('/');
      router.refresh();
    }
  };

  const handleReveal = async () => {
    setError(null);
    setPhase('opening');

    try {
      const [res] = await Promise.all([
        fetch('/api/student/reveal', { method: 'POST' }),
        // Brief dramatic suspense animation
        new Promise((resolve) => window.setTimeout(resolve, 1450)),
      ]);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        setError(data.error || 'Unable to reveal your Secret Friend right now.');
        setPhase('idle');
        return;
      }

      setStatus((prev) => ({
        ...prev,
        hasRevealed: true,
        revealedAt: data.revealedAt,
        secretFriendName: data.secretFriendName,
      }));
      setPhase('revealed');

      // Fire grand golden celebration!
      window.setTimeout(() => {
        fireworksRef.current?.triggerFinale();
      }, 120);
    } catch {
      setError('Network error while revealing your assignment. Please try again.');
      setPhase('idle');
    }
  };

  const isEventLocked = status.eventStatus === 'LOCKED';

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <FireworksCanvas
        ref={fireworksRef}
        intensity={phase === 'revealed' ? 'celebration' : 'ambient'}
      />

      <BrandHeader
        showAdminLink={false}
        rightSlot={
          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-200 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              Roll #{formatRollNumber(status.studentId)}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="btn-outline-gold inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        }
      />

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:py-16">
        {/* Welcome pill */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold-300/30 bg-midnight-800/75 px-4 py-1.5 text-xs font-medium text-gold-100 backdrop-blur-md"
        >
          <Sparkles className="h-3.5 w-3.5 text-gold-300" />
          <span>
            Welcome, <strong className="font-semibold text-gold-200">{status.studentName}</strong>
          </span>
        </motion.div>

        <AnimatePresence mode="wait">
          {/* Case 1: Event has NOT been locked/launched by admin yet */}
          {!isEventLocked && (
            <motion.div
              key="waiting-launch"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              className="glass-card-strong w-full rounded-3xl p-8 sm:p-11"
            >
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-300/35 bg-midnight-800/80 shadow-gold-glow">
                <Clock className="h-8 w-8 text-gold-200" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-[0.08em] text-gold-gradient sm:text-3xl">
                ALMOST TIME!
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
                Your identity is verified, and the Secret Friend exchange hasn&apos;t been launched
                by your class admin yet. Please check back once the event opens!
              </p>
              <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-4 py-2 text-xs font-medium text-amber-100">
                <Lock className="h-3.5 w-3.5" />
                Status: {status.eventStatus === 'GENERATED' ? 'Assignments Validated · Awaiting Lock' : 'Preparing Class Draw'}
              </div>
            </motion.div>
          )}

          {/* Case 2: Ready to reveal (idle) */}
          {isEventLocked && phase === 'idle' && (
            <motion.div
              key="ready-to-reveal"
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.5 }}
              className="glass-card-strong relative w-full overflow-hidden rounded-3xl p-8 sm:p-12"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-200/80 to-transparent" />

              {/* Floating Sealed Golden Gift / Crest */}
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                className="relative mx-auto mb-8 flex h-28 w-28 items-center justify-center"
              >
                <div className="absolute inset-0 animate-pulse-gold rounded-3xl border border-gold-300/50 bg-gradient-to-br from-gold-300/20 via-midnight-700 to-midnight-900" />
                <div className="absolute -inset-3 rounded-[2rem] border border-gold-400/20" />
                <Gift className="relative z-10 h-12 w-12 text-gold-200 drop-shadow-[0_0_18px_rgba(243,210,116,0.65)]" />
              </motion.div>

              <h1 className="font-display text-2xl font-bold tracking-[0.06em] text-ivory sm:text-4xl">
                Your New Year surprise is waiting...
              </h1>

              <p className="mx-auto mt-3 max-w-md text-sm text-slate-300/90 sm:text-base">
                Your Secret Friend has been uniquely assigned and sealed inside our encrypted vault.
              </p>

              <div className="gold-divider mx-auto my-7 w-44" />

              {error && (
                <div className="mx-auto mb-5 flex max-w-md items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-4 py-3 text-left text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleReveal}
                className="btn-gold group inline-flex items-center justify-center gap-3 rounded-full px-8 py-4 text-sm uppercase tracking-[0.16em] sm:px-10 sm:text-base"
              >
                <Sparkles className="h-5 w-5 transition-transform group-hover:rotate-12" />
                REVEAL MY SECRET FRIEND
              </button>

              <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-gold-200/75">
                <Lock className="h-3 w-3" />
                One permanent assignment · Cannot be redrawn or changed
              </p>
            </motion.div>
          )}

          {/* Case 3: Dramatic opening animation */}
          {isEventLocked && phase === 'opening' && (
            <motion.div
              key="opening"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.08 }}
              className="glass-card-strong flex w-full flex-col items-center justify-center rounded-3xl px-8 py-16 sm:py-20"
            >
              <motion.div
                animate={{
                  scale: [1, 1.18, 1.05, 1.24, 1.1],
                  rotate: [0, -8, 8, -6, 6, 0],
                }}
                transition={{ duration: 1.35, repeat: Infinity }}
                className="mb-8 flex h-28 w-28 items-center justify-center rounded-full border-2 border-gold-200/80 bg-gradient-to-br from-gold-300/30 to-midnight-900 shadow-gold-strong"
              >
                <Sparkles className="h-12 w-12 text-gold-100" />
              </motion.div>
              <p className="font-display text-xl font-semibold tracking-[0.16em] text-gold-gradient sm:text-2xl">
                UNLOCKING YOUR SECRET...
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-300" />
                Decrypting your private assignment
              </div>
            </motion.div>
          )}

          {/* Case 4: Permanently Revealed State */}
          {isEventLocked && phase === 'revealed' && status.secretFriendName && (
            <motion.div
              key="revealed"
              initial={{ opacity: 0, scale: 0.88, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="glass-card-strong relative w-full overflow-hidden rounded-3xl p-8 sm:p-12"
            >
              {/* Soft radiant halo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-gold-400/20 blur-[90px]"
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-gold-200 to-transparent" />

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="inline-flex items-center gap-2 rounded-full border border-gold-300/40 bg-gold-500/15 px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-200"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Happy New Year 2027
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="mt-7 font-display text-sm font-semibold tracking-[0.24em] text-gold-200/90 sm:text-base"
              >
                YOUR SECRET FRIEND IS...
              </motion.p>

              {/* Revealed Name Plinth */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.38, duration: 0.55, type: 'spring', stiffness: 180 }}
                className="relative mx-auto my-6 rounded-2xl border border-gold-300/55 bg-gradient-to-br from-gold-400/15 via-midnight-800/80 to-midnight-950/90 px-6 py-8 shadow-gold-strong sm:px-10 sm:py-10"
              >
                <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-gold-100/80 to-transparent" />
                <h1 className="text-gold-gradient font-display text-3xl font-extrabold tracking-[0.08em] sm:text-5xl">
                  {status.secretFriendName}
                </h1>
                <div className="pointer-events-none absolute inset-x-8 bottom-0 h-px bg-gradient-to-r from-transparent via-gold-300/60 to-transparent" />
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.55 }}
                className="mx-auto max-w-md text-sm font-medium leading-relaxed text-gold-100/90 sm:text-base"
              >
                Keep it a secret! Don&apos;t reveal your friend to anyone.
              </motion.p>

              <div className="gold-divider mx-auto my-6 w-48" />

              <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1.5 font-medium text-emerald-200">
                  <Lock className="h-3.5 w-3.5" />
                  Locked &amp; Permanent
                </span>
                {status.revealedAt && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/20 bg-midnight-950/70 px-3.5 py-1.5 font-mono text-[11px] text-slate-300">
                    Revealed {formatTimestamp(status.revealedAt)}
                  </span>
                )}
              </div>

              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => fireworksRef.current?.triggerFinale()}
                  className="btn-outline-gold inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-medium uppercase tracking-[0.16em]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Launch Fireworks
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
