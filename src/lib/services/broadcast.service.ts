import prisma from '@/lib/db/prisma';
import { NotificationCategory } from '@prisma/client';
import { NotificationService } from './notification.service';
import crypto from 'crypto';

export type BroadcastTargetType = 'ALL_ACTIVE_MEMBERS' | 'ALL_MEMBERS' | 'SELECTED_MEMBERS';

export interface SendBroadcastParams {
  branchId: string;
  senderUserId: string;
  senderName: string;
  title: string;
  message: string;
  category: NotificationCategory;
  targetType: BroadcastTargetType;
  memberIds?: string[];
  actionUrl?: string;
}

export interface BroadcastHistoryItem {
  id: string;
  broadcastId: string;
  title: string;
  message: string;
  category: string;
  targetType: string;
  recipientCount: number;
  readCount: number;
  senderName: string;
  createdAt: Date;
}

export class BroadcastService {
  static async sendBroadcast(params: SendBroadcastParams) {
    const broadcastId = crypto.randomUUID();

    let targetMembers: Array<{ id: string; userId: string; firstName: string; lastName: string }>;

    if (params.targetType === 'SELECTED_MEMBERS') {
      if (!params.memberIds || params.memberIds.length === 0) {
        throw new Error('Please select at least one member.');
      }
      targetMembers = await prisma.memberProfile.findMany({
        where: {
          id: { in: params.memberIds },
          branchId: params.branchId,
          archivedAt: null,
        },
        select: { id: true, userId: true, firstName: true, lastName: true },
      });
    } else if (params.targetType === 'ALL_ACTIVE_MEMBERS') {
      targetMembers = await prisma.memberProfile.findMany({
        where: {
          branchId: params.branchId,
          archivedAt: null,
          status: 'ACTIVE',
          memberNumber: { not: { startsWith: 'GST' } },
          OR: [
            { memberships: { some: { status: 'ACTIVE' } } },
            { linkedMemberships: { some: { status: 'ACTIVE' } } },
          ],
        },
        select: { id: true, userId: true, firstName: true, lastName: true },
      });
    } else {
      targetMembers = await prisma.memberProfile.findMany({
        where: {
          branchId: params.branchId,
          archivedAt: null,
          memberNumber: { not: { startsWith: 'GST' } },
        },
        select: { id: true, userId: true, firstName: true, lastName: true },
      });
    }

    if (targetMembers.length === 0) {
      throw new Error('No matching members found for the selected audience.');
    }

    let deliveredCount = 0;
    for (const member of targetMembers) {
      const created = await NotificationService.send({
        userId: member.userId,
        category: params.category,
        title: params.title,
        message: params.message,
        actionUrl: params.actionUrl || '/member/notifications',
        metadata: {
          broadcastId,
          senderUserId: params.senderUserId,
          senderName: params.senderName,
          targetType: params.targetType,
          branchId: params.branchId,
        },
      });
      if (created) {
        deliveredCount += 1;
      }
    }

    await prisma.businessActivityLog.create({
      data: {
        entityType: 'BROADCAST',
        entityId: broadcastId,
        action: 'BROADCAST_SENT',
        actorId: params.senderUserId,
        branchId: params.branchId,
        changes: {
          broadcastId,
          title: params.title,
          message: params.message,
          category: params.category,
          targetType: params.targetType,
          recipientCount: deliveredCount,
          totalTargeted: targetMembers.length,
          senderName: params.senderName,
          actionUrl: params.actionUrl || '/member/notifications',
        },
      },
    });

    return {
      broadcastId,
      deliveredCount,
      totalTargeted: targetMembers.length,
    };
  }

  static async getBroadcastHistory(branchId?: string, limit: number = 30): Promise<BroadcastHistoryItem[]> {
    const logs = await prisma.businessActivityLog.findMany({
      where: {
        action: 'BROADCAST_SENT',
        ...(branchId ? { branchId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    const broadcastIds = logs.map((l) => l.entityId);
    const readNotifications =
      broadcastIds.length > 0
        ? await prisma.notification.findMany({
            where: {
              isRead: true,
              createdAt: {
                gte: logs[logs.length - 1]?.createdAt || new Date(0),
              },
            },
            select: {
              metadata: true,
            },
          })
        : [];

    const readCountByBroadcastId = new Map<string, number>();
    for (const n of readNotifications) {
      if (n.metadata && typeof n.metadata === 'object' && 'broadcastId' in n.metadata) {
        const bId = String((n.metadata as { broadcastId?: unknown }).broadcastId || '');
        if (bId) {
          readCountByBroadcastId.set(bId, (readCountByBroadcastId.get(bId) || 0) + 1);
        }
      }
    }

    return logs.map((log) => {
      const changes = (log.changes || {}) as Record<string, unknown>;
      return {
        id: log.id,
        broadcastId: log.entityId,
        title: String(changes.title || 'Announcement'),
        message: String(changes.message || ''),
        category: String(changes.category || 'SYSTEM'),
        targetType: String(changes.targetType || 'ALL_MEMBERS'),
        recipientCount: Number(changes.recipientCount || 0),
        readCount: readCountByBroadcastId.get(log.entityId) || 0,
        senderName: String(changes.senderName || 'Gym Management'),
        createdAt: log.createdAt,
      };
    });
  }
}
