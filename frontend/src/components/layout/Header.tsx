'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Calendar, User, LogOut, LayoutDashboard, Award } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui';
import { Avatar } from '@/components/ui/Avatar';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { useAuth } from '@/lib/auth';

/**
 * Signature Studio Logo Avatar for Pretty Nails by Atasha
 */
/**
 * PURPOSE: Renders the Pretty Nails brand mark/logo at a configurable size.
 * PARAMS: props ({ className?: string; size?: 'sm' | 'md' | 'lg' }) - Optional styling and size variant.
 * RETURNS: JSX.Element - Brand mark element.
 * SIDE EFFECTS: None.
 * CALLED BY / CALLS: Used by Header and auth/layout components.
 * GOTCHAS: None.
 */
export function StudioMark({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';

  return (
    <div
      className={cn(
        'relative rounded-full overflow-hidden border border-rose-200/90 shrink-0 shadow-xs bg-rose-50/40',
        dims,
        className
      )}
      aria-hidden="true"
    >
      <img
        src="/images/logo.jpg"
        alt="Pretty Nails by Atasha"
        className="h-full w-full object-cover"
      />
    </div>
  );
}

/**
 * PURPOSE: Renders the top navigation bar with brand logo, route links, auth/user menu, and mobile drawer.
 * PARAMS: None.
 * RETURNS: JSX.Element - Site header element.
 * SIDE EFFECTS: Reads auth state via useAuth(); toggles mobile menu state; triggers logout.
 * CALLED BY / CALLS: Calls StudioMark and useAuth(); used by Layout.
 * GOTCHAS: None.
 */
export function Header() {
  const pathname = usePathname();
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isUserMenuAnimating, setIsUserMenuAnimating] = useState(false);
  const [isMenuAnimating, setIsMenuAnimating] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const hoverCloseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Shared close handler for user menu — resets animating state after exit animation
  const closeUserMenu = () => {
    if (hoverCloseTimeoutRef.current) {
      clearTimeout(hoverCloseTimeoutRef.current);
      hoverCloseTimeoutRef.current = null;
    }
    setIsUserMenuAnimating(true);
    setTimeout(() => {
      setIsUserMenuOpen(false);
      // Reset animating after exit animation completes (120ms from CSS)
      setTimeout(() => setIsUserMenuAnimating(false), 120);
    }, 120);
  };

  const openUserMenu = () => {
    if (hoverCloseTimeoutRef.current) {
      clearTimeout(hoverCloseTimeoutRef.current);
      hoverCloseTimeoutRef.current = null;
    }
    setIsUserMenuAnimating(false);
    setIsUserMenuOpen(true);
  };

  const scheduleCloseUserMenu = () => {
    if (hoverCloseTimeoutRef.current) {
      clearTimeout(hoverCloseTimeoutRef.current);
    }
    hoverCloseTimeoutRef.current = setTimeout(() => {
      if (isUserMenuOpen && !isUserMenuAnimating) {
        closeUserMenu();
      }
    }, 120);
  };

  useEffect(() => {
    if (!isUserMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        closeUserMenu();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isUserMenuOpen]);

  const closeMobileMenu = () => {
    setIsMenuAnimating(true);
    setTimeout(() => {
      setIsMenuOpen(false);
      // Reset animating after exit animation completes (180ms from CSS)
      setTimeout(() => setIsMenuAnimating(false), 180);
    }, 180);
  };

  const navigation = [
    { name: 'Home', href: '/' },
    { name: 'Services', href: '/services' },
    { name: 'Gallery', href: '/gallery' },
    { name: 'Availability', href: '/availability' },
  ];

  const customerLinks = [
    { name: 'My bookings', href: '/my-bookings', icon: Calendar },
    { name: 'Loyalty card', href: '/loyalty', icon: Award },
    { name: 'Profile', href: '/profile', icon: User },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-stone-200/80 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16" aria-label="Main navigation">
        <div className="flex items-center gap-8 lg:gap-10">
          <Link href="/" className="flex items-center gap-2.5 group" aria-label="Pretty Nails by Atasha">
            <StudioMark size="md" />
            <div className="flex flex-col">
              <span className="font-serif text-lg font-medium tracking-tight text-stone-900 leading-tight group-hover:text-primary transition-colors">
                Pretty Nails
              </span>
              <span className="text-[10px] uppercase tracking-[0.22em] text-rose-700 font-semibold leading-tight">
                by Atasha · Cebu
              </span>
            </div>
          </Link>

          <div className="hidden lg:flex lg:items-center lg:gap-6">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    'text-sm font-medium transition-colors py-1',
                    isActive
                      ? 'text-stone-900 border-b-2 border-primary -mb-0.5'
                      : 'text-stone-600 hover:text-stone-900'
                  )}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated && !isAdmin && <NotificationBell />}
          {isAuthenticated ? (
            <div
              ref={userMenuRef}
              className="relative"
              onMouseEnter={openUserMenu}
              onMouseLeave={scheduleCloseUserMenu}
            >
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "relative h-9 w-9 rounded-full p-0 border border-stone-200/60",
                  isUserMenuOpen && "z-[60]"
                )}
                onClick={() => {
                  if (isUserMenuOpen) {
                    closeUserMenu();
                  } else {
                    openUserMenu();
                  }
                }}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="true"
                aria-label="User menu"
              >
                <Avatar
                  src={user?.image}
                  name={user?.name}
                  size="sm"
                  className="h-8 w-8"
                />
              </Button>

              {(isUserMenuOpen || isUserMenuAnimating) && (
                <div className={`absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-stone-200/80 bg-card p-1.5 shadow-float z-50 ${
                  isUserMenuAnimating ? 'animate-dropdown-exit' : 'animate-dropdown-enter'
                }`}>
                  <div className="px-3 py-2 border-b border-stone-200/60 mb-1">
                    <p className="text-sm font-medium text-stone-900 truncate">{user?.name}</p>
                    <p className="text-xs text-stone-500 truncate">{user?.email}</p>
                  </div>

                  {isAdmin ? (
                    <Link
                      href="/admin"
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-100 transition-colors"
                      onClick={closeUserMenu}
                    >
                      <LayoutDashboard className="h-4 w-4 stroke-[1.5] text-stone-500" />
                      Admin dashboard
                    </Link>
                  ) : (
                    customerLinks.map((link) => (
                      <Link
                        key={link.name}
                        href={link.href}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-100 transition-colors"
                        onClick={closeUserMenu}
                      >
                        <link.icon className="h-4 w-4 stroke-[1.5] text-stone-500" />
                        {link.name}
                      </Link>
                    ))
                  )}

                  <div className="my-1 border-t border-stone-200/60" />
                  <button
                    onClick={() => {
                      logout();
                      closeUserMenu();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="h-4 w-4 stroke-[1.5]" />
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : !isLoading ? (
            <div className="hidden lg:flex lg:items-center lg:gap-3">
              <Link
                href="/login"
                className="px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-stone-700 hover:text-stone-950 transition-colors"
              >
                Sign In
              </Link>
              <Link href="/booking">
                <button
                  type="button"
                  className="px-4 py-2 rounded-full text-xs font-medium uppercase tracking-[0.14em] bg-rose-900 hover:bg-rose-950 text-white shadow-[0_2px_8px_rgba(76,5,25,0.22)] border border-rose-800/80 transition-all duration-200"
                >
                  Book Appointment
                </button>
              </Link>
            </div>
          ) : null}

          <button
            className="lg:hidden p-2 rounded-lg text-stone-700 hover:bg-stone-100"
            onClick={() => {
              if (isMenuOpen) {
                closeMobileMenu();
              } else {
                setIsMenuOpen(true);
              }
            }}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            aria-label="Toggle navigation menu"
          >
            {isMenuOpen ? <X className="h-5 w-5 stroke-[1.5]" /> : <Menu className="h-5 w-5 stroke-[1.5]" />}
          </button>
        </div>
      </nav>

      {(isMenuOpen || isMenuAnimating) && (
        <div id="mobile-menu" className={`lg:hidden border-t border-stone-200/80 bg-background/98 px-4 py-4 space-y-1 ${
          isMenuAnimating ? 'animate-dropdown-exit' : 'animate-dropdown-enter'
        }`}>
          {navigation.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'block px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                pathname === item.href
                  ? 'bg-stone-100 text-stone-900'
                  : 'text-stone-700 hover:bg-stone-100'
              )}
              onClick={closeMobileMenu}
            >
              {item.name}
            </Link>
          ))}
          <div className="my-3 border-t border-stone-200/60" />
          {isAuthenticated ? (
            <>
              {isAdmin ? (
                <Link
                  href="/admin"
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-100"
                  onClick={closeMobileMenu}
                >
                  Admin dashboard
                </Link>
              ) : (
                customerLinks.map((link) => (
                  <Link
                    key={link.name}
                    href={link.href}
                    className="block px-3 py-2 rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-100"
                    onClick={closeMobileMenu}
                  >
                    {link.name}
                  </Link>
                ))
              )}
              <button
                onClick={() => {
                  logout();
                  closeMobileMenu();
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                Log out
              </button>
            </>
          ) : !isLoading ? (
            <div className="flex flex-col gap-2 pt-3 border-t border-stone-200/80 mt-2">
              <Link
                href="/login"
                onClick={closeMobileMenu}
                className="w-full text-center py-2 text-xs font-medium uppercase tracking-[0.18em] text-stone-700"
              >
                Sign In
              </Link>
              <Link href="/booking" onClick={closeMobileMenu}>
                <button
                  type="button"
                  className="w-full py-2.5 rounded-full text-xs font-medium uppercase tracking-[0.14em] bg-rose-900 hover:bg-rose-950 text-white shadow-xs"
                >
                  Book Appointment
                </button>
              </Link>
            </div>
          ) : null}
        </div>
      )}
    </header>
  );
}
