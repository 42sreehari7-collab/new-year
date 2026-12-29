import { CheckCircle2, Database, ExternalLink, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import type { SetupDiagnostic } from '@/lib/setup-check';

interface SetupNoticeProps {
  diagnostic: SetupDiagnostic;
}

export function SetupNotice({ diagnostic }: SetupNoticeProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#03050C] px-4 py-12 text-[#F7F3E8]">
      <div className="glass-card-strong w-full max-w-2xl rounded-3xl p-7 sm:p-10">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-gold-300/40 bg-gold-500/15">
            <ShieldAlert className="h-6 w-6 text-gold-200" />
          </div>
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-300">
              Setup Checklist · {diagnostic.code}
            </p>
            <h1 className="font-display text-2xl font-bold text-gold-gradient sm:text-3xl">
              {diagnostic.title}
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-300">
          {diagnostic.message}
        </p>

        <div className="gold-divider my-6" />

        <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold-200">
          <Database className="h-4 w-4 text-gold-300" />
          Vercel Environment Variable Status
        </h2>

        <div className="space-y-2.5">
          {diagnostic.envChecks.map((item) => (
            <div
              key={item.name}
              className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 ${
                item.configured
                  ? 'border-emerald-400/25 bg-emerald-500/10'
                  : 'border-amber-300/30 bg-amber-400/10'
              }`}
            >
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-ivory">{item.name}</p>
                <p className="mt-0.5 text-[11px] text-slate-300/80">{item.note}</p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  item.configured ? 'text-emerald-200' : 'text-amber-200'
                }`}
              >
                {item.configured ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Set
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    Missing
                  </>
                )}
              </span>
            </div>
          ))}
        </div>

        {diagnostic.showSchemaStep && (
          <div className="mt-6 rounded-2xl border border-gold-400/20 bg-midnight-950/70 p-4 text-xs leading-relaxed text-slate-300">
            <p className="font-semibold text-gold-200">Quick 3-Step Fix for Vercel:</p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5">
              <li>
                Create a free project at{' '}
                <a
                  href="https://supabase.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-gold-200 underline underline-offset-2"
                >
                  supabase.com
                  <ExternalLink className="h-3 w-3" />
                </a>
                .
              </li>
              <li>
                Open <strong>SQL Editor</strong> in Supabase, paste the contents of{' '}
                <code className="font-mono text-gold-200">supabase/schema.sql</code>, and click{' '}
                <strong>Run</strong>.
              </li>
              <li>
                In Vercel → <strong>Project Settings → Environment Variables</strong>, add the
                missing variables marked above (plus{' '}
                <code className="font-mono text-gold-200">DATABASE_DRIVER=supabase</code>), then
                trigger a <strong>Redeploy</strong>.
              </li>
            </ol>
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="/"
            className="btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs uppercase tracking-[0.14em]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Status
          </a>
        </div>
      </div>
    </div>
  );
}
