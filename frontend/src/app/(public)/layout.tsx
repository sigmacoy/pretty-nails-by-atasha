import { Layout } from '@/components/layout';
import type { ReactNode } from 'react';

/**
 * PURPOSE: Layout wrapper for public routes, delegating to the shared Layout component.
 * PARAMS: { children } ({ children: ReactNode }) - Public page content.
 * RETURNS: JSX.Element - Public page layout.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls Layout; used by (public) route group.
 * GOTCHAS: None.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return <Layout>{children}</Layout>;
}