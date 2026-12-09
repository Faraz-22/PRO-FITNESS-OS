import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AttendanceDTO } from '@/lib/api/dto/attendance.dto';

describe('Member Portal DTO & Sync Contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps Prisma AttendanceRecord fields cleanly in AttendanceDTO', () => {
    const checkIn = new Date('2026-12-09T06:00:00.000Z');
    const checkOut = new Date('2026-12-09T07:15:00.000Z');

    const dto = AttendanceDTO.toMobile({
      id: 'att_1',
      checkInTime: checkIn,
      checkOutTime: checkOut,
      method: 'MANUAL',
      accessDecision: 'ALLOWED',
      denialReason: null,
    });

    expect(dto).toEqual({
      id: 'att_1',
      checkInTime: '2026-12-09T06:00:00.000Z',
      checkOutTime: '2026-12-09T07:15:00.000Z',
      durationMinutes: 75,
      method: 'MANUAL',
      accessDecision: 'ALLOWED',
      denialReason: null,
    });
  });

  it('handles open check-in without checkOutTime in AttendanceDTO', () => {
    const checkIn = new Date('2026-12-09T06:00:00.000Z');

    const dto = AttendanceDTO.toMobile({
      id: 'att_2',
      checkInTime: checkIn,
      checkOutTime: null,
      method: 'BIOMETRIC',
      accessDecision: 'DENIED',
      denialReason: 'MEMBERSHIP_EXPIRED',
    });

    expect(dto.checkOutTime).toBeNull();
    expect(dto.durationMinutes).toBeNull();
    expect(dto.accessDecision).toBe('DENIED');
    expect(dto.denialReason).toBe('MEMBERSHIP_EXPIRED');
  });
});
