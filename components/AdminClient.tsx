'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { AdminDashboardSnapshot, IssuedAccessCodeSlip } from '@/lib/db/types';
import { formatRollNumber, formatTimestamp } from '@/lib/utils';
import { FireworksCanvas } from './FireworksCanvas';
import { BrandHeader } from './BrandHeader';

interface AdminClientProps {
  initialAuthenticated: boolean;
  initialSnapshot: AdminDashboardSnapshot | null;
}

export function AdminClient({ initialAuthenticated, initialSnapshot }: AdminClientProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot | null>(initialSnapshot);

  // Login form state
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard interactive state
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'revealed' | 'pending' | 'no-code'>('all');

  // One-time access code slip modal (held ONLY in React memory, never saved)
  const [issuedSlips, setIssuedSlips] = useState<IssuedAccessCodeSlip[] | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Lock confirmation modal
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [lockPhrase, setLockPhrase] = useState('');

  // Pre-launch reset modal
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetPhrase, setResetPhrase] = useState('');
  const [resetPassword, setResetPassword] = useState('');

  const refreshSnapshot = useCallback(async () => {
    const res = await fetch('/api/admin/status', { cache: 'no-store' });
    if (res.status === 401) {
      setAuthenticated(false);
      setSnapshot(null);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as AdminDashboardSnapshot;
      setSnapshot(data);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!password.trim()) {
      setLoginError('Please enter the administrator password.');
      return;
    }
    setLoginBusy(true);
    try {
      const res = await fetch('/api/auth/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoginError(data.error || 'Authentication failed.');
        setLoginBusy(false);
        return;
      }
      setAuthenticated(true);
      setPassword('');
      await refreshSnapshot();
    } catch {
      setLoginError('Network error while signing in.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'admin' }),
    });
    setAuthenticated(false);
    setSnapshot(null);
    setIssuedSlips(null);
  };

  const handleIssueCodes = async (mode: 'missing' | 'all' | 'single', studentId?: number) => {
    setFeedback(null);
    setBusyAction(mode === 'single' ? `rotate-${studentId}` : `codes-${mode}`);
    try {
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, studentId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to issue access codes.' });
        return;
      }
      if (data.count === 0) {
        setFeedback({ type: 'success', text: 'All 31 students already have access codes issued.' });
      } else {
        setIssuedSlips(data.issued as IssuedAccessCodeSlip[]);
        setFeedback({
          type: 'success',
          text: `Issued ${data.count} unique access code(s). Download or print them before closing the modal — plaintext codes are never stored.`,
        });
      }
      await refreshSnapshot();
    } catch {
      setFeedback({ type: 'error', text: 'Network error while issuing access codes.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerate = async () => {
    setFeedback(null);
    setBusyAction('generate');
    try {
      const res = await fetch('/api/admin/generate', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to generate assignments.' });
        return;
      }
      setFeedback({
        type: 'success',
        text: `All 31 assignments generated & validated (0 self-matches, 0 duplicates). Review the integrity seal and lock the event to launch.`,
      });
      await refreshSnapshot();
    } catch {
      setFeedback({ type: 'error', text: 'Network error while generating assignments.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmLock = async () => {
    setFeedback(null);
    setBusyAction('lock');
    try {
      const res = await fetch('/api/admin/lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: lockPhrase.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Could not lock the event.' });
        return;
      }
      setLockModalOpen(false);
      setLockPhrase('');
      setFeedback({
        type: 'success',
        text: 'Event permanently locked & launched! Students can now sign in and reveal their Secret Friend.',
      });
      await refreshSnapshot();
    } catch {
      setFeedback({ type: 'error', text: 'Network error while locking the event.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmReset = async () => {
    setFeedback(null);
    setBusyAction('reset');
    try {
      const res = await fetch('/api/admin/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmation: resetPhrase.trim(),
          password: resetPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Reset was refused.' });
        return;
      }
      setResetModalOpen(false);
      setResetPhrase('');
      setResetPassword('');
      setFeedback({
        type: 'success',
        text: 'Pre-launch draft assignments cleared. Student access codes were preserved.',
      });
      await refreshSnapshot();
    } catch {
      setFeedback({ type: 'error', text: 'Network error while resetting event.' });
    } finally {
      setBusyAction(null);
    }
  };

  const downloadCsv = (slips: IssuedAccessCodeSlip[]) => {
    const header = 'Roll Number,Student Name,Private Access Code\n';
    const rows = slips
      .map(
        (s) =>
          `${formatRollNumber(s.studentId)},"${s.studentName.replace(/"/g, '""')}",${s.accessCode}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `secret-friend-2027-access-codes-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copySingleCode = async (slip: IssuedAccessCodeSlip) => {
    try {
      await navigator.clipboard.writeText(
        `New Year Secret Friend 2027\nName: ${slip.studentName}\nAccess Code: ${slip.accessCode}`
      );
      setCopiedId(slip.studentId);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const filteredStudents = useMemo(() => {
    if (!snapshot) return [];
    const q = search.trim().toLowerCase();
    return snapshot.students.filter((s) => {
      if (filter === 'revealed' && !s.hasRevealed) return false;
      if (filter === 'pending' && s.hasRevealed) return false;
      if (filter === 'no-code' && s.hasAccessCode) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || formatRollNumber(s.id).includes(q);
    });
  }, [snapshot, search, filter]);

  // ============================================================================
  // Unauthenticated Admin Login View
  // ============================================================================
  if (!authenticated || !snapshot) {
    return (
      <div className="relative flex min-h-screen flex-col overflow-x-clip">
        <FireworksCanvas intensity="calm" />
        <BrandHeader
          showAdminLink={false}
          rightSlot={
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/20 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-gold-300/50 hover:text-gold-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
          }
        />
        <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card-strong w-full max-w-md rounded-3xl p-7 sm:p-8"
          >
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-300/40 bg-midnight-800 shadow-gold-glow">
                <ShieldCheck className="h-7 w-7 text-gold-200" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-[0.08em] text-gold-gradient">
                ADMIN PORTAL
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Manage access codes, generate and lock the 31-student draw, and monitor participation
                status. Secret pairings are never displayed here.
              </p>
            </div>

            <div className="gold-divider my-6" />

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/85"
                >
                  Administrator Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter ADMIN_PASSWORD"
                    className="input-midnight w-full rounded-xl px-4 py-3 pr-11 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-gold-200"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="btn-gold flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm uppercase tracking-[0.15em]"
              >
                {loginBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing In…
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Unlock Dashboard
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </main>
      </div>
    );
  }

  // ============================================================================
  // Authenticated Admin Dashboard
  // ============================================================================
  const canGenerate = snapshot.status === 'SETUP' && !snapshot.isLocked;
  const canLock = snapshot.status === 'GENERATED' && !snapshot.isLocked;
  const canReset =
    !snapshot.isLocked && snapshot.status === 'GENERATED' && snapshot.revealedCount === 0;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <div className="no-print">
        <FireworksCanvas intensity="calm" />
        <BrandHeader
          showAdminLink={false}
          rightSlot={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshSnapshot}
                className="btn-outline-gold inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-outline-gold inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          }
        />

        <main className="relative z-10 mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
          {/* Header Banner */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-200">
                <Database className="h-3.5 w-3.5" />
                {snapshot.driver === 'supabase'
                  ? 'Supabase PostgreSQL · RLS Active'
                  : 'Encrypted Local Vault · AES-256-GCM'}
              </div>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-[0.06em] text-gold-gradient sm:text-4xl">
                Event Control Center
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Participation &amp; lifecycle management only — individual secret pairings are
                cryptographically hidden from administrators.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-200 sm:self-auto">
              <ShieldCheck className="h-4 w-4" />
              Zero-Leak Privacy Mode Active
            </div>
          </div>

          {/* Feedback Alert */}
          <AnimatePresence>
            {feedback && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm ${
                  feedback.type === 'success'
                    ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                    : 'border-rose-400/35 bg-rose-500/15 text-rose-100'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  )}
                  <span>{feedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Metrics Row */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="glass-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                <Users className="h-4 w-4 text-gold-300" />
                Registered
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-ivory">
                {snapshot.totalStudents}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Exact class roster locked</p>
            </div>

            <div className="glass-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                <KeyRound className="h-4 w-4 text-gold-300" />
                Codes Issued
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-ivory">
                {snapshot.codesIssuedCount}
                <span className="text-base text-slate-500"> / {snapshot.totalStudents}</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Stored as salted scrypt hashes</p>
            </div>

            <div className="glass-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                <Lock className="h-4 w-4 text-gold-300" />
                Event State
              </div>
              <p className="mt-2 font-display text-xl font-bold text-gold-gradient sm:text-2xl">
                {snapshot.status}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {snapshot.isLocked
                  ? `Locked ${formatTimestamp(snapshot.lockedAt)}`
                  : snapshot.status === 'GENERATED'
                  ? 'Ready for final lock'
                  : 'Awaiting draw generation'}
              </p>
            </div>

            <div className="glass-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                <Sparkles className="h-4 w-4 text-gold-300" />
                Revealed
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-ivory">
                {snapshot.revealedCount}
                <span className="text-base text-slate-500"> / {snapshot.totalStudents}</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {snapshot.loggedInCount} student(s) signed in
              </p>
            </div>
          </div>

          {/* 3-Step Event Engine Panel */}
          <div className="glass-card-strong rounded-3xl p-5 sm:p-7">
            <div className="flex flex-col justify-between gap-3 border-b border-gold-400/15 pb-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-xl font-bold tracking-[0.06em] text-ivory">
                  Assignment Engine &amp; Launch Workflow
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Follow these steps once before launching the class Secret Friend celebration.
                </p>
              </div>
              {snapshot.integrityHashPreview && (
                <div className="rounded-xl border border-gold-400/25 bg-midnight-950/75 px-3 py-1.5 font-mono text-[11px] text-gold-200">
                  Seal: {snapshot.integrityHashPreview}
                </div>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Step 1: Codes */}
              <div className="flex flex-col justify-between rounded-2xl border border-gold-400/20 bg-midnight-950/55 p-5">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300">
                    Step 01
                  </span>
                  <h3 className="mt-1 text-base font-semibold text-ivory">
                    Issue Student Access Codes
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    Generate unique 8-character private codes for all 31 students. Codes are shown
                    once for printing/CSV and stored only as scrypt hashes.
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null || snapshot.codesIssuedCount === snapshot.totalStudents}
                    onClick={() => handleIssueCodes('missing')}
                    className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs uppercase tracking-[0.12em]"
                  >
                    {busyAction === 'codes-missing' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="h-3.5 w-3.5" />
                    )}
                    Issue Missing ({snapshot.totalStudents - snapshot.codesIssuedCount})
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleIssueCodes('all')}
                    className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
                  >
                    Regenerate All
                  </button>
                </div>
              </div>

              {/* Step 2: Generate Derangement */}
              <div className="flex flex-col justify-between rounded-2xl border border-gold-400/20 bg-midnight-950/55 p-5">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300">
                    Step 02
                  </span>
                  <h3 className="mt-1 text-base font-semibold text-ivory">
                    Generate &amp; Validate Draw
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    Creates a CSPRNG uniform derangement over all 31 students: 0 self-matches,
                    0 duplicate recipients, cryptographically sealed.
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!canGenerate || busyAction !== null}
                    onClick={handleGenerate}
                    className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs uppercase tracking-[0.12em]"
                  >
                    {busyAction === 'generate' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Shuffle className="h-3.5 w-3.5" />
                    )}
                    {snapshot.status === 'SETUP' ? 'Generate Assignments' : 'Already Generated'}
                  </button>

                  {canReset && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => setResetModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Pre-Launch Reset
                    </button>
                  )}
                </div>
              </div>

              {/* Step 3: Lock & Launch */}
              <div className="flex flex-col justify-between rounded-2xl border border-gold-400/20 bg-midnight-950/55 p-5">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300">
                    Step 03
                  </span>
                  <h3 className="mt-1 text-base font-semibold text-ivory">
                    Lock &amp; Launch Event
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    Permanently locks the database, disables regeneration &amp; reset forever, and
                    opens private reveals to all 31 students.
                  </p>
                </div>
                <div className="mt-5">
                  <button
                    type="button"
                    disabled={!canLock || busyAction !== null}
                    onClick={() => setLockModalOpen(true)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition ${
                      snapshot.isLocked
                        ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                        : canLock
                        ? 'btn-gold'
                        : 'cursor-not-allowed border border-gold-400/15 bg-midnight-800/50 text-slate-500'
                    }`}
                  >
                    {snapshot.isLocked ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Permanently Locked
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        Lock &amp; Launch
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Mathematical Validation Checklist */}
            {snapshot.lastValidation && (
              <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                <p className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  Mathematical Derangement Validation Proof (No Pairings Exposed)
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs text-emerald-100/90 sm:grid-cols-4">
                  <div className="rounded-lg bg-midnight-950/60 px-3 py-2">
                    <span className="text-slate-400">Assignments:</span>{' '}
                    <strong className="font-mono">{snapshot.lastValidation.assignmentCount}/31</strong>
                  </div>
                  <div className="rounded-lg bg-midnight-950/60 px-3 py-2">
                    <span className="text-slate-400">Unique Givers:</span>{' '}
                    <strong className="font-mono">{snapshot.lastValidation.uniqueGivers}/31</strong>
                  </div>
                  <div className="rounded-lg bg-midnight-950/60 px-3 py-2">
                    <span className="text-slate-400">Unique Receivers:</span>{' '}
                    <strong className="font-mono">{snapshot.lastValidation.uniqueRecipients}/31</strong>
                  </div>
                  <div className="rounded-lg bg-midnight-950/60 px-3 py-2">
                    <span className="text-slate-400">Self / Duplicates:</span>{' '}
                    <strong className="font-mono text-emerald-300">
                      {snapshot.lastValidation.selfMatches} / {snapshot.lastValidation.duplicatePairs}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 31-Student Participation Table (NO PAIRINGS!) */}
          <div className="glass-card rounded-3xl p-5 sm:p-7">
            <div className="flex flex-col justify-between gap-4 border-b border-gold-400/15 pb-4 md:flex-row md:items-center">
              <div>
                <h2 className="font-display text-xl font-bold tracking-[0.06em] text-ivory">
                  Class Participation Roster ({snapshot.students.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Tracks access code issuance &amp; reveal completion only. Zero pairings shown.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student…"
                    className="input-midnight w-full rounded-xl py-2 pl-9 pr-3 text-xs sm:w-48"
                  />
                </div>
                <div className="flex items-center gap-1 rounded-xl border border-gold-400/20 bg-midnight-950/70 p-1 text-[11px]">
                  {(
                    [
                      ['all', 'All'],
                      ['revealed', 'Revealed'],
                      ['pending', 'Pending'],
                      ['no-code', 'No Code'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`rounded-lg px-2.5 py-1 font-medium transition ${
                        filter === key
                          ? 'bg-gold-500/25 text-gold-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-gold-400/15 text-[11px] uppercase tracking-[0.16em] text-gold-200/75">
                    <th className="py-3 pl-2 pr-3">Roll</th>
                    <th className="px-3 py-3">Student Name</th>
                    <th className="px-3 py-3">Access Code</th>
                    <th className="px-3 py-3">Signed In</th>
                    <th className="px-3 py-3">Secret Reveal</th>
                    <th className="px-3 py-3">Revealed At</th>
                    <th className="py-3 pl-3 pr-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="transition hover:bg-midnight-700/35">
                      <td className="py-3 pl-2 pr-3 font-mono font-semibold text-gold-300/85">
                        #{formatRollNumber(s.id)}
                      </td>
                      <td className="px-3 py-3 font-medium text-ivory">{s.name}</td>
                      <td className="px-3 py-3">
                        {s.hasAccessCode ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            Issued
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] text-amber-200">
                            Missing
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-slate-300">
                        {s.hasLoggedIn ? (
                          <span className="text-sky-200">Yes</span>
                        ) : (
                          <span className="text-slate-500">No</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {s.hasRevealed ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-gold-300/35 bg-gold-500/15 px-2.5 py-0.5 text-[11px] font-medium text-gold-100">
                            <Sparkles className="h-3 w-3" />
                            Revealed
                          </span>
                        ) : (
                          <span className="text-slate-500">Pending</span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-slate-400">
                        {formatTimestamp(s.revealedAt)}
                      </td>
                      <td className="py-3 pl-3 pr-2 text-right">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleIssueCodes('single', s.id)}
                          className="btn-outline-gold inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px]"
                        >
                          {busyAction === `rotate-${s.id}` ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <KeyRound className="h-3 w-3" />
                          )}
                          {s.hasAccessCode ? 'Rotate PIN' : 'Issue PIN'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Log Panel */}
          <div className="glass-card rounded-3xl p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold tracking-[0.06em] text-ivory">
              Privacy-Safe Activity Log
            </h2>
            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
              {snapshot.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-1 rounded-xl border border-white/5 bg-midnight-950/60 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded bg-gold-500/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-gold-200">
                      {log.actor}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-200">
                      {log.action}
                    </span>
                    <span className="text-slate-400">{log.detail}</span>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-slate-500">
                    {formatTimestamp(log.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </main>

        {/* One-Time Access Code Slips Modal */}
        <AnimatePresence>
          {issuedSlips && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-card-strong flex max-h-[88vh] w-full max-w-3xl flex-col rounded-3xl p-6"
              >
                <div className="flex items-start justify-between gap-4 border-b border-gold-400/20 pb-4">
                  <div>
                    <h3 className="font-display text-xl font-bold text-gold-gradient">
                      One-Time Student Access Codes
                    </h3>
                    <p className="mt-1 text-xs text-amber-200/90">
                      Save, download CSV, or print these slips now! Plaintext codes are immediately
                      discarded from the server and cannot be viewed again.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIssuedSlips(null)}
                    className="rounded-lg p-1 text-slate-400 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => downloadCsv(issuedSlips)}
                    className="btn-gold inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs uppercase tracking-[0.12em]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn-outline-gold inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Slips
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                  {issuedSlips.map((slip) => (
                    <div
                      key={slip.studentId}
                      className="flex items-center justify-between rounded-xl border border-gold-400/25 bg-midnight-950/85 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ivory">
                          #{formatRollNumber(slip.studentId)} · {slip.studentName}
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-bold tracking-[0.12em] text-gold-200">
                          {slip.accessCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copySingleCode(slip)}
                        className="ml-2 shrink-0 rounded-lg border border-gold-400/25 p-1.5 text-gold-200 hover:bg-gold-500/15"
                        title="Copy message"
                      >
                        {copiedId === slip.studentId ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Lock Confirmation Modal */}
        <AnimatePresence>
          {lockModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-card-strong w-full max-w-md rounded-3xl p-6"
              >
                <div className="flex items-center gap-3 text-amber-200">
                  <AlertTriangle className="h-6 w-6 shrink-0" />
                  <h3 className="font-display text-xl font-bold">Lock &amp; Launch Forever</h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  Once locked, all 31 assignments become <strong>permanently immutable</strong>.
                  Neither students nor admins can regenerate, exchange, or reset assignments.
                </p>
                <label className="mt-4 block text-xs font-semibold text-gold-200">
                  Type <code className="font-mono text-gold-300">LOCK 2027</code> to confirm:
                </label>
                <input
                  type="text"
                  value={lockPhrase}
                  onChange={(e) => setLockPhrase(e.target.value)}
                  placeholder="LOCK 2027"
                  className="input-midnight mt-2 w-full rounded-xl px-4 py-2.5 font-mono text-sm"
                />
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLockModalOpen(false);
                      setLockPhrase('');
                    }}
                    className="btn-outline-gold rounded-xl px-4 py-2 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={lockPhrase.trim() !== 'LOCK 2027' || busyAction === 'lock'}
                    onClick={handleConfirmLock}
                    className="btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs uppercase tracking-[0.12em]"
                  >
                    {busyAction === 'lock' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Confirm Permanent Lock
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pre-Launch Reset Modal */}
        <AnimatePresence>
          {resetModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-card-strong w-full max-w-md rounded-3xl p-6"
              >
                <div className="flex items-center gap-3 text-rose-300">
                  <RotateCcw className="h-6 w-6 shrink-0" />
                  <h3 className="font-display text-xl font-bold">Pre-Launch Reset</h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  This clears the draft assignments before the event launches (student access codes
                  are preserved). This action is permanently disabled once the event is locked.
                </p>
                <input
                  type="password"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Re-enter ADMIN_PASSWORD"
                  className="input-midnight mt-4 w-full rounded-xl px-4 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={resetPhrase}
                  onChange={(e) => setResetPhrase(e.target.value)}
                  placeholder="Type RESET 2027"
                  className="input-midnight mt-2.5 w-full rounded-xl px-4 py-2.5 font-mono text-sm"
                />
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResetModalOpen(false);
                      setResetPhrase('');
                      setResetPassword('');
                    }}
                    className="btn-outline-gold rounded-xl px-4 py-2 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      resetPhrase.trim() !== 'RESET 2027' ||
                      !resetPassword.trim() ||
                      busyAction === 'reset'
                    }
                    onClick={handleConfirmReset}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-400/50 bg-rose-500/25 px-5 py-2 text-xs font-bold uppercase tracking-[0.12em] text-rose-100 disabled:opacity-50"
                  >
                    {busyAction === 'reset' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Reset Draft
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Print-Only Cutout Slips View */}
      {issuedSlips && (
        <div className="print-only-slips hidden p-6">
          <h1 className="mb-4 text-center text-xl font-bold">
            New Year Secret Friend 2027 — Private Student Access Slips
          </h1>
          <div className="grid grid-cols-2 gap-3">
            {issuedSlips.map((slip) => (
              <div key={slip.studentId} className="print-slip-card rounded-lg p-3">
                <p className="text-[10px] font-bold uppercase tracking-widest">
                  Confidential · Do Not Share
                </p>
                <p className="mt-1 text-sm font-bold">
                  #{formatRollNumber(slip.studentId)} — {slip.studentName}
                </p>
                <p className="mt-1 font-mono text-base font-bold tracking-widest">
                  Code: {slip.accessCode}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
