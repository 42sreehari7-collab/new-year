import Link from 'next/link';
import { ShieldCheck, Sparkles } from 'lucide-react';

interface BrandHeaderProps {
  showAdminLink?: boolean;
  rightSlot?: React.ReactNode;
}

export function BrandHeader({ showAdminLink = true, rightSlot }: BrandHeaderProps) {
  return (
    <header className="no-print relative z-20 w-full border-b border-gold-400/15 bg-midnight-950/50 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold-300/40 bg-gradient-to-br from-gold-300/20 to-midnight-800 shadow-gold-glow transition group-hover:border-gold-300/80">
            <Sparkles className="h-4 w-4 text-gold-200" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-display text-xs font-semibold tracking-[0.22em] text-gold-200 sm:text-sm">
              SECRET FRIEND
            </span>
            <span className="font-mono text-[10px] tracking-[0.28em] text-slate-400">
              CLASS OF 2027
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {rightSlot}
          {showAdminLink && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/20 bg-midnight-800/60 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-gold-300/50 hover:text-gold-100"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-gold-300/90" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
