'use client';

import { Suspense } from 'react';
import { RegisterForm } from '@/components/auth/RegisterForm';

/**
 * PURPOSE: Registration page rendering RegisterForm.
 * PARAMS: None.
 * RETURNS: JSX.Element - Register page.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls RegisterForm; Next.js route `/register`.
 * GOTCHAS: None.
 */
export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div
          className="w-full max-w-[460px] mx-auto min-h-[520px] rounded-3xl border border-rose-200/80 bg-white/95 p-8 animate-pulse"
          aria-hidden="true"
        />
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
