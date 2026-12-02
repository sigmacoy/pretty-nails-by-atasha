'use client';

import { Suspense } from 'react';
import { LoginForm } from '@/components/auth/LoginForm';

/**
 * PURPOSE: Login page rendering LoginForm.
 * PARAMS: None.
 * RETURNS: JSX.Element - Login page.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls LoginForm; Next.js route `/login`.
 * GOTCHAS: None.
 */
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div
          className="w-full max-w-[440px] mx-auto min-h-[480px] rounded-3xl border border-rose-200/80 bg-white/95 p-8 animate-pulse"
          aria-hidden="true"
        />
      }
    >
      <LoginForm />
    </Suspense>
  );
}
