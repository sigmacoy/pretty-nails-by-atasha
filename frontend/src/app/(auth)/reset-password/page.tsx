'use client';

import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

/**
 * PURPOSE: Reset-password page rendering ResetPasswordForm.
 * PARAMS: None.
 * RETURNS: JSX.Element - Reset password page.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls ResetPasswordForm; Next.js route `/reset-password`.
 * GOTCHAS: None.
 */
export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div
          className="w-full max-w-[440px] mx-auto min-h-[480px] rounded-3xl border border-rose-200/80 bg-white/95 p-8 animate-pulse"
          aria-hidden="true"
        />
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}