import prisma from '@/lib/db/prisma';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';

export interface ResolvedSignInUser {
  id: string;
  email: string;
  name: string | null;
  role: Role;
}

/**
 * Resolves a User record from either a registered email (case-insensitive)
 * or a management-assigned Member ID (memberNumber) / Staff Employee ID.
 * Rejects archived members and inactive staff profiles.
 */
export async function resolveUserForSignIn(identifier: string) {
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();

  let user = await prisma.user.findFirst({
    where: {
      email: { equals: lower, mode: 'insensitive' },
      NOT: { email: { startsWith: 'deleted_' } },
    },
    include: {
      memberProfile: { select: { archivedAt: true } },
      staffProfile: { select: { isActive: true } },
    },
  });

  if (!user && !trimmed.includes('@')) {
    const memberByNumber = await prisma.memberProfile.findFirst({
      where: {
        archivedAt: null,
        memberNumber: { equals: trimmed, mode: 'insensitive' },
      },
      include: {
        user: {
          include: {
            memberProfile: { select: { archivedAt: true } },
            staffProfile: { select: { isActive: true } },
          },
        },
      },
    });

    if (memberByNumber?.user && !memberByNumber.user.email.startsWith('deleted_')) {
      user = memberByNumber.user;
    } else {
      const staffByEmployeeId = await prisma.staffProfile.findFirst({
        where: {
          isActive: true,
          employeeId: { equals: trimmed, mode: 'insensitive' },
        },
        include: {
          user: {
            include: {
              memberProfile: { select: { archivedAt: true } },
              staffProfile: { select: { isActive: true } },
            },
          },
        },
      });

      if (staffByEmployeeId?.user && !staffByEmployeeId.user.email.startsWith('deleted_')) {
        user = staffByEmployeeId.user;
      }
    }
  }

  if (!user || !user.hashedPassword) {
    return null;
  }

  if (user.role === Role.MEMBER && user.memberProfile?.archivedAt) {
    return null;
  }

  if (user.staffProfile && !user.staffProfile.isActive) {
    return null;
  }

  return user;
}

export async function authenticateWithCredentials(
  identifier: string,
  password: string
): Promise<ResolvedSignInUser | null> {
  if (!identifier || !password) {
    return null;
  }

  const user = await resolveUserForSignIn(identifier);
  if (!user || !user.hashedPassword) {
    return null;
  }

  const isValidPassword = await bcrypt.compare(password, user.hashedPassword);
  if (!isValidPassword) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}
