'use server';

import prisma from '@/lib/db/prisma';
import { auth } from '@/lib/auth/auth';
import { requireAuth, requireAnyRole } from '@/lib/auth/utils';
import { requireBranchAccess } from '@/lib/auth/branch-access';
import { NotificationCategory, Role } from '@prisma/client';
import { BroadcastService, BroadcastTargetType } from '@/lib/services/broadcast.service';
import { NotificationService } from '@/lib/services/notification.service';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const broadcastSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters').max(140),
  message: z.string().min(2, 'Message must be at least 2 characters').max(2000),
  category: z.nativeEnum(NotificationCategory).default(NotificationCategory.SYSTEM),
  targetType: z.enum(['ALL_ACTIVE_MEMBERS', 'ALL_MEMBERS', 'SELECTED_MEMBERS']),
  memberIds: z.array(z.string()).optional(),
  actionUrl: z.string().max(200).optional(),
});

export async function sendBroadcastAction(input: {
  title: string;
  message: string;
  category: NotificationCategory;
  targetType: BroadcastTargetType;
  memberIds?: string[];
  actionUrl?: string;
}) {
  try {
    const session = await auth();
    if (!session?.user) {
      return { success: false, error: 'Unauthorized' };
    }

    await requireAnyRole([
      Role.SUPER_ADMIN,
      Role.ADMIN,
      Role.MANAGER,
      Role.TRAINER,
      Role.RECEPTIONIST,
    ]);

    const parsed = broadcastSchema.parse(input);

    const staff = await prisma.staffProfile.findUnique({
      where: { userId: session.user.id },
      select: { branchId: true, firstName: true, lastName: true },
    });

    let branchId = staff?.branchId;
    if (!branchId && (session.user.role === 'SUPER_ADMIN' || session.user.role === 'ADMIN')) {
      const mainBranch =
        (await prisma.branch.findUnique({ where: { code: 'MAIN' } })) ||
        (await prisma.branch.findFirst({ where: { isActive: true } }));
      branchId = mainBranch?.id;
    }

    if (!branchId) {
      return { success: false, error: 'No branch assigned for broadcast' };
    }

    await requireBranchAccess(branchId);

    const senderName = staff
      ? `${staff.firstName} ${staff.lastName}`.trim()
      : session.user.name || 'Gym Management';

    const result = await BroadcastService.sendBroadcast({
      branchId,
      senderUserId: session.user.id,
      senderName,
      title: parsed.title.trim(),
      message: parsed.message.trim(),
      category: parsed.category,
      targetType: parsed.targetType,
      memberIds: parsed.memberIds,
      actionUrl: parsed.actionUrl?.trim() || undefined,
    });

    revalidatePath('/staff/notifications');
    revalidatePath('/member');
    revalidatePath('/member/notifications');

    return {
      success: true,
      deliveredCount: result.deliveredCount,
      totalTargeted: result.totalTargeted,
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'Invalid broadcast details' };
    }
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to send broadcast' };
  }
}

export async function markNotificationReadAction(notificationId: string) {
  try {
    const user = await requireAuth();
    await NotificationService.markAsRead(notificationId, user.id);
    revalidatePath('/member');
    revalidatePath('/member/notifications');
    return { success: true };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to mark notification as read' };
  }
}

export async function markAllNotificationsReadAction() {
  try {
    const user = await requireAuth();
    await NotificationService.markAllAsRead(user.id);
    revalidatePath('/member');
    revalidatePath('/member/notifications');
    return { success: true };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to mark all notifications as read' };
  }
}
