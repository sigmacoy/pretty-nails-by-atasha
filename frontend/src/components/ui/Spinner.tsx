'use client';

import { HTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

export interface SpinnerProps extends HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses = {
  sm: 'h-4 w-4',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
};

/**
 * PURPOSE: Renders an animated circular loading spinner with accessible status role.
 * PARAMS: props (SpinnerProps) - Optional size ('sm'|'md'|'lg'), className, and div attributes; ref - Forwarded div ref.
 * RETURNS: JSX.Element - Spinner element.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Calls cn; used by SpinnerOverlay and loading states.
 * GOTCHAS: None.
 */
export const Spinner = forwardRef<HTMLDivElement, SpinnerProps>(
  ({ className, size = 'md', ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'animate-spin rounded-full border-2 border-primary border-t-transparent',
        sizeClasses[size],
        className
      )}
      role="status"
      aria-label="Loading"
      {...props}
    >
      <span className="sr-only">Loading...</span>
    </div>
  )
);

Spinner.displayName = 'Spinner';

export interface SpinnerOverlayProps {
  isVisible: boolean;
  message?: string;
}

/**
 * PURPOSE: Renders a full-screen loading overlay with a centered Spinner and optional message.
 * PARAMS: props (SpinnerOverlayProps) - isVisible flag and optional message string.
 * RETURNS: JSX.Element | null - Full-screen overlay when isVisible is true, or null.
 * SIDE EFFECTS: Blocks pointer interaction behind the fixed overlay while visible.
 * CALLED BY / CALLS: Calls Spinner.
 * GOTCHAS: None.
 */
export function SpinnerOverlay({ isVisible, message }: SpinnerOverlayProps) {
  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4 p-6 bg-card rounded-xl shadow-lg border">
        <Spinner size="lg" />
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
      </div>
    </div>
  );
}