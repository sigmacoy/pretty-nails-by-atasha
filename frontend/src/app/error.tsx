'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { RefreshCw } from 'lucide-react';

/**
 * PURPOSE: Route-level React error boundary displaying a fallback UI and retry button.
 * PARAMS: props ({ error: Error & { digest?: string }; reset: () => void }) - Caught error and reset callback.
 * RETURNS: JSX.Element - Error fallback view.
 * SIDE EFFECTS: Logs error to console; calls reset() on retry click.
 * CALLED BY / CALLS: Next.js App Router error boundary.
 * GOTCHAS: None.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="rounded-2xl border border-rose-200/80 p-8 sm:p-12 bg-white/90 shadow-card text-center max-w-md w-full">
        <h2 className="text-2xl sm:text-3xl font-serif font-normal text-stone-900 mb-2">
          Studio service interruption
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 mb-6 font-sans leading-relaxed">
          The studio interface encountered an unexpected interruption. You can retry the operation or return to the main salon directory.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button onClick={reset} className="h-14 px-8 rounded-full bg-rose-900 hover:bg-rose-950 text-white font-sans font-medium text-xs sm:text-sm gap-2">
            <RefreshCw className="h-4 w-4" />
            Try Again
          </Button>
          <Button
            variant="outline"
            className="h-14 px-8 rounded-full border-rose-200/80 font-sans font-medium text-xs sm:text-sm"
            onClick={() => window.location.href = '/'}
          >
            Return to Studio
          </Button>
        </div>
        {process.env.NODE_ENV === 'development' && (
          <details className="mt-8 text-left p-4 bg-rose-50/50 border border-rose-200/60 rounded-xl text-xs font-mono">
            <summary className="font-medium font-sans text-stone-700 cursor-pointer mb-2">Diagnostic Details</summary>
            <pre className="whitespace-pre-wrap text-rose-800">
              {error.message}
              {error.digest && `\nDigest: ${error.digest}`}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}
