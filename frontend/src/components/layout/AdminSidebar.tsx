'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Scissors, Image, Calendar, Settings, Users, BarChart2, Award, Clock, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { StudioMark } from './Header';
import { useAuth } from '@/lib/auth';

const navigation = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Bookings', href: '/admin/bookings', icon: Clock },
  { name: 'Services', href: '/admin/services', icon: Scissors },
  { name: 'Gallery', href: '/admin/gallery', icon: Image },
  { name: 'Loyalty', href: '/admin/loyalty', icon: Award },
  { name: 'Availability', href: '/admin/availability', icon: Calendar },
  { name: 'Settings', href: '/admin/settings', icon: Settings },
  { name: 'Customers', href: '/admin/customers', icon: Users },
  { name: 'Reports', href: '/admin/reports', icon: BarChart2 },
];

/**
 * PURPOSE: Renders the navigation sidebar for the admin dashboard with responsive mobile drawer support.
 * PARAMS: props ({ isOpen?: boolean; onClose?: () => void }) - Mobile open state and close callback.
 * RETURNS: JSX.Element - Admin sidebar navigation panel.
 * SIDE EFFECTS: Calls onClose when a navigation link or close button is clicked on mobile.
 * CALLED BY / CALLS: Used by AdminLayout.
 * GOTCHAS: None.
 */
export function AdminSidebar({ isOpen, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-40 w-60 bg-stone-50[#0F0F10] border-r border-stone-200/80 flex flex-col">
      <div className="flex h-16 items-center px-5 border-b border-stone-200/80">
        <Link href="/admin" className="flex items-center gap-2.5 group" onClick={onClose}>
          <StudioMark size="sm" />
          <div className="flex flex-col">
            <span className="font-medium text-sm tracking-tight text-stone-900 leading-tight group-hover:text-primary transition-colors">
              Pretty Nails
            </span>
            <span className="text-[10px] text-stone-500 leading-tight">
              Studio admin
            </span>
          </div>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1" aria-label="Admin navigation">
        {navigation.map((item) => {
          const isActive = item.href === '/admin'
            ? pathname === '/admin'
            : pathname === item.href || pathname.startsWith(item.href + '/');

          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onClose}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 h-9 text-xs font-medium transition-colors',
                isActive
                  ? 'bg-stone-200/70 text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:bg-stone-100:bg-stone-800/50 hover:text-stone-900:text-stone-200'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <item.icon className={cn('h-4 w-4 stroke-[1.5] shrink-0', isActive ? 'text-primary' : 'text-stone-500')} aria-hidden="true" />
              <span>{item.name}</span>
            </Link>
          );
        })}

        {/* Logout button at bottom */}
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 rounded-lg px-3 h-9 text-xs font-medium transition-colors w-full text-stone-600 hover:bg-stone-100:bg-stone-800/50 hover:text-rose-600:text-rose-400"
        >
          <LogOut className="h-4 w-4 stroke-[1.5] shrink-0 text-stone-500" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </nav>
    </aside>
  );
}
