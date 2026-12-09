import { NextRequest } from 'next/server';
import { requireApiMember } from '@/lib/api/api-auth';
import { ApiResponse } from '@/lib/api/api-response';
import { getRequestId } from '@/lib/api/request-id';
import prisma from '@/lib/db/prisma';
import { paginationSchema } from '@/lib/validations/api.schema';
import { NotificationService } from '@/lib/services/notification.service';
import { z } from 'zod';

export async function GET(request: NextRequest) {
  const reqId = getRequestId(request);
  try {
    const user = await requireApiMember();

    const searchParams = request.nextUrl.searchParams;
    const { page, limit } = paginationSchema.parse({
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    });

    const [notifications, total] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notification.count({ where: { userId: user.id } })
    ]);

    const mapped = notifications.map(n => ({
      id: n.id,
      category: n.category,
      title: n.title,
      message: n.message,
      isRead: n.isRead,
      actionUrl: n.actionUrl,
      createdAt: n.createdAt.toISOString(),
    }));

    return ApiResponse.paginated(
      mapped,
      page,
      limit,
      total
    );
  } catch (error) {
    return ApiResponse.error(error, reqId);
  }
}

const markReadSchema = z.object({
  notificationId: z.string().optional(),
  markAll: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const reqId = getRequestId(request);
  try {
    const user = await requireApiMember();
    const body = await request.json();
    const parsed = markReadSchema.parse(body);

    if (parsed.markAll) {
      await NotificationService.markAllAsRead(user.id);
    } else if (parsed.notificationId) {
      await NotificationService.markAsRead(parsed.notificationId, user.id);
    }

    return ApiResponse.success({ updated: true });
  } catch (error) {
    return ApiResponse.error(error, reqId);
  }
}
