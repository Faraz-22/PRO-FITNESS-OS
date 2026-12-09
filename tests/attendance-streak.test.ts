import { describe, it, expect } from 'vitest';
import {
  calculateAttendanceStreak,
  shiftCalendarDateKey,
} from '@/lib/services/attendance-streak.service';

describe('Attendance Streak Calculation', () => {
  const IST = 'Asia/Kolkata';

  it('shifts YYYY-MM-DD calendar date keys accurately across month and year boundaries', () => {
    expect(shiftCalendarDateKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftCalendarDateKey('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftCalendarDateKey('2026-12-09', 1)).toBe('2026-12-10');
  });

  it('returns zero streak and 14 recent days when no attendance records exist', () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    const summary = calculateAttendanceStreak([], now, IST);

    expect(summary.currentStreak).toBe(0);
    expect(summary.longestStreak).toBe(0);
    expect(summary.checkedInToday).toBe(false);
    expect(summary.totalVisits).toBe(0);
    expect(summary.recentDays).toHaveLength(14);
    expect(summary.recentDays[13]?.dateKey).toBe('2026-12-09');
    expect(summary.recentDays[13]?.isToday).toBe(true);
  });

  it('computes consecutive daily streak ending today and preserves longest streak', () => {
    const now = new Date('2026-12-09T09:00:00.000Z'); // 14:30 IST on 2026-12-09
    const records = [
      // Historical 4-day streak (Dec 1..4 IST)
      { checkInTime: new Date('2026-12-01T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      { checkInTime: new Date('2026-12-02T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      { checkInTime: new Date('2026-12-03T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      { checkInTime: new Date('2026-12-04T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      // Gap on Dec 5..6, then 3-day active streak (Dec 7..9 IST)
      { checkInTime: new Date('2026-12-07T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      { checkInTime: new Date('2026-12-08T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      { checkInTime: new Date('2026-12-09T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
    ];

    const summary = calculateAttendanceStreak(records, now, IST);

    expect(summary.currentStreak).toBe(3);
    expect(summary.longestStreak).toBe(4);
    expect(summary.checkedInToday).toBe(true);
    expect(summary.totalVisits).toBe(7);
    expect(summary.visitsThisMonth).toBe(7);
  });

  it('keeps ongoing streak alive from yesterday when member has not checked in today yet', () => {
    const now = new Date('2026-12-09T04:00:00.000Z'); // 09:30 IST on 2026-12-09
    const records = [
      { checkInTime: new Date('2026-12-07T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      { checkInTime: new Date('2026-12-08T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
    ];

    const summary = calculateAttendanceStreak(records, now, IST);

    expect(summary.currentStreak).toBe(2);
    expect(summary.longestStreak).toBe(2);
    expect(summary.checkedInToday).toBe(false);
  });

  it('breaks current streak if neither today nor yesterday has an allowed visit', () => {
    const now = new Date('2026-12-09T09:00:00.000Z');
    const records = [
      { checkInTime: new Date('2026-12-06T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      { checkInTime: new Date('2026-12-07T06:00:00.000Z'), accessDecision: 'ALLOWED' as const },
    ];

    const summary = calculateAttendanceStreak(records, now, IST);

    expect(summary.currentStreak).toBe(0);
    expect(summary.longestStreak).toBe(2);
  });

  it('deduplicates multiple same-day check-ins and ignores DENIED records', () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    const records = [
      // Two allowed check-ins on Dec 8 IST
      { checkInTime: new Date('2026-12-08T02:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      { checkInTime: new Date('2026-12-08T13:00:00.000Z'), accessDecision: 'ALLOWED' as const },
      // Denied check-in on Dec 9 IST
      { checkInTime: new Date('2026-12-09T06:00:00.000Z'), accessDecision: 'DENIED' as const },
    ];

    const summary = calculateAttendanceStreak(records, now, IST);

    expect(summary.totalAllowedCheckIns).toBe(2);
    expect(summary.totalVisits).toBe(1);
    expect(summary.currentStreak).toBe(1);
    expect(summary.checkedInToday).toBe(false);
  });

  it('buckets late-evening UTC check-ins into the next IST calendar day', () => {
    // 2026-12-08 19:00 UTC = 2026-12-09 00:30 IST
    const now = new Date('2026-12-09T05:00:00.000Z'); // Dec 9 10:30 IST
    const records = [
      { checkInTime: new Date('2026-12-08T19:00:00.000Z'), accessDecision: 'ALLOWED' as const },
    ];

    const summary = calculateAttendanceStreak(records, now, IST);

    expect(summary.checkedInToday).toBe(true);
    expect(summary.currentStreak).toBe(1);
  });
});
