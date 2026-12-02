'use client';

import { Suspense } from 'react';
import { VerifyEmailForm } from '@/components/auth/VerifyEmailForm';

/**
 * PURPOSE: Email verification page rendering VerifyEmailForm.
 * PARAMS: None.
 * RETURNS: JSX.Element - Verify email page.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls VerifyEmailForm; Next.js route `/verify-email`.
 * GOTCHAS: None.
 */
export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div
          className="w-full max-w-[440px] mx-auto min-h-[480px] rounded-3xl border border-rose-200/80 bg-white/95 p-8 animate-pulse"
          aria-hidden="true"
        />
      }
    >
      <VerifyEmailForm />
    </Suspense>
  );
}