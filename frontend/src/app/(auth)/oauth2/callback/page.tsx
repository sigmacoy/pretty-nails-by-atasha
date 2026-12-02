'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { authApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';
import { isSafeRedirect } from '@/lib/utils';

function OAuth2CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  useEffect(() => {
    const handleCallback = async () => {
      const token = searchParams.get('token');
      const error = searchParams.get('error');

      if (error) {
        toast.error('OAuth2 authentication failed. Please try again.');
        router.push('/login');
        return;
      }

      if (!token) {
        toast.error('No authentication token received. Please try again.');
        router.push('/login');
        return;
      }

      try {
        localStorage.setItem('prettynails_token', token);
        document.cookie = `prettynails_token=${token}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
        // Fetch user info using the token
        const response = await authApi.me();
        login(response.data);

        // Get redirect URL from sessionStorage or default to home
        // Redirect admins to admin dashboard
        const storedRedirect = sessionStorage.getItem('oauth_redirect') || '/';
        const safeRedirect = isSafeRedirect(storedRedirect) ? storedRedirect : '/';
        const redirectTo = response.data?.role === 'ADMIN'
          ? '/admin'
          : safeRedirect;
        sessionStorage.removeItem('oauth_redirect');

        toast.success('Signed in successfully with OAuth2.');
        router.push(redirectTo);
        router.refresh();
      } catch (err) {
        console.error('OAuth2 callback error:', err);
        toast.error('Failed to complete authentication. Please try again.');
        router.push('/login');
      }
    };

    handleCallback();
  }, [searchParams, router, login]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FFF0F3][#160D12] px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-rose-800" />
        <p className="text-stone-600 font-sans">
          Completing sign in...
        </p>
      </div>
    </div>
  );
}

/**
 * PURPOSE: Handles OAuth2 redirect callback, stores the received JWT token, loads user state, and redirects.
 * PARAMS: None.
 * RETURNS: JSX.Element - OAuth2 processing/error view.
 * SIDE EFFECTS: Writes `prettynails_token` to localStorage and document.cookie, calls authApi.me() and useAuth().login(), and navigates.
 * CALLED BY / CALLS: Calls authApi.me, useAuth().login, and isSafeRedirect; Next.js route `/oauth2/callback`.
 * GOTCHAS: Validates redirect target with isSafeRedirect().
 */
export default function OAuth2CallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#FFF0F3][#160D12] px-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-rose-800" />
          <p className="text-stone-600 font-sans">
            Loading...
          </p>
        </div>
      </div>
    }>
      <OAuth2CallbackContent />
    </Suspense>
  );
}