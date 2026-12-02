'use client';

import { ReactNode, useState } from 'react';
import { AdminSidebar } from './AdminSidebar';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AdminLayoutProps {
  children: ReactNode;
}

/**
 * PURPOSE: Layout wrapper for admin pages, combining AdminSidebar, mobile header toggle, and main content area.
 * PARAMS: { children } (AdminLayoutProps) - Admin page content.
 * RETURNS: JSX.Element - Admin dashboard shell.
 * SIDE EFFECTS: Manages mobile sidebar open/close state.
 * CALLED BY / CALLS: Calls AdminSidebar; used by admin route group layout.
 * GOTCHAS: None.
 */
export function AdminLayout({ children }: AdminLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-stone-50/50[#0F0F10]">
      {/* Mobile sidebar backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <AdminSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-60">
        {/* Mobile sidebar toggle button */}
        <button
          className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-white/90 border border-stone-200/80 shadow-md"
          onClick={() => setIsSidebarOpen(true)}
          aria-label="Open sidebar menu"
          aria-expanded={isSidebarOpen}
        >
          {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}