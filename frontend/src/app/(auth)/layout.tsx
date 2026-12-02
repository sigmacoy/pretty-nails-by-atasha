import { ReactNode } from 'react';

/**
 * PURPOSE: Layout wrapper for authentication routes (login, register, password reset, verification).
 * PARAMS: { children } ({ children: ReactNode }) - Auth page content.
 * RETURNS: JSX.Element - Centered auth layout.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Next.js (auth) route group layout.
 * GOTCHAS: None.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FFF0F3] text-stone-900 px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        {children}
      </div>
    </div>
  );
}
