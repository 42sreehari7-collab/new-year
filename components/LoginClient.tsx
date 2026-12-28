'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { StudentLoginListItem } from '@/lib/db/types';
import { formatRollNumber } from '@/lib/utils';
import { FireworksCanvas } from './FireworksCanvas';
import { BrandHeader } from './BrandHeader';

interface LoginClientProps {
  students: StudentLoginListItem[];
}

export function LoginClient({ students }: LoginClientProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedId) ?? null,
    [students, selectedId]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || formatRollNumber(s.id).includes(q)
    );
  }, [students, searchQuery]);

  const handleCodeChange = (raw: string) => {
    // Allow user to paste full SF27-XXXX-XXXX or type cleanly
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    setAccessCode(cleaned);
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedId) {
      setError('Please select your name from the class list.');
      return;
    }
    if (accessCode.replace(/[^A-Z0-9]/g, '').length < 6) {
      setError('Please enter your complete private access code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: selectedId, accessCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not verify your identity. Please check your access code.');
        setSubmitting(false);
        return;
      }

      router.push('/reveal');
      router.refresh();
    } catch {
      setError('Network error. Please check your connection and try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <FireworksCanvas intensity="calm" />
      <BrandHeader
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

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:py-14">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55 }}
          className="glass-card-strong w-full max-w-md rounded-3xl p-6 sm:p-8"
        >
          {/* Crest */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-300/45 bg-gradient-to-br from-gold-300/20 via-midnight-700 to-midnight-900 shadow-gold-glow">
              <Lock className="h-6 w-6 text-gold-200" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-[0.08em] text-gold-gradient sm:text-[26px]">
              STUDENT VERIFICATION
            </h1>
            <p className="mt-2 text-sm text-slate-300/90">
              Select your name and enter your private access code to unlock your Secret Friend.
            </p>
          </div>

          <div className="gold-divider my-6" />

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Student Name Dropdown with Search */}
            <div ref={dropdownRef} className="relative">
              <label className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/85">
                <UserCheck className="h-3.5 w-3.5 text-gold-300" />
                Your Name
              </label>

              <button
                type="button"
                onClick={() => setDropdownOpen((open) => !open)}
                className="input-midnight flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm"
                aria-haspopup="listbox"
                aria-expanded={dropdownOpen}
              >
                {selectedStudent ? (
                  <span className="flex items-center gap-2.5 text-ivory">
                    <span className="rounded-md border border-gold-400/30 bg-gold-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-gold-200">
                      #{formatRollNumber(selectedStudent.id)}
                    </span>
                    <span className="font-medium">{selectedStudent.name}</span>
                  </span>
                ) : (
                  <span className="text-slate-400">Choose your name from 31 students…</span>
                )}
                <ChevronDown
                  className={`h-4 w-4 text-gold-300/80 transition-transform ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {dropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-2xl border border-gold-400/30 bg-midnight-900/95 shadow-2xl backdrop-blur-xl"
                  >
                    <div className="border-b border-gold-400/15 p-2.5">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search name or roll #…"
                          autoFocus
                          className="w-full rounded-lg border border-gold-400/20 bg-midnight-950/90 py-2 pl-9 pr-3 text-sm text-ivory placeholder:text-slate-500 focus:border-gold-300/60 focus:outline-none"
                        />
                      </div>
                    </div>

                    <ul
                      role="listbox"
                      className="max-h-60 overflow-y-auto py-1.5"
                    >
                      {filteredStudents.length === 0 ? (
                        <li className="px-4 py-4 text-center text-xs text-slate-400">
                          No student matches &ldquo;{searchQuery}&rdquo;
                        </li>
                      ) : (
                        filteredStudents.map((student) => {
                          const active = student.id === selectedId;
                          return (
                            <li key={student.id}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={active}
                                onClick={() => {
                                  setSelectedId(student.id);
                                  setDropdownOpen(false);
                                  setSearchQuery('');
                                  if (error) setError(null);
                                }}
                                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition ${
                                  active
                                    ? 'bg-gold-500/20 text-gold-100'
                                    : 'text-slate-200 hover:bg-midnight-700/80'
                                }`}
                              >
                                <span className="w-7 font-mono text-[11px] font-semibold text-gold-300/80">
                                  #{formatRollNumber(student.id)}
                                </span>
                                <span className="truncate font-medium">{student.name}</span>
                              </button>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Private Access Code */}
            <div>
              <label
                htmlFor="access-code"
                className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/85"
              >
                <KeyRound className="h-3.5 w-3.5 text-gold-300" />
                Private Access Code
              </label>
              <div className="relative">
                <input
                  id="access-code"
                  type={showCode ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={accessCode}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  placeholder="SF27-XXXX-XXXX"
                  className="input-midnight w-full rounded-xl px-4 py-3 pr-11 font-mono text-sm tracking-[0.14em] placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  aria-label={showCode ? 'Hide access code' : 'Show access code'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-gold-200"
                >
                  {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                Use the private code handed to you by your class admin. Keep it confidential.
              </p>
            </div>

            {/* Error message */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-3 text-xs leading-relaxed text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="btn-gold flex w-full items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-sm uppercase tracking-[0.16em]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying Identity…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Continue to My Surprise
                </>
              )}
            </button>
          </form>

          <div className="mt-6 rounded-xl border border-gold-400/15 bg-midnight-950/60 px-4 py-3 text-center text-[11px] leading-relaxed text-slate-400">
            Authentication is verified securely on the server. Nobody else can access your
            assignment, even with your name.
          </div>
        </motion.div>
      </main>
    </div>
  );
}
