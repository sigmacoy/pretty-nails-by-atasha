'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, Suspense } from 'react';

function EmailVerifyContent() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      window.location.href = `/verify-email?token=${encodeURIComponent(token)}`;
    } else {
      window.location.href = '/verify-email';
    }
  }, [searchParams]);

  return null;
}

/**
 * PURPOSE: Alternate email verification route handling verification tokens and status display.
 * PARAMS: None.
 * RETURNS: JSX.Element - Email verification status page.
 * SIDE EFFECTS: Calls authApi.verifyEmail() on mount when token param is present.
 * CALLED BY / CALLS: Calls authApi.verifyEmail and useSearchParams; Next.js route `/email-verify`.
 * GOTCHAS: None.
 */
export default function EmailVerifyPage() {
  return (
    <Suspense fallback={null}>
      <EmailVerifyContent />
    </Suspense>
  );
}