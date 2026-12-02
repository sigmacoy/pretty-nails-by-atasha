'use client';

import { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import { AdminLayout } from '@/components/layout';
import { AdminErrorProvider, AdminErrorBanner } from '@/lib/auth';

/**
 * PURPOSE: Layout wrapper for admin routes, providing AdminErrorProvider, AdminErrorBanner, and AdminLayout.
 * PARAMS: { children } ({ children: ReactNode }) - Admin page content.
 * RETURNS: JSX.Element - Admin route layout.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls AdminErrorProvider, AdminErrorBanner, AdminLayout; Next.js (admin) route group layout.
 * GOTCHAS: None.
 */
export default function AdminRouteLayout({ children }: { children: ReactNode }) {
  const { isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50/50[#0F0F10]">
        <div className="h-5 w-5 rounded-full border-2 border-stone-300 border-t-primary animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50/50[#0F0F10]">
        <p className="text-sm font-medium text-stone-600">Access denied</p>
      </div>
    );
  }

  return (
    <AdminErrorProvider>
      <AdminLayout>
        <AdminErrorBanner />
        {children}
      </AdminLayout>
    </AdminErrorProvider>
  );
}