'use client';

import Link from 'next/link';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

export default function AppErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#03050C] px-4 py-12 text-center text-[#F7F3E8]">
      <div className="glass-card-strong w-full max-w-lg rounded-3xl p-8">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/35 bg-amber-400/10">
          <AlertTriangle className="h-7 w-7 text-amber-200" />
        </div>
        <h1 className="font-display text-2xl font-bold text-gold-gradient">
          Something Went Wrong
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          We hit a temporary server issue loading this page. Please try again in a moment.
        </p>
        {error?.digest && (
          <p className="mt-3 font-mono text-[11px] text-slate-400">
            Reference: {error.digest}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs uppercase tracking-[0.14em]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="btn-outline-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs uppercase tracking-[0.14em]"
          >
            <Home className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
