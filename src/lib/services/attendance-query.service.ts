import prisma from '@/lib/db/prisma';
import { resolveBranchTimezone } from './branch-timezone.service';
import {
  endOfDayInTimezone,
  formatDateKeyInTimezone,
  startOfDayInTimezone,
} from './membership-date.service';
import {
  AttendanceStreakSummary,
  calculateAttendanceStreak,
} from './attendance-streak.service';

export const AttendanceQueryService = {
  async getAttendanceLog(branchId?: string, limit: number = 100) {
    return prisma.attendanceRecord.findMany({
      where: branchId ? { member: { branchId } } : {},
      orderBy: { checkInTime: 'desc' },
      take: limit,
      include: { member: true },
    });
  },

  async getTodayStats(branchId?: string) {
    const timezone = await resolveBranchTimezone(branchId);
    const now = new Date();
    const todayStart = startOfDayInTimezone(now, timezone);
    const todayEnd = endOfDayInTimezone(now, timezone);

    const [todayCount, deniedCount] = await Promise.all([
      prisma.attendanceRecord.count({
        where: {
          checkInTime: { gte: todayStart, lte: todayEnd },
          member: branchId ? { branchId } : {},
        },
      }),
      prisma.attendanceRecord.count({
        where: {
          accessDecision: 'DENIED',
          checkInTime: { gte: todayStart, lte: todayEnd },
          member: branchId ? { branchId } : {},
        },
      }),
    ]);

    return { todayCount, deniedCount };
  },

  async getStreakMapForMembers(
    memberIds: string[],
    branchId?: string
  ): Promise<Map<string, AttendanceStreakSummary>> {
    const result = new Map<string, AttendanceStreakSummary>();
    if (memberIds.length === 0) return result;

    const [timezone, records] = await Promise.all([
      resolveBranchTimezone(branchId),
      prisma.attendanceRecord.findMany({
        where: { memberId: { in: memberIds } },
        select: {
          memberId: true,
          checkInTime: true,
          accessDecision: true,
        },
        orderBy: { checkInTime: 'desc' },
      }),
    ]);

    const grouped = new Map<
      string,
      Array<{ checkInTime: Date; accessDecision: 'ALLOWED' | 'DENIED' }>
    >();
    for (const r of records) {
      const list = grouped.get(r.memberId) || [];
      list.push({ checkInTime: r.checkInTime, accessDecision: r.accessDecision });
      grouped.set(r.memberId, list);
    }

    const now = new Date();
    for (const memberId of memberIds) {
      result.set(
        memberId,
        calculateAttendanceStreak(grouped.get(memberId) || [], now, timezone)
      );
    }

    return result;
  },

  async getBranchCheckInOptions(branchId?: string) {
    const timezone = await resolveBranchTimezone(branchId);
    const now = new Date();
    const todayKey = formatDateKeyInTimezone(now, timezone);

    const members = await prisma.memberProfile.findMany({
      where: {
        archivedAt: null,
        memberNumber: { not: { startsWith: 'GST' } },
        ...(branchId ? { branchId } : {}),
      },
      select: {
        id: true,
        memberNumber: true,
        firstName: true,
        lastName: true,
        phone: true,
      },
      orderBy: { firstName: 'asc' },
      take: 250,
    });

    const memberIds = members.map((m) => m.id);
    if (memberIds.length === 0) return [];

    const [streakMap, openRecords] = await Promise.all([
      this.getStreakMapForMembers(memberIds, branchId),
      prisma.attendanceRecord.findMany({
        where: {
          memberId: { in: memberIds },
          accessDecision: 'ALLOWED',
          checkOutTime: null,
        },
        select: { memberId: true, checkInTime: true },
        orderBy: { checkInTime: 'desc' },
      }),
    ]);

    const openTodaySet = new Set<string>();
    for (const rec of openRecords) {
      if (formatDateKeyInTimezone(rec.checkInTime, timezone) === todayKey) {
        openTodaySet.add(rec.memberId);
      }
    }

    return members.map((m) => ({
      id: m.id,
      memberNumber: m.memberNumber,
      firstName: m.firstName,
      lastName: m.lastName,
      phone: m.phone,
      hasOpenCheckInToday: openTodaySet.has(m.id),
      currentStreak: streakMap.get(m.id)?.currentStreak || 0,
    }));
  },
};
