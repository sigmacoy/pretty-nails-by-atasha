'use client';

import { ReactNode } from 'react';
import { Layout } from './Layout';

/**
 * PURPOSE: Layout wrapper for customer-facing authenticated pages.
 * PARAMS: { children } ({ children: ReactNode }) - Page content to render inside the layout.
 * RETURNS: JSX.Element - Customer layout shell wrapping children.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Used by customer route group layout.
 * GOTCHAS: None.
 */
export function CustomerLayout({ children }: { children: ReactNode }) {
  return <Layout>{children}</Layout>;
}