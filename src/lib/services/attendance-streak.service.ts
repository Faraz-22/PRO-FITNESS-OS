import prisma from '@/lib/db/prisma';
import { AccessDecision } from '@prisma/client';
import { resolveBranchTimezone } from './branch-timezone.service';
import { DEFAULT_BRANCH_TIMEZONE, formatDateKeyInTimezone } from './membership-date.service';

export interface StreakRecordInput {
  checkInTime: Date;
  accessDecision: AccessDecision | 'ALLOWED' | 'DENIED';
}

export interface StreakDayEntry {
  dateKey: string;
  dayShort: string;
  dayNumber: string;
  visited: boolean;
  isToday: boolean;
}

export interface AttendanceStreakSummary {
  currentStreak: number;
  longestStreak: number;
  checkedInToday: boolean;
  totalVisits: number;
  totalAllowedCheckIns: number;
  visitsThisMonth: number;
  visitsLast7Days: number;
  lastVisitAt: Date | null;
  timezone: string;
  recentDays: StreakDayEntry[];
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function shiftCalendarDateKey(dateKey: string, deltaDays: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getWeekdayShortFromDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return WEEKDAY_SHORT[dt.getUTCDay()] ?? '';
}

export function calculateAttendanceStreak(
  records: StreakRecordInput[],
  now: Date = new Date(),
  timezone: string = DEFAULT_BRANCH_TIMEZONE,
  historyDays: number = 14
): AttendanceStreakSummary {
  const allowedRecords = records.filter((r) => r.accessDecision === 'ALLOWED');

  const dateSet = new Set<string>();
  let lastVisitAt: Date | null = null;

  for (const record of allowedRecords) {
    const key = formatDateKeyInTimezone(record.checkInTime, timezone);
    dateSet.add(key);
    if (!lastVisitAt || record.checkInTime > lastVisitAt) {
      lastVisitAt = record.checkInTime;
    }
  }

  const sortedDates = Array.from(dateSet).sort();
  const todayKey = formatDateKeyInTimezone(now, timezone);
  const yesterdayKey = shiftCalendarDateKey(todayKey, -1);
  const checkedInToday = dateSet.has(todayKey);

  // Current streak stays alive if the member checked in today OR yesterday (pending today's visit)
  let currentStreak = 0;
  let cursor: string | null = checkedInToday
    ? todayKey
    : dateSet.has(yesterdayKey)
      ? yesterdayKey
      : null;

  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftCalendarDateKey(cursor, -1);
  }

  let longestStreak = 0;
  let running = 0;
  let prevKey: string | null = null;

  for (const key of sortedDates) {
    if (prevKey && shiftCalendarDateKey(prevKey, 1) === key) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
    prevKey = key;
  }

  const monthPrefix = todayKey.slice(0, 7);
  const visitsThisMonth = sortedDates.filter((key) => key.startsWith(monthPrefix)).length;

  const sevenDayKeys = new Set<string>();
  for (let i = 0; i < 7; i += 1) {
    sevenDayKeys.add(shiftCalendarDateKey(todayKey, -i));
  }
  const visitsLast7Days = sortedDates.filter((key) => sevenDayKeys.has(key)).length;

  const recentDays: StreakDayEntry[] = [];
  for (let offset = historyDays - 1; offset >= 0; offset -= 1) {
    const dateKey = shiftCalendarDateKey(todayKey, -offset);
    recentDays.push({
      dateKey,
      dayShort: getWeekdayShortFromDateKey(dateKey),
      dayNumber: dateKey.slice(8, 10),
      visited: dateSet.has(dateKey),
      isToday: dateKey === todayKey,
    });
  }

  return {
    currentStreak,
    longestStreak,
    checkedInToday,
    totalVisits: dateSet.size,
    totalAllowedCheckIns: allowedRecords.length,
    visitsThisMonth,
    visitsLast7Days,
    lastVisitAt,
    timezone,
    recentDays,
  };
}

export class AttendanceStreakService {
  static async getMemberStreakSummary(
    memberId: string,
    branchId?: string,
    now: Date = new Date()
  ): Promise<AttendanceStreakSummary> {
    const [timezone, records] = await Promise.all([
      resolveBranchTimezone(branchId),
      prisma.attendanceRecord.findMany({
        where: { memberId },
        select: {
          checkInTime: true,
          accessDecision: true,
        },
        orderBy: { checkInTime: 'desc' },
      }),
    ]);

    return calculateAttendanceStreak(records, now, timezone);
  }

  static async getOpenCheckInToday(memberId: string, branchId?: string, now: Date = new Date()) {
    const timezone = await resolveBranchTimezone(branchId);
    const todayKey = formatDateKeyInTimezone(now, timezone);

    const recentAllowed = await prisma.attendanceRecord.findMany({
      where: {
        memberId,
        accessDecision: 'ALLOWED',
        checkOutTime: null,
      },
      orderBy: { checkInTime: 'desc' },
      take: 5,
    });

    return (
      recentAllowed.find(
        (record) => formatDateKeyInTimezone(record.checkInTime, timezone) === todayKey
      ) || null
    );
  }
}
