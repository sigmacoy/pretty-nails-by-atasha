'use client';

import { Suspense } from 'react';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

/**
 * PURPOSE: Forgot-password page rendering ForgotPasswordForm.
 * PARAMS: None.
 * RETURNS: JSX.Element - Forgot password page.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls ForgotPasswordForm; Next.js route `/forgot-password`.
 * GOTCHAS: None.
 */
export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div
          className="w-full max-w-[440px] mx-auto min-h-[480px] rounded-3xl border border-rose-200/80 bg-white/95 p-8 animate-pulse"
          aria-hidden="true"
        />
      }
    >
      <ForgotPasswordForm />
    </Suspense>
  );
}