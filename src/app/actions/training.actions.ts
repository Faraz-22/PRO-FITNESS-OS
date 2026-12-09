'use server';

import prisma from '@/lib/db/prisma';
import { auth } from '@/lib/auth/auth';
import { requireAnyRole, requireAuth } from '@/lib/auth/utils';
import { requireBranchAccess } from '@/lib/auth/branch-access';
import {
  ExerciseOwnership,
  ExerciseType,
  GoalType,
  NotificationCategory,
  Role,
  WorkoutPlanStatus,
} from '@prisma/client';
import { ExerciseService } from '@/lib/services/exercise.service';
import { FitnessGoalService } from '@/lib/services/fitness-goal.service';
import { MeasurementService } from '@/lib/services/measurement.service';
import { NotificationService } from '@/lib/services/notification.service';
import { FitnessAccessService } from '@/lib/services/fitness-access.service';
import { fitnessGoalSchema, measurementSchema } from '@/lib/validations/fitness.schema';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const STAFF_TRAINING_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.MANAGER,
  Role.TRAINER,
];

async function assertStaffMemberTrainingAccess(
  userId: string,
  role: string,
  memberId: string,
  branchId: string
) {
  await requireBranchAccess(branchId);

  if (role === Role.TRAINER) {
    const trainer = await prisma.trainerProfile.findFirst({
      where: { staff: { userId } },
      select: { id: true },
    });
    if (!trainer) {
      throw new Error('Trainer profile not configured');
    }
    await FitnessAccessService.requireTrainerMemberAccess(trainer.id, memberId, branchId);
  }
}

async function resolveStaffBranchId(userId: string, role: string, fallbackBranchId?: string) {
  const staff = await prisma.staffProfile.findUnique({
    where: { userId },
    select: { id: true, branchId: true },
  });

  if (staff?.branchId) {
    return { staff, branchId: staff.branchId };
  }

  if (fallbackBranchId && (role === 'SUPER_ADMIN' || role === 'ADMIN')) {
    return { staff: null, branchId: fallbackBranchId };
  }

  if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
    const mainBranch =
      (await prisma.branch.findUnique({ where: { code: 'MAIN' } })) ||
      (await prisma.branch.findFirst({ where: { isActive: true } }));
    if (mainBranch) {
      return { staff: null, branchId: mainBranch.id };
    }
  }

  return { staff: null, branchId: undefined };
}

