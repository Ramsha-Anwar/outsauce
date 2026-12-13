'use client';

import { useEffect, useState, useCallback } from 'react';
import { createRealtimeAuthedClient } from '@/lib/supabase/realtime';
import { apiClient } from '@/lib/api-client';
import { BentoCard } from '@/components/ui/bento-card';
import { BriefcaseBusiness, RefreshCw, AlertCircle, CheckCircle2, Bell, Trash2, MailOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface Notification {
  id: string;
  type: 'job_match' | 'sync_complete' | 'system_alert';
  title: string;
  message: string;
  read: boolean;
  link?: string;
  created_at: string;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await apiClient<Notification[]>('/api/notifications');
      setNotifications(data);
    } catch (error) {
      console.error('Failed to load notifications:', error);
    } finally {
      setLoading(false);
    }
  }, []);

    useEffect(() => {
    // Defer the initial fetch to a microtask so its async setState calls are
    // scheduled after the effect body, satisfying react-hooks/set-state-in-effect.
    queueMicrotask(fetchNotifications);

    let cancelled = false;
    let cleanup: (() => void) | null = null;
    (async () => {
      const { supabase, unsubscribeAuth } = await createRealtimeAuthedClient();
      if (cancelled) {
        unsubscribeAuth();
        return;
      }
      const channel = supabase
        .channel('notifications-page')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'notifications' },
          () => {
            fetchNotifications();
          }
        )
        .subscribe();
      cleanup = () => {
        supabase.removeChannel(channel);
        unsubscribeAuth();
      };
    })();

    return () => {
      cancelled = true;
      if (cleanup) cleanup();
    };
  }, [fetchNotifications]);

  async function markAsRead(id: string) {
    const previous = notifications;
    setNotifications(current => current.map(n => n.id === id ? { ...n, read: true } : n));
    try {
      await apiClient(`/api/notifications/${id}/mark-read`, { method: 'PATCH' });
    } catch {
      setNotifications(previous);
      toast.error('Could not update notification');
    }
  }

  async function markAsUnread(id: string) {
    const previous = notifications;
    setNotifications(current => current.map(n => n.id === id ? { ...n, read: false } : n));
    try {
      await apiClient(`/api/notifications/${id}/mark-unread`, { method: 'PATCH' });
      toast.success('Notification marked as unread');
    } catch {
      setNotifications(previous);
      toast.error('Could not update notification');
    }
  }

  async function deleteNotification(id: string) {
    const previous = notifications;
    setNotifications(current => current.filter(n => n.id !== id));
    try {
      await apiClient(`/api/notifications/${id}`, { method: 'DELETE' });
      toast.success('Notification deleted');
    } catch {
      setNotifications(previous);
      toast.error('Could not delete notification');
    }
  }

  async function markAllAsRead() {
    setNotifications(current => current.map(n => ({ ...n, read: true })));
    await apiClient('/api/notifications/mark-all-read', { method: 'PATCH' });
  }

  const getIcon = (type: string) => {
    switch (type) {
      case 'job_match': return <BriefcaseBusiness className="h-5 w-5 text-emerald-500" />;
      case 'sync_complete': return <RefreshCw className="h-5 w-5 text-amber-500" />;
      default: return <AlertCircle className="h-5 w-5 text-brand-red" />;
    }
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-main">Notifications</h1>
          <p className="mt-1 text-sm text-text-muted">Stay updated with job matches, sync results, and system alerts.</p>
        </div>
        {notifications.some(n => !n.read) && (
          <Button variant="outline" size="sm" onClick={markAllAsRead} className="text-text-muted hover:text-text-main border-black/5 dark:border-white/5 bg-white/50 dark:bg-black/20 backdrop-blur-xl">
            <CheckCircle2 className="h-4 w-4 mr-2" />
            Mark all as read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="animate-pulse space-y-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-24 bg-black/5 dark:bg-white/5 rounded-[32px]" />)}
        </div>
      ) : notifications.length === 0 ? (
        <BentoCard className="py-24 mt-8">
          <div className="flex flex-col items-center justify-center text-center w-full">
            <div className="h-20 w-20 bg-black/5 dark:bg-white/5 rounded-full flex items-center justify-center mb-6">
              <Bell className="h-10 w-10 text-text-muted opacity-40" />
            </div>
            <h3 className="text-xl font-semibold text-text-main">You&apos;re all caught up!</h3>
            <p className="text-sm text-text-muted mt-2 max-w-xs mx-auto">
              Job matches, completed syncs, and important system alerts will appear here.
            </p>
          </div>
        </BentoCard>
      ) : (
        <div className="space-y-3 mt-4">
          {notifications.map((notification) => (
            <BentoCard
              key={notification.id}
              className={cn(
                'p-5 md:p-6 transition-all duration-300 group/notif',
                !notification.read
                  ? 'border-brand-red/30 shadow-[0_4px_20px_rgba(196,30,30,0.06)] bg-white/95 dark:bg-white/10 ring-1 ring-brand-red/10 hover:shadow-[0_8px_30px_rgba(196,30,30,0.12)]'
                  : 'opacity-70 hover:opacity-100 hover:shadow-md',
              )}
            >
              <div className="flex items-center gap-4">
                <div className={cn(
                  'h-11 w-11 rounded-full shrink-0 flex items-center justify-center',
                  !notification.read
                    ? 'bg-white dark:bg-black/20 shadow-sm border border-black/5 dark:border-white/5'
                    : 'bg-black/5 dark:bg-white/5',
                )}>
                  {getIcon(notification.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className={cn('font-semibold text-text-main text-base truncate', !notification.read && 'text-brand-red')}>
                      {notification.title}
                    </h4>
                    {!notification.read && <span className="flex h-2 w-2 shrink-0 rounded-full bg-brand-red" />}
                  </div>
                  <p className="mt-1 text-sm text-text-muted leading-relaxed">{notification.message}</p>
                </div>
                <span className="text-xs text-text-muted/70 font-medium shrink-0">
                  {formatTime(notification.created_at)}
                </span>
              </div>
              <div className="mt-3 ml-[60px] flex items-center justify-between gap-3">
                {notification.link ? (
                  <Link
                    href={notification.link}
                    onClick={() => void markAsRead(notification.id)}
                    className="text-sm text-brand-red hover:underline"
                  >
                    Open notification
                  </Link>
                ) : <span />}
                <div className="flex items-center gap-2">
                  {notification.read && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void markAsUnread(notification.id)}
                      aria-label="Mark as unread"
                    >
                      <MailOpen className="h-4 w-4" />
                      Mark as unread
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => void deleteNotification(notification.id)}
                    aria-label="Delete notification"
                    title="Delete notification"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </BentoCard>
          ))}
        </div>
      )}
    </div>
  );
}
