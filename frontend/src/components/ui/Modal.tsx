'use client';

import { Fragment, ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  showClose?: boolean;
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  full: 'max-w-3xl',
};

/**
 * PURPOSE: Renders an accessible modal dialog with backdrop, optional header, and close button.
 * PARAMS: props (ModalProps) - isOpen, onClose, optional title, description, children, size ('sm'|'md'|'lg'|'xl'|'full'), and showClose.
 * RETURNS: JSX.Element | null - Modal overlay and dialog when isOpen is true, or null when closed.
 * SIDE EFFECTS: Calls onClose when clicking the backdrop or close button.
 * CALLED BY / CALLS: Calls Button and cn; used by confirmation and detail modals.
 * GOTCHAS: Stops click propagation inside the dialog container so inner clicks do not trigger onClose.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = 'md',
  showClose = true,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <Fragment>
      <div
        className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 z-50 overflow-y-auto p-4"
        onClick={onClose}
      >
        <div className="flex min-h-full items-center justify-center">
          <div
            className={cn(
              'relative w-full rounded-xl border border-rose-200/80 bg-card text-card-foreground shadow-float my-8',
              sizeClasses[size]
            )}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? 'modal-title' : undefined}
            aria-describedby={description ? 'modal-description' : undefined}
            onClick={(e) => e.stopPropagation()}
          >
            {(title || showClose) && (
              <div className="flex items-start justify-between p-5 sm:p-6 border-b border-rose-200/80">
                <div>
                  {title && (
                    <h2 id="modal-title" className="text-base sm:text-lg font-serif font-medium text-stone-900">
                      {title}
                    </h2>
                  )}
                  {description && (
                    <p id="modal-description" className="mt-1 text-xs sm:text-sm text-stone-500 font-normal">
                      {description}
                    </p>
                  )}
                </div>
                {showClose && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    className="h-8 w-8 text-stone-500 hover:text-stone-900 rounded-md shrink-0 ml-4"
                    aria-label="Close dialog"
                  >
                    <X className="h-4 w-4 stroke-[1.5]" />
                  </Button>
                )}
              </div>
            )}
            <div className="p-5 sm:p-6">{children}</div>
          </div>
        </div>
      </div>
    </Fragment>,
    document.body
  );
}
