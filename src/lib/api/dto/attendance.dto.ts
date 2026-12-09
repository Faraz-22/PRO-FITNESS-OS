export interface MobileAttendanceDTO {
  id: string;
  checkInTime: string;
  checkOutTime: string | null;
  durationMinutes: number | null;
  method: string;
  accessDecision: string;
  denialReason: string | null;
}

export class AttendanceDTO {
  static toMobile(attendance: any /* eslint-disable-line @typescript-eslint/no-explicit-any */): MobileAttendanceDTO {
    const checkIn: Date = attendance.checkInTime || attendance.entryTime || new Date();
    const checkOut: Date | null = attendance.checkOutTime || attendance.exitTime || null;
    const durationMinutes =
      checkOut && checkIn
        ? Math.max(0, Math.round((checkOut.getTime() - checkIn.getTime()) / 60000))
        : (attendance.durationMinutes ?? null);

    return {
      id: attendance.id,
      checkInTime: checkIn.toISOString(),
      checkOutTime: checkOut ? checkOut.toISOString() : null,
      durationMinutes,
      method: attendance.method || 'BIOMETRIC',
      accessDecision: attendance.accessDecision || attendance.status || 'ALLOWED',
      denialReason: attendance.denialReason || null,
    };
  }
}
