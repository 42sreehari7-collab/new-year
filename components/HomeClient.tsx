'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Gift, Lock, Shield, Sparkles, Users } from 'lucide-react';
import type { PublicEventSummary } from '@/lib/db/types';
import { FireworksCanvas } from './FireworksCanvas';
import { BrandHeader } from './BrandHeader';
import { CountdownClock } from './CountdownClock';

interface HomeClientProps {
  initialSummary: PublicEventSummary;
}

function getStatusMeta(status: PublicEventSummary['status']) {
  switch (status) {
    case 'LOCKED':
      return {
        label: 'Live & Locked',
        sub: 'Ready for private reveals',
        dotClass: 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]',
        badgeClass: 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200',
      };
    case 'GENERATED':
      return {
        label: 'Validated · Launching Soon',
        sub: 'Awaiting final admin lock',
        dotClass: 'bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.8)]',
        badgeClass: 'border-amber-300/35 bg-amber-400/10 text-amber-100',
      };
    default:
      return {
        label: 'Preparing Event',
        sub: 'Draw not yet started',
        dotClass: 'bg-sky-300 shadow-[0_0_12px_rgba(125,211,252,0.8)]',
        badgeClass: 'border-sky-300/30 bg-sky-400/10 text-sky-100',
      };
  }
}

export function HomeClient({ initialSummary }: HomeClientProps) {
  const [summary, setSummary] = useState<PublicEventSummary>(initialSummary);

  useEffect(() => {
    const refresh = async () => {
      try {
        const res = await fetch('/api/event/status', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as PublicEventSummary;
          setSummary(data);
        }
      } catch {
        // Non-fatal background refresh
      }
    };
    const id = window.setInterval(refresh, 30000);
    return () => window.clearInterval(id);
  }, []);

  const statusMeta = getStatusMeta(summary.status);
  const progressPct =
    summary.totalStudents > 0
      ? Math.round((summary.revealedCount / summary.totalStudents) * 100)
      : 0;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <FireworksCanvas intensity="ambient" />
      <BrandHeader />

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6 sm:py-16">
        {/* Top festive pill */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold-300/30 bg-midnight-800/70 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-200 backdrop-blur-md"
        >
          <Sparkles className="h-3.5 w-3.5 text-gold-300" />
          Annual Class Celebration
          <Sparkles className="h-3.5 w-3.5 text-gold-300" />
        </motion.div>

        {/* Main Heading */}
        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.08 }}
          className="font-display text-4xl font-bold leading-[1.12] tracking-[0.06em] sm:text-6xl md:text-[66px]"
        >
          <span className="block text-ivory">NEW YEAR</span>
          <span className="text-gold-gradient mt-1 block drop-shadow-[0_4px_24px_rgba(212,175,55,0.28)]">
            SECRET FRIEND 2027
          </span>
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.18 }}
          className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg"
        >
          A little surprise, a special connection. Discover your Secret Friend!
        </motion.p>

        {/* Decorative divider */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.85, delay: 0.25 }}
          className="gold-divider my-8 w-56 sm:w-80"
        />

        {/* Animated Countdown / Festive Clock */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.3 }}
        >
          <CountdownClock />
        </motion.div>

        {/* Primary CTA */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4 }}
          className="mt-10 flex flex-col items-center gap-4"
        >
          <Link
            href="/login"
            className="btn-gold group inline-flex items-center gap-3 rounded-full px-9 py-4 text-sm uppercase tracking-[0.18em] sm:px-11 sm:py-[18px] sm:text-base"
          >
            <Gift className="h-5 w-5 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
            FIND MY FRIEND
            <ArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>

          <p className="max-w-md text-xs font-medium tracking-wide text-gold-200/80 sm:text-sm">
            Your assignment is completely secret. You only get ONE chance. Choose wisely!
          </p>
        </motion.div>

        {/* Event Stats Grid */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.5 }}
          className="mt-12 grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3"
        >
          {/* Participants */}
          <div className="glass-card flex flex-col items-center rounded-2xl p-5">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-500/10">
              <Users className="h-5 w-5 text-gold-200" />
            </div>
            <span className="font-mono text-3xl font-bold text-ivory">
              {summary.totalStudents}
            </span>
            <span className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              Participants
            </span>
          </div>

          {/* Event Status */}
          <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-5">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-500/10">
              <Lock className="h-5 w-5 text-gold-200" />
            </div>
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
            <span className="mt-2 text-[11px] text-slate-400">{statusMeta.sub}</span>
          </div>

          {/* Aggregate Reveal Progress */}
          <div className="glass-card flex flex-col items-center rounded-2xl p-5">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-500/10">
              <Shield className="h-5 w-5 text-gold-200" />
            </div>
            <span className="font-mono text-3xl font-bold text-ivory">
              {summary.revealedCount}
              <span className="text-lg text-slate-500"> / {summary.totalStudents}</span>
            </span>
            <span className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              Secrets Revealed
            </span>
            <div className="mt-2.5 h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-midnight-700/80">
              <div
                className="h-full rounded-full bg-gold-gradient transition-all duration-700"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="relative z-10 border-t border-gold-400/10 py-6 text-center text-xs text-slate-400/80">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <p>
            Protected by server-side authentication &amp; zero-leak assignment encryption.
          </p>
          <p className="font-mono text-[11px] text-gold-300/60">
            New Year Secret Friend · 2027
          </p>
        </div>
      </footer>
    </div>
  );
}
