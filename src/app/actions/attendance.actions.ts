'use server';

import prisma from '@/lib/db/prisma';
import { auth } from '@/lib/auth/auth';
import { requireBranchAccess } from '@/lib/auth/branch-access';
import { requireAnyRole } from '@/lib/auth/utils';
import { AttendanceMethod, Role } from '@prisma/client';
import { AttendanceCheckInService } from '@/lib/services/attendance-checkin.service';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const checkInSchema = z.object({
  memberId: z.string().min(1, 'Member is required'),
  method: z.nativeEnum(AttendanceMethod).optional(),
});

export async function checkInMemberAction(memberId: string, method: AttendanceMethod = AttendanceMethod.MANUAL) {
  try {
    const session = await auth();
    if (!session?.user) {
      return { success: false, error: 'Unauthorized' };
    }

    await requireAnyRole([Role.SUPER_ADMIN, Role.ADMIN, Role.MANAGER, Role.RECEPTIONIST, Role.TRAINER]);

    const parsed = checkInSchema.parse({ memberId, method });

    const member = await prisma.memberProfile.findUnique({
      where: { id: parsed.memberId },
      select: { id: true, branchId: true, firstName: true, lastName: true },
    });

    if (!member) {
      return { success: false, error: 'Member not found' };
    }

    await requireBranchAccess(member.branchId);

    const result = await AttendanceCheckInService.checkInMember({
      memberId: member.id,
      branchId: member.branchId,
      method: parsed.method || AttendanceMethod.MANUAL,
      actorUserId: session.user.id,
    });

    revalidatePath('/staff/reception');
    revalidatePath('/staff/attendance');
    revalidatePath('/staff/dashboard');
    revalidatePath(`/staff/members/${member.id}`);
    revalidatePath('/member');
    revalidatePath('/member/attendance');
    revalidatePath('/member/notifications');

    return {
      success: true,
      allowed: result.allowed,
      reason: result.reason,
      currentStreak: result.streak.currentStreak,
      memberName: `${member.firstName} ${member.lastName}`.trim(),
    };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to record check-in' };
  }
}

export async function checkOutMemberAction(memberId: string) {
  try {
    const session = await auth();
    if (!session?.user) {
      return { success: false, error: 'Unauthorized' };
    }

    await requireAnyRole([Role.SUPER_ADMIN, Role.ADMIN, Role.MANAGER, Role.RECEPTIONIST, Role.TRAINER]);

    const member = await prisma.memberProfile.findUnique({
      where: { id: memberId },
      select: { id: true, branchId: true, firstName: true, lastName: true },
    });

    if (!member) {
      return { success: false, error: 'Member not found' };
    }

    await requireBranchAccess(member.branchId);

    await AttendanceCheckInService.checkOutMember(member.id, member.branchId, session.user.id);

    revalidatePath('/staff/reception');
    revalidatePath('/staff/attendance');
    revalidatePath(`/staff/members/${member.id}`);
    revalidatePath('/member');
    revalidatePath('/member/attendance');

    return {
      success: true,
      memberName: `${member.firstName} ${member.lastName}`.trim(),
    };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to record check-out' };
  }
}
