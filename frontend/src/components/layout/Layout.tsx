'use client';

import { ReactNode } from 'react';
import { Header } from './Header';
import { Footer } from './Footer';

interface LayoutProps {
  children: ReactNode;
}

/**
 * PURPOSE: Standard public page layout wrapping Header, main content, and Footer.
 * PARAMS: { children } (LayoutProps) - Page content.
 * RETURNS: JSX.Element - Full-page flex layout.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls Header and Footer; used by public route group layout.
 * GOTCHAS: None.
 */
export function Layout({ children }: LayoutProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}