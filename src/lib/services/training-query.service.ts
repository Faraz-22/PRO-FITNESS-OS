import prisma from '@/lib/db/prisma';
import { ExerciseService } from './exercise.service';

export const TrainingQueryService = {
  async getTrainerProfile(staffId: string) {
    return prisma.trainerProfile.findUnique({
      where: { staffId },
      include: {
        staff: true,
        assignments: {
          where: { status: 'ACTIVE' },
          include: {
            member: {
              include: {
                workoutPlans: {
                  where: { status: 'ACTIVE' },
                  take: 1,
                },
                measurements: {
                  orderBy: { recordedAt: 'desc' },
                  take: 1,
                },
              },
            },
          },
          orderBy: { assignedAt: 'desc' },
        },
        workoutPlans: {
          include: {
            member: true,
            days: {
              include: { exercises: true },
              orderBy: { dayNumber: 'asc' },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  },

  async getBranchTrainers(branchId?: string) {
    return prisma.trainerProfile.findMany({
      where: branchId ? { staff: { branchId, isActive: true } } : { staff: { isActive: true } },
      include: {
        staff: {
          include: {
            user: { select: { email: true, role: true } },
          },
        },
        _count: {
          select: {
            assignments: { where: { status: 'ACTIVE' } },
            workoutPlans: { where: { status: 'ACTIVE' } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  async getBranchTrainingWorkspace(branchId?: string) {
    const [trainers, exercises, plans, members, staffList] = await Promise.all([
      this.getBranchTrainers(branchId),
      branchId
        ? ExerciseService.getAvailableExercises(branchId)
        : prisma.exercise.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      prisma.workoutPlan.findMany({
        where: branchId ? { member: { branchId } } : {},
        include: {
          member: true,
          trainer: { include: { staff: true } },
          days: {
            include: {
              exercises: {
                orderBy: { orderIndex: 'asc' },
              },
            },
            orderBy: { dayNumber: 'asc' },
          },
        },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      }),
      prisma.memberProfile.findMany({
        where: {
          archivedAt: null,
          memberNumber: { not: { startsWith: 'GST' } },
          ...(branchId ? { branchId } : {}),
        },
        include: {
          trainerAssignments: {
            where: { status: 'ACTIVE' },
            include: { trainer: { include: { staff: true } } },
            take: 1,
          },
          workoutPlans: {
            where: { status: 'ACTIVE' },
            take: 1,
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.staffProfile.findMany({
        where: {
          isActive: true,
          ...(branchId ? { branchId } : {}),
        },
        include: {
          user: { select: { role: true, email: true } },
          trainerProfile: true,
        },
        orderBy: { firstName: 'asc' },
      }),
    ]);

    return { trainers, exercises, plans, members, staffList };
  },

  async getMemberTrainingWorkspace(memberId: string) {
    const member = await prisma.memberProfile.findUnique({
      where: { id: memberId },
      include: {
        branch: true,
        trainerAssignments: {
          where: { status: 'ACTIVE' },
          include: { trainer: { include: { staff: true } } },
          orderBy: { assignedAt: 'desc' },
          take: 1,
        },
        workoutPlans: {
          include: {
            trainer: { include: { staff: true } },
            days: {
              include: {
                exercises: {
                  orderBy: { orderIndex: 'asc' },
                },
              },
              orderBy: { dayNumber: 'asc' },
            },
          },
          orderBy: { updatedAt: 'desc' },
        },
        fitnessGoals: {
          orderBy: { createdAt: 'desc' },
        },
        measurements: {
          orderBy: { recordedAt: 'desc' },
          take: 20,
        },
        workoutSessions: {
          include: {
            workoutPlan: true,
            sessionExercises: {
              include: { sets: { orderBy: { setNumber: 'asc' } } },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { startedAt: 'desc' },
          take: 15,
        },
      },
    });

    if (!member) return null;

    const [exercises, trainers] = await Promise.all([
      ExerciseService.getAvailableExercises(member.branchId),
      this.getBranchTrainers(member.branchId),
    ]);

    const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));

    return {
      member,
      exercises,
      exerciseMap: Object.fromEntries(exerciseMap),
      trainers,
    };
  },
};
