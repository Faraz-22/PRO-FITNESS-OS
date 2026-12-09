'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  Info,
  Dumbbell,
  Megaphone,
  CalendarCheck,
  Target,
  CheckCheck,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/app/actions/notification.actions';

export interface MemberNotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  isRead: boolean;
  actionUrl: string | null;
  createdAt: string;
  senderName?: string | null;
}

const FILTER_OPTIONS = [
  { key: 'ALL', label: 'All' },
  { key: 'BROADCASTS', label: 'Announcements' },
  { key: 'WORKOUTS', label: 'Workouts' },
  { key: 'ATTENDANCE', label: 'Attendance' },
  { key: 'MEMBERSHIP', label: 'Membership' },
] as const;

type FilterKey = (typeof FILTER_OPTIONS)[number]['key'];

export function NotificationsList({
  notifications,
}: {
  notifications: MemberNotificationItem[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [isPending, startTransition] = useTransition();

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filtered = notifications.filter((n) => {
    if (filter === 'ALL') return true;
    if (filter === 'BROADCASTS') return n.category === 'SYSTEM' || n.category === 'GOAL_UPDATE';
    if (filter === 'WORKOUTS') {
      return n.category === 'WORKOUT_ASSIGNED' || n.category === 'WORKOUT_REMINDER';
    }
    if (filter === 'ATTENDANCE') return n.category === 'ATTENDANCE_CONFIRMATION';
    if (filter === 'MEMBERSHIP') {
      return n.category === 'MEMBERSHIP_EXPIRING' || n.category === 'MEMBERSHIP_EXPIRED';
    }
    return true;
  });

  const handleMarkRead = (id: string) => {
    startTransition(async () => {
      const res = await markNotificationReadAction(id);
      if (res.success) {
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Could not update notification', type: 'error' });
      }
    });
  };

  const handleMarkAllRead = () => {
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (res.success) {
        toast.add({ title: 'All notifications marked as read', type: 'success' });
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Could not update notifications', type: 'error' });
      }
    });
  };

  const getIconForCategory = (category: string) => {
    switch (category) {
      case 'MEMBERSHIP_EXPIRING':
      case 'MEMBERSHIP_EXPIRED':
        return <AlertCircle className="h-5 w-5 text-amber-500" />;
      case 'WORKOUT_ASSIGNED':
      case 'WORKOUT_REMINDER':
        return <Dumbbell className="h-5 w-5 text-amber-400" />;
      case 'ATTENDANCE_CONFIRMATION':
        return <CalendarCheck className="h-5 w-5 text-emerald-500" />;
      case 'GOAL_UPDATE':
        return <Target className="h-5 w-5 text-sky-400" />;
      case 'SYSTEM':
        return <Megaphone className="h-5 w-5 text-amber-500" />;
      default:
        return <Info className="h-5 w-5 text-zinc-400" />;
    }
  };

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'SYSTEM':
        return 'Gym Broadcast';
      case 'WORKOUT_ASSIGNED':
        return 'Workout Plan';
      case 'WORKOUT_REMINDER':
        return 'Training Reminder';
      case 'ATTENDANCE_CONFIRMATION':
        return 'Attendance';
      case 'GOAL_UPDATE':
        return 'Goal & Progress';
      case 'MEMBERSHIP_EXPIRING':
        return 'Membership Alert';
      case 'MEMBERSHIP_EXPIRED':
        return 'Membership Expired';
      default:
        return category.replace(/_/g, ' ');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setFilter(opt.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                filter === opt.key
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                  : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {unreadCount > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleMarkAllRead}
            className="border-zinc-700 text-zinc-200 hover:text-amber-400 hover:border-amber-500/40"
          >
            <CheckCheck className="h-4 w-4 mr-1.5" />
            Mark All Read
          </Button>
        )}
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map((notification) => (
            <Card
              key={notification.id}
              className={`border-zinc-800/60 transition-colors ${
                notification.isRead
                  ? 'bg-zinc-900/25 opacity-75'
                  : 'bg-gradient-to-r from-zinc-900/90 to-zinc-900/50 border-l-2 border-l-amber-500'
              }`}
            >
              <CardContent className="p-4 sm:p-5 flex items-start gap-4">
                <div
                  className={`p-2.5 rounded-xl flex-shrink-0 border ${
                    notification.isRead
                      ? 'bg-zinc-800/50 border-zinc-800'
                      : 'bg-zinc-800 border-zinc-700'
                  }`}
                >
                  {getIconForCategory(notification.category)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                        {getCategoryLabel(notification.category)}
                      </span>
                      {notification.senderName && (
                        <span className="text-xs text-zinc-500">
                          from {notification.senderName}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-zinc-500">
                      {new Date(notification.createdAt).toLocaleDateString()} •{' '}
                      {new Date(notification.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <h3
                    className={`font-semibold text-base mt-1 ${
                      notification.isRead ? 'text-zinc-300' : 'text-zinc-100'
                    }`}
                  >
                    {notification.title}
                  </h3>
                  <p className="text-sm text-zinc-400 leading-relaxed mt-1 whitespace-pre-line">
                    {notification.message}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    {notification.actionUrl && (
                      <Link
                        href={notification.actionUrl}
                        className="inline-flex items-center text-xs font-medium text-amber-400 hover:text-amber-300"
                      >
                        Open <ArrowRight className="h-3 w-3 ml-1" />
                      </Link>
                    )}
                    {!notification.isRead && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleMarkRead(notification.id)}
                        className="inline-flex items-center text-xs font-medium text-zinc-400 hover:text-emerald-400 transition-colors"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-zinc-800/50 border-dashed bg-zinc-900/20 shadow-none rounded-2xl">
          <CardContent className="p-16 text-center flex flex-col items-center justify-center">
            <Bell className="h-12 w-12 text-zinc-700 mb-4" />
            <p className="text-zinc-300 font-medium text-lg">You&apos;re all caught up!</p>
            <p className="text-sm text-zinc-500 mt-2">
              No messages match this view right now.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
