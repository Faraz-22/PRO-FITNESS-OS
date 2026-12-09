import { requireRole } from '@/lib/auth/utils';
import { Role } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { notFound } from 'next/navigation';
import { NotificationsList, MemberNotificationItem } from '@/components/member/notifications-list';

export const dynamic = 'force-dynamic';

export default async function MemberNotificationsPage() {
  const session = await requireRole(Role.MEMBER);

  const member = await prisma.memberProfile.findUnique({
    where: { userId: session.id },
  });

  if (!member) return notFound();

  const notifications = await prisma.notification.findMany({
    where: { userId: session.id },
    orderBy: { createdAt: 'desc' },
    take: 80,
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const serialized: MemberNotificationItem[] = notifications.map((n) => {
    const meta =
      n.metadata && typeof n.metadata === 'object'
        ? (n.metadata as Record<string, unknown>)
        : {};
    return {
      id: n.id,
      category: n.category,
      title: n.title,
      message: n.message,
      isRead: n.isRead,
      actionUrl: n.actionUrl,
      createdAt: n.createdAt.toISOString(),
      senderName: meta.senderName ? String(meta.senderName) : null,
    };
  });

  return (
    <div className="p-4 md:p-8 space-y-8 pb-24 md:pb-8 max-w-4xl mx-auto">
      <header className="border-b border-zinc-800/50 pb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-zinc-100 flex items-center flex-wrap gap-3">
            <span>Notifications &amp; Broadcasts</span>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-sm font-bold border border-amber-500/20">
                {unreadCount} New
              </span>
            )}
          </h1>
          <p className="text-sm text-zinc-400 mt-2">
            Messages from your gym manager, training updates, and attendance alerts.
          </p>
        </div>
      </header>

      <NotificationsList notifications={serialized} />
    </div>
  );
}