function slugifyExerciseName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'exercise'}-${suffix}`;
}

function revalidateTrainingAndMemberPaths(memberId?: string) {
  revalidatePath('/staff/training');
  revalidatePath('/staff/fitness');
  revalidatePath('/staff/members');
  if (memberId) {
    revalidatePath(`/staff/members/${memberId}`);
    revalidatePath(`/staff/members/${memberId}/fitness`);
  }
  revalidatePath('/member');
  revalidatePath('/member/workouts');
  revalidatePath('/member/progress');
  revalidatePath('/member/profile');
  revalidatePath('/member/notifications');
}

const createExerciseSchema = z.object({
  name: z.string().min(2, 'Exercise name is required').max(120),
  description: z.string().max(1000).optional(),
  muscleGroups: z.array(z.string()).default([]),
  equipment: z.array(z.string()).default([]),
  difficulty: z.string().optional(),
  instructions: z.string().max(2000).optional(),
  videoUrl: z.string().url('Invalid video URL').optional().or(z.literal('')),
  ownershipType: z.nativeEnum(ExerciseOwnership).default(ExerciseOwnership.BRANCH),
});

export async function createExerciseAction(input: {
  name: string;
  description?: string;
  muscleGroups?: string[];
  equipment?: string[];
  difficulty?: string;
  instructions?: string;
  videoUrl?: string;
  ownershipType?: ExerciseOwnership;
}) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole(STAFF_TRAINING_ROLES);

    const parsed = createExerciseSchema.parse(input);
    const { branchId } = await resolveStaffBranchId(session.user.id, session.user.role);
    if (!branchId) return { success: false, error: 'No branch assigned' };

    await requireBranchAccess(branchId);

    const exercise = await prisma.exercise.create({
      data: {
        name: parsed.name.trim(),
        slug: slugifyExerciseName(parsed.name),
        description: parsed.description?.trim() || null,
        muscleGroups: parsed.muscleGroups.filter(Boolean),
        equipment: parsed.equipment.filter(Boolean),
        difficulty: parsed.difficulty?.trim() || null,
        instructions: parsed.instructions?.trim() || null,
        videoUrl: parsed.videoUrl?.trim() || null,
        ownershipType: parsed.ownershipType,
        branchId: parsed.ownershipType === ExerciseOwnership.BRANCH ? branchId : null,
      },
    });

    revalidateTrainingAndMemberPaths();
    return { success: true, exercise };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'Invalid exercise data' };
    }
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to create exercise' };
  }
}

export async function ensureTrainerProfileAction(staffId: string, specializations: string[] = []) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole([Role.SUPER_ADMIN, Role.ADMIN, Role.MANAGER]);

    const staff = await prisma.staffProfile.findUnique({
      where: { id: staffId },
      include: { trainerProfile: true },
    });

    if (!staff) return { success: false, error: 'Staff member not found' };
    await requireBranchAccess(staff.branchId);

    if (staff.trainerProfile) {
      return { success: true, trainer: staff.trainerProfile };
    }

    const trainer = await prisma.trainerProfile.create({
      data: {
        staffId: staff.id,
        specializations: specializations.length > 0 ? specializations : ['Strength & Conditioning'],
      },
    });

    revalidateTrainingAndMemberPaths();
    revalidatePath('/staff/team');
    return { success: true, trainer };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to create trainer profile' };
  }
}

export async function assignTrainerToMemberAction(input: {
  memberId: string;
  trainerId: string;
  notes?: string;
}) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole([Role.SUPER_ADMIN, Role.ADMIN, Role.MANAGER]);

    const [member, trainer] = await Promise.all([
      prisma.memberProfile.findUnique({
        where: { id: input.memberId },
        select: { id: true, userId: true, branchId: true, firstName: true, lastName: true },
      }),
      prisma.trainerProfile.findUnique({
        where: { id: input.trainerId },
        include: { staff: true },
      }),
    ]);

    if (!member) return { success: false, error: 'Member not found' };
    if (!trainer) return { success: false, error: 'Trainer not found' };

    await assertStaffMemberTrainingAccess(session.user.id, session.user.role, member.id, member.branchId);
    if (trainer.staff.branchId !== member.branchId) {
      return { success: false, error: 'Trainer belongs to a different branch' };
    }

    const assignment = await prisma.$transaction(async (tx) => {
      await tx.trainerAssignment.updateMany({
        where: { memberId: member.id, status: 'ACTIVE' },
        data: { status: 'COMPLETED', endedAt: new Date() },
      });

      return tx.trainerAssignment.create({
        data: {
          memberId: member.id,
          trainerId: trainer.id,
          branchId: member.branchId,
          status: 'ACTIVE',
          notes: input.notes?.trim() || null,
        },
      });
    });

    try {
      const trainerName = `${trainer.staff.firstName} ${trainer.staff.lastName}`.trim();
      await NotificationService.send({
        userId: member.userId,
        category: NotificationCategory.SYSTEM,
        title: 'Trainer Assigned',
        message: `${trainerName} has been assigned as your coach.`,
        actionUrl: '/member/workouts',
        metadata: { trainerId: trainer.id, assignmentId: assignment.id },
      });
    } catch (err) {
      console.error('Failed to send trainer assignment notification:', err);
    }

    await prisma.businessActivityLog.create({
      data: {
        entityType: 'TRAINER_ASSIGNMENT',
        entityId: assignment.id,
        action: 'TRAINER_ASSIGNED',
        actorId: session.user.id,
        branchId: member.branchId,
        changes: { memberId: member.id, trainerId: trainer.id },
      },
    });

    revalidateTrainingAndMemberPaths(member.id);
    return { success: true, assignment };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to assign trainer' };
  }
}

const workoutExerciseInputSchema = z.object({
  exerciseId: z.string().min(1, 'Exercise is required'),
  exerciseType: z.nativeEnum(ExerciseType).default(ExerciseType.STRENGTH),
  sets: z.number().int().min(1).max(20).optional().nullable(),
  reps: z.number().int().min(1).max(200).optional().nullable(),
  targetWeight: z.number().min(0).max(2000).optional().nullable(),
  targetDurationSeconds: z.number().int().min(1).max(7200).optional().nullable(),
  restSeconds: z.number().int().min(0).max(600).optional().nullable(),
  tempo: z.string().max(40).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

const createWorkoutPlanSchema = z.object({
  memberId: z.string().min(1, 'Member is required'),
  trainerId: z.string().min(1, 'Trainer is required'),
  name: z.string().min(2, 'Plan name is required').max(140),
  description: z.string().max(1000).optional(),
  goal: z.string().max(255).optional(),
  activateNow: z.boolean().default(true),
  dayName: z.string().min(1).max(100).default('Day 1 - Full Body'),
  dayNotes: z.string().max(500).optional(),
  exercises: z.array(workoutExerciseInputSchema).default([]),
});

export async function createWorkoutPlanAction(input: z.infer<typeof createWorkoutPlanSchema>) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole(STAFF_TRAINING_ROLES);

    const parsed = createWorkoutPlanSchema.parse(input);

    const [member, trainer] = await Promise.all([
      prisma.memberProfile.findUnique({
        where: { id: parsed.memberId },
        select: { id: true, userId: true, branchId: true },
      }),
      prisma.trainerProfile.findUnique({
        where: { id: parsed.trainerId },
        include: { staff: true },
      }),
    ]);

    if (!member) return { success: false, error: 'Member not found' };
    if (!trainer) return { success: false, error: 'Trainer not found' };

    await assertStaffMemberTrainingAccess(session.user.id, session.user.role, member.id, member.branchId);
    if (trainer.staff.branchId !== member.branchId) {
      return { success: false, error: 'Trainer must belong to the same branch as the member' };
    }

    const plan = await prisma.$transaction(async (tx) => {
      if (parsed.activateNow) {
        await tx.workoutPlan.updateMany({
          where: { memberId: member.id, status: WorkoutPlanStatus.ACTIVE },
          data: { status: WorkoutPlanStatus.PAUSED },
        });
      }

      // Ensure trainer assignment exists if none active
      const activeAssignment = await tx.trainerAssignment.findFirst({
        where: { memberId: member.id, status: 'ACTIVE' },
      });
      if (!activeAssignment) {
        await tx.trainerAssignment.create({
          data: {
            memberId: member.id,
            trainerId: trainer.id,
            branchId: member.branchId,
            status: 'ACTIVE',
          },
        });
      }

      return tx.workoutPlan.create({
        data: {
          memberId: member.id,
          trainerId: trainer.id,
          name: parsed.name.trim(),
          description: parsed.description?.trim() || null,
          goal: parsed.goal?.trim() || null,
          status: parsed.activateNow ? WorkoutPlanStatus.ACTIVE : WorkoutPlanStatus.DRAFT,
          startDate: parsed.activateNow ? new Date() : null,
          days: {
            create: [
              {
                name: parsed.dayName.trim(),
                dayNumber: 1,
                notes: parsed.dayNotes?.trim() || null,
                exercises: {
                  create: parsed.exercises.map((ex, idx) => ({
                    exerciseId: ex.exerciseId,
                    orderIndex: idx + 1,
                    exerciseType: ex.exerciseType,
                    sets: ex.sets ?? 3,
                    reps: ex.reps ?? 10,
                    targetWeight: ex.targetWeight ?? null,
                    targetDurationSeconds: ex.targetDurationSeconds ?? null,
                    restSeconds: ex.restSeconds ?? 60,
                    tempo: ex.tempo?.trim() || null,
                    notes: ex.notes?.trim() || null,
                  })),
                },
              },
            ],
          },
        },
        include: {
          days: { include: { exercises: true } },
        },
      });
    });

    if (parsed.activateNow) {
      try {
        await NotificationService.send({
          userId: member.userId,
          category: NotificationCategory.WORKOUT_ASSIGNED,
          title: 'New Workout Plan Assigned',
          message: `Your trainer assigned "${plan.name}". Check your Workouts tab to start training!`,
          actionUrl: '/member/workouts',
          metadata: { workoutPlanId: plan.id },
        });
      } catch (err) {
        console.error('Failed to notify member of new workout plan:', err);
      }
    }

    await prisma.businessActivityLog.create({
      data: {
        entityType: 'WORKOUT_PLAN',
        entityId: plan.id,
        action: 'WORKOUT_PLAN_CREATED',
        actorId: session.user.id,
        branchId: member.branchId,
        changes: { memberId: member.id, name: plan.name, status: plan.status },
      },
    });

    revalidateTrainingAndMemberPaths(member.id);
    return { success: true, plan };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'Invalid workout plan data' };
    }
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to create workout plan' };
  }
}

export async function addWorkoutDayAction(input: {
  workoutPlanId: string;
  name: string;
  notes?: string;
}) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole(STAFF_TRAINING_ROLES);

    const plan = await prisma.workoutPlan.findUnique({
      where: { id: input.workoutPlanId },
      include: {
        member: { select: { id: true, branchId: true } },
        days: { orderBy: { dayNumber: 'desc' }, take: 1 },
      },
    });

    if (!plan) return { success: false, error: 'Workout plan not found' };
    await assertStaffMemberTrainingAccess(session.user.id, session.user.role, plan.member.id, plan.member.branchId);

    const nextDayNumber = (plan.days[0]?.dayNumber || 0) + 1;
    const day = await prisma.workoutDay.create({
      data: {
        workoutPlanId: plan.id,
        name: input.name.trim() || `Day ${nextDayNumber}`,
        dayNumber: nextDayNumber,
        notes: input.notes?.trim() || null,
      },
    });

    revalidateTrainingAndMemberPaths(plan.member.id);
    return { success: true, day };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to add workout day' };
  }
}

export async function addWorkoutExerciseAction(input: {
  workoutDayId: string;
  exerciseId: string;
  exerciseType?: ExerciseType;
  sets?: number | null;
  reps?: number | null;
  targetWeight?: number | null;
  targetDurationSeconds?: number | null;
  restSeconds?: number | null;
  tempo?: string | null;
  notes?: string | null;
}) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole(STAFF_TRAINING_ROLES);

    const parsed = workoutExerciseInputSchema.parse(input);

    const day = await prisma.workoutDay.findUnique({
      where: { id: input.workoutDayId },
      include: {
        workoutPlan: { include: { member: { select: { id: true, branchId: true, userId: true } } } },
        exercises: { orderBy: { orderIndex: 'desc' }, take: 1 },
      },
    });

    if (!day) return { success: false, error: 'Workout day not found' };
    await assertStaffMemberTrainingAccess(
      session.user.id,
      session.user.role,
      day.workoutPlan.member.id,
      day.workoutPlan.member.branchId
    );

    const nextOrder = (day.exercises[0]?.orderIndex || 0) + 1;
    const workoutExercise = await prisma.workoutExercise.create({
      data: {
        workoutDayId: day.id,
        exerciseId: parsed.exerciseId,
        orderIndex: nextOrder,
        exerciseType: parsed.exerciseType,
        sets: parsed.sets ?? 3,
        reps: parsed.reps ?? 10,
        targetWeight: parsed.targetWeight ?? null,
        targetDurationSeconds: parsed.targetDurationSeconds ?? null,
        restSeconds: parsed.restSeconds ?? 60,
        tempo: parsed.tempo?.trim() || null,
        notes: parsed.notes?.trim() || null,
      },
    });

    revalidateTrainingAndMemberPaths(day.workoutPlan.member.id);
    return { success: true, workoutExercise };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to add exercise to workout day' };
  }
}

export async function removeWorkoutExerciseAction(workoutExerciseId: string) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole(STAFF_TRAINING_ROLES);

    const item = await prisma.workoutExercise.findUnique({
      where: { id: workoutExerciseId },
      include: {
        workoutDay: {
          include: { workoutPlan: { include: { member: { select: { id: true, branchId: true } } } } },
        },
      },
    });

    if (!item) return { success: false, error: 'Workout exercise not found' };
    await assertStaffMemberTrainingAccess(
      session.user.id,
      session.user.role,
      item.workoutDay.workoutPlan.member.id,
      item.workoutDay.workoutPlan.member.branchId
    );

    await prisma.workoutExercise.delete({ where: { id: workoutExerciseId } });
    revalidateTrainingAndMemberPaths(item.workoutDay.workoutPlan.member.id);
    return { success: true };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to remove exercise' };
  }
}

export async function updateWorkoutPlanStatusAction(planId: string, status: WorkoutPlanStatus) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole(STAFF_TRAINING_ROLES);

    const plan = await prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: { member: { select: { id: true, userId: true, branchId: true } } },
    });

    if (!plan) return { success: false, error: 'Workout plan not found' };
    await assertStaffMemberTrainingAccess(session.user.id, session.user.role, plan.member.id, plan.member.branchId);

    const updated = await prisma.$transaction(async (tx) => {
      if (status === WorkoutPlanStatus.ACTIVE) {
        await tx.workoutPlan.updateMany({
          where: {
            memberId: plan.memberId,
            status: WorkoutPlanStatus.ACTIVE,
            id: { not: plan.id },
          },
          data: { status: WorkoutPlanStatus.PAUSED },
        });
      }

      return tx.workoutPlan.update({
        where: { id: plan.id },
        data: {
          status,
          ...(status === WorkoutPlanStatus.ACTIVE && !plan.startDate ? { startDate: new Date() } : {}),
        },
      });
    });

    if (status === WorkoutPlanStatus.ACTIVE) {
      try {
        await NotificationService.send({
          userId: plan.member.userId,
          category: NotificationCategory.WORKOUT_ASSIGNED,
          title: 'Workout Plan Activated',
          message: `"${plan.name}" is now your active training plan.`,
          actionUrl: '/member/workouts',
          metadata: { workoutPlanId: plan.id },
        });
      } catch (err) {
        console.error('Failed to notify member of activated workout plan:', err);
      }
    }

    revalidateTrainingAndMemberPaths(plan.member.id);
    return { success: true, plan: updated };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to update plan status' };
  }
}

export async function staffCreateGoalAction(
  memberId: string,
  input: {
    title: string;
    description?: string | null;
    goalType: GoalType;
    targetValue?: number | null;
    targetUnit?: string | null;
    targetDate?: string | null;
  }
) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole(STAFF_TRAINING_ROLES);

    const member = await prisma.memberProfile.findUnique({
      where: { id: memberId },
      select: { id: true, userId: true, branchId: true },
    });
    if (!member) return { success: false, error: 'Member not found' };
    await assertStaffMemberTrainingAccess(session.user.id, session.user.role, member.id, member.branchId);

    const parsed = fitnessGoalSchema.parse({
      ...input,
      targetDate: input.targetDate ? new Date(input.targetDate) : null,
    });

    const goal = await FitnessGoalService.createGoal(member.id, {
      title: parsed.title,
      description: parsed.description ?? undefined,
      goalType: parsed.goalType,
      targetValue: parsed.targetValue ?? undefined,
      targetUnit: parsed.targetUnit ?? undefined,
      targetDate: parsed.targetDate ?? undefined,
    });

    try {
      await NotificationService.send({
        userId: member.userId,
        category: NotificationCategory.GOAL_UPDATE,
        title: 'New Fitness Goal Set',
        message: `A new goal "${goal.title}" has been added to your training profile.`,
        actionUrl: '/member',
        metadata: { goalId: goal.id },
      });
    } catch (err) {
      console.error('Failed to send goal notification:', err);
    }

    revalidateTrainingAndMemberPaths(member.id);
    return { success: true, goal };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to create goal' };
  }
}

export async function completeGoalAction(goalId: string) {
  try {
    const user = await requireAuth();
    const goal = await prisma.fitnessGoal.findUnique({
      where: { id: goalId },
      include: { member: { select: { id: true, userId: true, branchId: true } } },
    });
    if (!goal) return { success: false, error: 'Goal not found' };

    if (user.role === Role.MEMBER) {
      await FitnessAccessService.requireMemberFitnessAccess(user.id, goal.memberId);
    } else {
      await requireAnyRole(STAFF_TRAINING_ROLES);
      await assertStaffMemberTrainingAccess(user.id, user.role, goal.memberId, goal.member.branchId);
    }

    const updated = await FitnessGoalService.completeGoal(goal.id);
    revalidateTrainingAndMemberPaths(goal.memberId);
    return { success: true, goal: updated };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to complete goal' };
  }
}

export async function memberCreateGoalAction(input: {
  title: string;
  description?: string | null;
  goalType: GoalType;
  targetValue?: number | null;
  targetUnit?: string | null;
  targetDate?: string | null;
}) {
  try {
    const user = await requireAuth();
    const member = await prisma.memberProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, branchId: true },
    });
    if (!member) return { success: false, error: 'Member profile not found' };

    const parsed = fitnessGoalSchema.parse({
      ...input,
      targetDate: input.targetDate ? new Date(input.targetDate) : null,
    });

    const goal = await FitnessGoalService.createGoal(member.id, {
      title: parsed.title,
      description: parsed.description ?? undefined,
      goalType: parsed.goalType,
      targetValue: parsed.targetValue ?? undefined,
      targetUnit: parsed.targetUnit ?? undefined,
      targetDate: parsed.targetDate ?? undefined,
    });

    revalidateTrainingAndMemberPaths(member.id);
    return { success: true, goal };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to create goal' };
  }
}

export async function staffRecordMeasurementAction(
  memberId: string,
  input: {
    weight?: number | null;
    weightUnit?: 'KG' | 'LBS';
    bodyFatPercentage?: number | null;
    chest?: number | null;
    waist?: number | null;
    hips?: number | null;
    notes?: string | null;
  }
) {
  try {
    const session = await auth();
    if (!session?.user) return { success: false, error: 'Unauthorized' };
    await requireAnyRole(STAFF_TRAINING_ROLES);

    const member = await prisma.memberProfile.findUnique({
      where: { id: memberId },
      select: { id: true, userId: true, branchId: true },
    });
    if (!member) return { success: false, error: 'Member not found' };
    await assertStaffMemberTrainingAccess(session.user.id, session.user.role, member.id, member.branchId);

    const parsed = measurementSchema.parse(input);
    const measurement = await MeasurementService.recordMeasurement(member.id, parsed as any, session.user.id);

    try {
      await NotificationService.send({
        userId: member.userId,
        category: NotificationCategory.GOAL_UPDATE,
        title: 'Body Measurements Updated',
        message: 'Your latest body measurements have been recorded by your coach.',
        actionUrl: '/member/progress',
        metadata: { measurementId: measurement.id },
      });
    } catch (err) {
      console.error('Failed to send measurement notification:', err);
    }

    revalidateTrainingAndMemberPaths(member.id);
    return { success: true, measurement };
  } catch (error) {
    const err = error as Error;
    return { success: false, error: err.message || 'Failed to record measurement' };
  }
}

export async function getAvailableExercisesForMemberBranchAction() {
  const user = await requireAuth();
  const member = await prisma.memberProfile.findUnique({
    where: { userId: user.id },
    select: { branchId: true },
  });
  if (!member) return [];
  return ExerciseService.getAvailableExercises(member.branchId);
}
