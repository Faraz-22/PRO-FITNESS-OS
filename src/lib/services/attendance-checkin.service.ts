import prisma from '@/lib/db/prisma';
import { AttendanceMethod, NotificationCategory } from '@prisma/client';
import { MemberAccessEligibilityService } from './member-access-eligibility.service';
import { AttendanceStreakService } from './attendance-streak.service';
import { NotificationService } from './notification.service';

export interface ManualCheckInParams {
  memberId: string;
  branchId: string;
  method?: AttendanceMethod;
  actorUserId?: string;
}

export class AttendanceCheckInService {
  /**
   * Records a member's gym check-in, validates membership access eligibility,
   * updates streak metrics, dispatches an in-app notification, and logs activity.
   */
  static async checkInMember(params: ManualCheckInParams) {
    const now = new Date();
    const method = params.method || AttendanceMethod.MANUAL;

    const member = await prisma.memberProfile.findUnique({
      where: { id: params.memberId },
      include: {
        branch: true,
      },
    });

    if (!member) {
      throw new Error('Member not found');
    }

    const eligibility = await MemberAccessEligibilityService.canMemberAccessGym(
      params.memberId,
      params.branchId,
      now
    );

    const record = await prisma.attendanceRecord.create({
      data: {
        memberId: params.memberId,
        branchId: params.branchId,
        checkInTime: now,
        method,
        accessDecision: eligibility.allowed ? 'ALLOWED' : 'DENIED',
        denialReason: eligibility.allowed ? null : eligibility.reason,
      },
    });

    const streak = await AttendanceStreakService.getMemberStreakSummary(
      params.memberId,
      params.branchId,
      now
    );

    if (eligibility.allowed) {
      try {
        await NotificationService.send({
          userId: member.userId,
          category: NotificationCategory.ATTENDANCE_CONFIRMATION,
          title: 'Gym Check-In Confirmed',
          message: `Welcome to ${member.branch.name}! Your current attendance streak is ${streak.currentStreak} ${streak.currentStreak === 1 ? 'day' : 'days'}.`,
          actionUrl: '/member/attendance',
          metadata: {
            attendanceRecordId: record.id,
            currentStreak: streak.currentStreak,
            longestStreak: streak.longestStreak,
          },
        });
      } catch (err) {
        console.error('Failed to send attendance confirmation notification:', err);
      }
    }

    await prisma.businessActivityLog.create({
      data: {
        entityType: 'ATTENDANCE',
        entityId: record.id,
        action: eligibility.allowed ? 'MEMBER_CHECKED_IN' : 'MEMBER_CHECK_IN_DENIED',
        actorId: params.actorUserId || null,
        branchId: params.branchId,
        changes: {
          memberId: params.memberId,
          method,
          accessDecision: record.accessDecision,
          denialReason: record.denialReason,
          currentStreak: streak.currentStreak,
        },
      },
    });

    return {
      record,
      allowed: eligibility.allowed,
      reason: eligibility.reason,
      streak,
    };
  }

  /**
   * Checks out an open attendance session for the member today.
   */
  static async checkOutMember(memberId: string, branchId: string, actorUserId?: string) {
    const openRecord = await AttendanceStreakService.getOpenCheckInToday(memberId, branchId);
    if (!openRecord) {
      throw new Error('No active check-in found for today');
    }

    const updated = await prisma.attendanceRecord.update({
      where: { id: openRecord.id },
      data: { checkOutTime: new Date() },
    });

    await prisma.businessActivityLog.create({
      data: {
        entityType: 'ATTENDANCE',
        entityId: updated.id,
        action: 'MEMBER_CHECKED_OUT',
        actorId: actorUserId || null,
        branchId,
        changes: { memberId },
      },
    });

    return updated;
  }
}
