'use client';

import { HTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info';
}

const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    const variants = {
      default:
        'bg-primary/10 text-primary border border-primary/20/15/30',
      secondary:
        'bg-stone-100 text-stone-700 border border-stone-200/80/80',
      destructive:
        'bg-rose-50/40 text-rose-700 border border-rose-200/60/50',
      outline:
        'text-stone-700 border border-stone-200 bg-transparent',
      success:
        'bg-emerald-50/40 text-emerald-700 border border-emerald-200/60/50',
      warning:
        'bg-amber-50/40 text-amber-700 border border-amber-200/60/50',
      info:
        'bg-sky-50/40 text-sky-700 border border-sky-200/60/50',
    };

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium tracking-normal transition-colors select-none',
          variants[variant],
          className
        )}
        {...props}
      />
    );
  }
);

Badge.displayName = 'Badge';
export { Badge };
