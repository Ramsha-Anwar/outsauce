'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Bell, Check, ExternalLink, Trash2 } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';

export function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  type Notification = {
    id: string;
    type: 'job_match' | 'sync_complete' | 'system_alert';
    title: string;
    message: string;
    read: boolean;
    link: string | null;
    created_at: string;
  };

  const fetchUnreadCount = useCallback(async () => {
    const { count } = await apiClient<{ count: number }>(
      '/api/notifications/unread-count',
    ).catch(() => ({ count: 0 }));
    setUnreadCount(count);
  }, []);

  const fetchNotifications = useCallback(async () => {
    const items = await apiClient<Notification[]>('/api/notifications?types=job_match,sync_complete,system_alert').catch(() => []);
    setNotifications(items.filter((item) => ['job_match', 'sync_complete', 'system_alert'].includes(item.type)).slice(0, 10));
  }, []);

    useEffect(() => {
    // Defer the initial count fetch to a microtask so its async setState call
    // is not seen as synchronous within the effect body.
    queueMicrotask(fetchUnreadCount);

    const supabase = createClient();
    const channel = supabase
      .channel('header-notifications')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
        },
        () => {
          fetchUnreadCount();
        }
      )
      .subscribe();
    const poll = window.setInterval(() => {
      void fetchUnreadCount();
    }, 60_000);

    return () => {
      window.clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [fetchUnreadCount]);

  function toggleNotifications() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) void fetchNotifications();
  }

  async function markRead(id: string) {
    const wasUnread = notifications.some((item) => item.id === id && !item.read);
    setNotifications((items) => items.map((item) => item.id === id ? { ...item, read: true } : item));
    if (wasUnread) setUnreadCount((count) => Math.max(0, count - 1));
    await apiClient(`/api/notifications/${id}/mark-read`, { method: 'PATCH' }).catch(() => undefined);
  }

  async function markAllRead() {
    setNotifications((items) => items.map((item) => ({ ...item, read: true })));
    setUnreadCount(0);
    await apiClient('/api/notifications/mark-all-read', { method: 'PATCH' }).catch(() => undefined);
  }

  async function deleteNotification(id: string) {
    const deleted = notifications.find((item) => item.id === id);
    setNotifications((items) => items.filter((item) => item.id !== id));
    if (deleted && !deleted.read) {
      setUnreadCount((count) => Math.max(0, count - 1));
    }
    try {
      await apiClient(`/api/notifications/${id}`, { method: 'DELETE' });
    } catch {
      if (deleted) {
        setNotifications((items) => [deleted, ...items].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        ));
        if (!deleted.read) setUnreadCount((count) => count + 1);
      }
    }
  }

  return (
    <div className="relative">
      <button type="button" aria-label={`Notifications (${unreadCount} unread)`} aria-expanded={open} onClick={toggleNotifications} className="relative flex items-center justify-center rounded-xl p-2 text-text-muted transition-colors hover:bg-black/5 hover:text-brand-red dark:hover:bg-white/5">
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-[#020617]">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && <div role="dialog" aria-label="Notifications" className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-black/10 bg-white p-3 shadow-xl dark:border-white/10 dark:bg-slate-950">
        <div className="flex items-center justify-between px-2 pb-2"><h2 className="font-semibold">Notifications</h2>{notifications.some((item) => !item.read) && <Button size="sm" variant="ghost" onClick={() => void markAllRead()}>Mark all read</Button>}</div>
        <div className="max-h-80 space-y-1 overflow-y-auto">
          {notifications.length === 0 ? <p className="px-2 py-5 text-sm text-text-muted">You&apos;re all caught up.</p> : notifications.map((item) => <div key={item.id} className={`rounded-xl p-2.5 ${item.read ? '' : 'bg-brand-red/5'}`}>
            <p className="text-sm font-medium">{item.title}</p><p className="mt-0.5 text-xs text-text-muted">{item.message}</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              {item.link ? <Link href={item.link} onClick={() => void markRead(item.id)} className="inline-flex items-center gap-1 text-xs text-brand-red hover:underline"><ExternalLink className="h-3 w-3"/>Open</Link> : <span />}
              <div className="flex items-center gap-2">
                {!item.read && <button type="button" onClick={() => void markRead(item.id)} className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text-main"><Check className="h-3 w-3"/>Mark read</button>}
                <button type="button" onClick={() => void deleteNotification(item.id)} aria-label="Delete notification" title="Delete notification" className="rounded p-1 text-text-muted hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          </div>)}
        </div>
        <Link href="/notifications" onClick={() => setOpen(false)} className="mt-2 block border-t border-black/5 px-2 pt-3 text-center text-sm text-brand-red hover:underline dark:border-white/5">View all notifications</Link>
      </div>}
    </div>
  );
}
