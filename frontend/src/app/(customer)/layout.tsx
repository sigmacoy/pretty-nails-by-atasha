'use client';

import { ReactNode } from 'react';
import { Layout } from '@/components/layout';

/**
 * PURPOSE: Layout wrapper for authenticated customer routes.
 * PARAMS: { children } ({ children: ReactNode }) - Customer page content.
 * RETURNS: JSX.Element - Customer layout shell.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls CustomerLayout; Next.js (customer) route group layout.
 * GOTCHAS: None.
 */
export default function CustomerLayout({ children }: { children: ReactNode }) {
  return <Layout>{children}</Layout>;
}