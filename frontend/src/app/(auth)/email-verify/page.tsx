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
 * PURPOSE: Alternate email verification route that redirects to `/verify-email` with any token query parameter.
 * PARAMS: None.
 * RETURNS: JSX.Element - Suspense-wrapped redirect component (renders null).
 * SIDE EFFECTS: Redirects window.location.href to `/verify-email` on mount.
 * CALLED BY / CALLS: Calls useSearchParams; Next.js route `/email-verify`.
 * GOTCHAS: None.
 */
export default function EmailVerifyPage() {
  return (
    <Suspense fallback={null}>
      <EmailVerifyContent />
    </Suspense>
  );
}