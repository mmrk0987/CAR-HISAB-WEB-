import { AlertTriangle, ExternalLink, RefreshCw, X } from 'lucide-react';
import type { AppLanguage, GoogleAuthErrorState } from '../types/carHisab';

interface GoogleAuthDiagnosticCardProps {
  language: AppLanguage;
  error: GoogleAuthErrorState;
  isSigningIn?: boolean;
  onRetry: () => void;
  onTryRedirect?: () => void;
  onDismiss: () => void;
}

export function GoogleAuthDiagnosticCard({
  language,
  error,
  isSigningIn = false,
  onRetry,
  onTryRedirect,
  onDismiss,
}: GoogleAuthDiagnosticCardProps) {
  const isBn = language === 'BANGLA';
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-left text-x-text"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
          <div className="space-y-1">
            <h3 className="text-xs font-extrabold leading-snug text-x-text">{error.title}</h3>
            <p className="text-xs leading-relaxed text-x-text">
              {error.message}
            </p>
            <p className="text-[11px] leading-relaxed text-x-muted">
              {error.hint}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-mono text-[11px] text-x-muted">
              <span>{error.code}</span>
              {error.hostname && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="break-all">{error.hostname}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label={isBn ? 'বন্ধ করুন' : 'Dismiss'}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-x-muted hover:bg-x-hover hover:text-x-text"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isSigningIn}
          onClick={onRetry}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSigningIn ? 'animate-spin' : ''}`} />
          <span>{isBn ? 'আবার চেষ্টা করুন' : 'Try Again'}</span>
        </button>

        {error.canTryRedirect && onTryRedirect && (
          <button
            type="button"
            disabled={isSigningIn}
            onClick={onTryRedirect}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-x-border-strong bg-x-surface px-3.5 py-2 text-xs font-bold text-x-text transition hover:bg-x-hover disabled:opacity-60 whitespace-nowrap"
          >
            <span>{isBn ? 'Redirect দিয়ে লগইন' : 'Sign In via Redirect'}</span>
          </button>
        )}

        {error.isIframe && currentUrl && (
          <a
            href={currentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-x-border-strong bg-x-surface px-3.5 py-2 text-xs font-bold text-x-accent-fg transition hover:bg-x-hover whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{isBn ? 'নতুন ট্যাবে খুলুন' : 'Open in New Tab'}</span>
          </a>
        )}
      </div>
    </div>
  );
}
