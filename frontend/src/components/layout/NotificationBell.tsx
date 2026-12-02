'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationsApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface NotificationItem {
  id: string;
  userId?: string;
  type: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionUrl?: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';

/**
 * PURPOSE: Customer notification bell with real-time SSE stream, unread count badge, and history dropdown.
 */
export function NotificationBell() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const [countRes, historyRes] = await Promise.all([
        notificationsApi.getUnreadCount(),
        notificationsApi.getHistory({ page: 0, size: 10 }),
      ]);
      setUnreadCount(typeof countRes.data === 'number' ? countRes.data : 0);
      setItems(historyRes.data?.notifications ?? []);
    } catch {
      // Silently ignore transient fetch errors in header
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Subscribe to SSE notification stream
  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    const connectSse = async () => {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('prettynails_token') : null;
        const headers: Record<string, string> = { Accept: 'text/event-stream' };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(`${API_BASE_URL}/notifications/stream`, {
          method: 'GET',
          headers,
          credentials: 'include',
          signal: controller.signal,
        });

        if (!response.ok || !response.body) return;

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (isMounted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const raw = line.slice(5).trim();
            if (!raw) continue;
            try {
              const parsed = JSON.parse(raw) as Partial<NotificationItem>;
              if (!parsed.type || parsed.type === 'CONNECTED' || parsed.type === 'HEARTBEAT') {
                continue;
              }
              const nextItem: NotificationItem = {
                id: parsed.id || `${Date.now()}`,
                type: parsed.type,
                title: parsed.title || 'Booking Update',
                message: parsed.message || '',
                timestamp: parsed.timestamp || new Date().toISOString(),
                read: false,
                actionUrl: parsed.actionUrl,
              };
              setItems((prev) => [nextItem, ...prev.filter((i) => i.id !== nextItem.id)].slice(0, 10));
              setUnreadCount((prev) => prev + 1);
              toast.info(nextItem.title, { description: nextItem.message });
            } catch {
              // Ignore non-JSON SSE lines
            }
          }
        }
      } catch {
        // Ignore abort/disconnect errors
      }
    };

    connectSse();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleMarkAsRead = async (item: NotificationItem) => {
    if (!item.read) {
      try {
        await notificationsApi.markAsRead(item.id);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Ignore
      }
    }
    setIsOpen(false);
    router.push(item.actionUrl || '/my-bookings');
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllAsRead();
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) fetchNotifications();
        }}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-stone-200/80 bg-white text-stone-700 hover:bg-rose-50 hover:text-rose-900 transition-colors"
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <Bell className="h-4 w-4 stroke-[1.75]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-900 px-1 text-[10px] font-semibold text-white tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] origin-top-right rounded-xl border border-stone-200/80 bg-card shadow-float z-50 overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-stone-200/70 bg-rose-50/40">
            <span className="text-xs font-semibold text-stone-900">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-900 hover:text-rose-950"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-stone-100">
            {isLoading && items.length === 0 ? (
              <div className="p-4 text-center text-xs text-stone-500">Loading notifications...</div>
            ) : items.length === 0 ? (
              <div className="p-5 text-center text-xs text-stone-500">No notifications yet.</div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMarkAsRead(item)}
                  className={cn(
                    'w-full text-left px-3.5 py-2.5 hover:bg-rose-50/50 transition-colors',
                    !item.read && 'bg-rose-50/30'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-stone-900">{item.title}</p>
                    {!item.read && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rose-700" />
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-600 line-clamp-2">{item.message}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
