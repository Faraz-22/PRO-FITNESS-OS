import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findFirst: vi.fn() },
    memberProfile: { findFirst: vi.fn() },
    staffProfile: { findFirst: vi.fn() },
  },
}));

vi.mock('@/lib/db/prisma', () => ({
  default: mockPrisma,
}));

import {
  authenticateWithCredentials,
  resolveUserForSignIn,
} from '@/lib/auth/credentials';

describe('Auth Credential Resolution (Email & Management ID)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('authenticates a user via registered email case-insensitively', async () => {
    const hashedPassword = await bcrypt.hash('profitness123', 6);
    mockPrisma.user.findFirst.mockResolvedValueOnce({
      id: 'u_1',
      email: 'Rahul@Example.com',
      name: 'Rahul Sharma',
      role: Role.MEMBER,
      hashedPassword,
      memberProfile: { archivedAt: null },
      staffProfile: null,
    });

    const user = await authenticateWithCredentials('  rahul@example.com ', 'profitness123');

    expect(mockPrisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          email: { equals: 'rahul@example.com', mode: 'insensitive' },
        }),
      })
    );
    expect(user).toEqual({
      id: 'u_1',
      email: 'Rahul@Example.com',
      name: 'Rahul Sharma',
      role: Role.MEMBER,
    });
  });

  it('authenticates a member via management-issued Member ID (memberNumber)', async () => {
    const hashedPassword = await bcrypt.hash('myPass99', 6);
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.memberProfile.findFirst.mockResolvedValueOnce({
      id: 'm_1',
      memberNumber: '260001',
      user: {
        id: 'u_2',
        email: 'temp_260001@profitness.local',
        name: 'Asha Verma',
        role: Role.MEMBER,
        hashedPassword,
        memberProfile: { archivedAt: null },
        staffProfile: null,
      },
    });

    const user = await authenticateWithCredentials('260001', 'myPass99');

    expect(mockPrisma.memberProfile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          archivedAt: null,
          memberNumber: { equals: '260001', mode: 'insensitive' },
        },
      })
    );
    expect(user).toEqual({
      id: 'u_2',
      email: 'temp_260001@profitness.local',
      name: 'Asha Verma',
      role: Role.MEMBER,
    });
  });

  it('authenticates staff via management-issued employeeId', async () => {
    const hashedPassword = await bcrypt.hash('staffSecret', 6);
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    mockPrisma.memberProfile.findFirst.mockResolvedValueOnce(null);
    mockPrisma.staffProfile.findFirst.mockResolvedValueOnce({
      id: 's_1',
      employeeId: 'EMP001',
      user: {
        id: 'u_3',
        email: 'manager@profitness.com',
        name: 'Gym Manager',
        role: Role.MANAGER,
        hashedPassword,
        memberProfile: null,
        staffProfile: { isActive: true },
      },
    });

    const user = await authenticateWithCredentials('emp001', 'staffSecret');
    expect(user?.id).toBe('u_3');
    expect(user?.role).toBe(Role.MANAGER);
  });

  it('rejects archived members even with a matching email', async () => {
    const hashedPassword = await bcrypt.hash('profitness123', 6);
    mockPrisma.user.findFirst.mockResolvedValueOnce({
      id: 'u_archived',
      email: 'old@example.com',
      name: 'Old Member',
      role: Role.MEMBER,
      hashedPassword,
      memberProfile: { archivedAt: new Date() },
      staffProfile: null,
    });

    const resolved = await resolveUserForSignIn('old@example.com');
    expect(resolved).toBeNull();
  });

  it('rejects inactive staff profiles', async () => {
    const hashedPassword = await bcrypt.hash('profitness123', 6);
    mockPrisma.user.findFirst.mockResolvedValueOnce({
      id: 'u_inactive_staff',
      email: 'exstaff@example.com',
      name: 'Ex Staff',
      role: Role.TRAINER,
      hashedPassword,
      memberProfile: null,
      staffProfile: { isActive: false },
    });

    const resolved = await resolveUserForSignIn('exstaff@example.com');
    expect(resolved).toBeNull();
  });

  it('rejects wrong password or missing hashedPassword', async () => {
    const hashedPassword = await bcrypt.hash('correctPass', 6);
    mockPrisma.user.findFirst.mockResolvedValueOnce({
      id: 'u_4',
      email: 'member@example.com',
      name: 'Member',
      role: Role.MEMBER,
      hashedPassword,
      memberProfile: { archivedAt: null },
      staffProfile: null,
    });

    const wrong = await authenticateWithCredentials('member@example.com', 'wrongPass');
    expect(wrong).toBeNull();

    mockPrisma.user.findFirst.mockResolvedValueOnce({
      id: 'u_5',
      email: 'nopw@example.com',
      name: 'No Pw',
      role: Role.MEMBER,
      hashedPassword: null,
      memberProfile: { archivedAt: null },
      staffProfile: null,
    });

    const missingPw = await authenticateWithCredentials('nopw@example.com', 'profitness123');
    expect(missingPw).toBeNull();
  });
});
