import { auth } from '@/lib/auth/auth';
import prisma from '@/lib/db/prisma';
import { Role } from '@prisma/client';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Dumbbell, Activity, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrainingQueryService } from '@/lib/services/training-query.service';
import { AttendanceStreakService } from '@/lib/services/attendance-streak.service';
import { FitnessAccessService } from '@/lib/services/fitness-access.service';
import { ProgressPhotoService } from '@/lib/services/progress-photo.service';
import { MeasurementTable } from '@/components/fitness/measurement-table';
import { ProgressPhotoGrid } from '@/components/fitness/progress-photo-grid';
import { requireAnyRole } from '@/lib/auth/utils';
import {
  AssignTrainerForm,
  CreateExerciseModal,
  CreateWorkoutPlanModal,
  StaffGoalAndMeasurementPanel,
  WorkoutPlanEditorCard,
} from '@/components/staff/training-manager';

export const dynamic = 'force-dynamic';

export default async function StaffMemberFitnessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAnyRole([Role.SUPER_ADMIN, Role.ADMIN, Role.MANAGER, Role.TRAINER]);
  const session = await auth();
  if (!session?.user) redirect('/auth/login');

  const { id } = await params;

  const [staff, workspace, photos] = await Promise.all([
    prisma.staffProfile.findUnique({ where: { userId: user.id } }),
    TrainingQueryService.getMemberTrainingWorkspace(id),
    ProgressPhotoService.getMemberPhotos(id),
  ]);

  if (!workspace) notFound();

  const { member, exercises, exerciseMap, trainers } = workspace;

  if (staff && staff.branchId !== member.branchId && user.role !== Role.SUPER_ADMIN && user.role !== Role.ADMIN) {
    return <div className="p-8">Unauthorized: Member belongs to another branch</div>;
  }

  if (user.role === Role.TRAINER && staff) {
    const trainer = await prisma.trainerProfile.findUnique({ where: { staffId: staff.id } });
    if (!trainer) {
      return <div className="p-8">Unauthorized: Trainer profile not configured.</div>;
    }
    try {
      await FitnessAccessService.requireTrainerMemberAccess(trainer.id, member.id, member.branchId);
    } catch {
      return (
        <div className="p-8 text-center text-destructive">
          You are not authorized to view this member&apos;s fitness data unless assigned to them.
        </div>
      );
    }
  }

  const streak = await AttendanceStreakService.getMemberStreakSummary(member.id, member.branchId);

  const trainerOptions = trainers.map((t) => ({
    id: t.id,
    staffId: t.staffId,
    name: `${t.staff.firstName} ${t.staff.lastName}`.trim(),
    specializations: t.specializations,
  }));

  const exerciseOptions = exercises.map((ex) => ({
    id: ex.id,
    name: ex.name,
    muscleGroups: ex.muscleGroups,
    equipment: ex.equipment,
    difficulty: ex.difficulty,
    instructions: ex.instructions,
    ownershipType: ex.ownershipType,
  }));

  const activeTrainerAssignment = member.trainerAssignments[0] || null;

  const planViews = member.workoutPlans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description,
    goal: plan.goal,
    status: plan.status,
    trainerName: `${plan.trainer.staff.firstName} ${plan.trainer.staff.lastName}`.trim(),
    days: plan.days.map((day) => ({
      id: day.id,
      name: day.name,
      dayNumber: day.dayNumber,
      notes: day.notes,
      exercises: day.exercises.map((ex) => ({
        id: ex.id,
        exerciseId: ex.exerciseId,
        exerciseName: exerciseMap[ex.exerciseId]?.name || 'Exercise',
        sets: ex.sets,
        reps: ex.reps,
        targetWeight: ex.targetWeight ? Number(ex.targetWeight) : null,
        restSeconds: ex.restSeconds,
        notes: ex.notes,
      })),
    })),
  }));

  const goalViews = member.fitnessGoals.map((g) => ({
    id: g.id,
    title: g.title,
    goalType: g.goalType,
    status: g.status,
    targetValue: g.targetValue ? Number(g.targetValue) : null,
    targetUnit: g.targetUnit,
  }));

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link href={`/staff/members/${member.id}`} className="mt-1">
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-full border-border">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
                {member.firstName} {member.lastName} — Fitness &amp; Training
              </h1>
              <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/30 gap-1">
                <Flame className="h-3 w-3" /> {streak.currentStreak}d Streak
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              #{member.memberNumber} • {member.branch.name} • Changes sync immediately to Member Portal
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CreateExerciseModal />
          <CreateWorkoutPlanModal
            members={[
              {
                id: member.id,
                memberNumber: member.memberNumber,
                name: `${member.firstName} ${member.lastName}`.trim(),
              },
            ]}
            trainers={trainerOptions}
            exercises={exerciseOptions}
            fixedMemberId={member.id}
            defaultTrainerId={activeTrainerAssignment?.trainerId}
          />
        </div>
      </div>

      {/* Assigned Coach */}
      <Card className="border-border/50 bg-card/50 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Assigned Coach / Trainer</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-sm text-muted-foreground">
            {activeTrainerAssignment ? (
              <span>
                Currently assigned to{' '}
                <strong className="text-foreground">
                  {activeTrainerAssignment.trainer.staff.firstName}{' '}
                  {activeTrainerAssignment.trainer.staff.lastName}
                </strong>
              </span>
            ) : (
              <span>No trainer assigned yet.</span>
            )}
          </div>
          <AssignTrainerForm
            memberId={member.id}
            trainers={trainerOptions}
            currentTrainerId={activeTrainerAssignment?.trainerId}
          />
        </CardContent>
      </Card>

      {/* Workout Plans */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Dumbbell className="h-5 w-5 text-primary" /> Workout Plans ({planViews.length})
        </h2>

        {planViews.length > 0 ? (
          <div className="space-y-4">
            {planViews.map((plan) => (
              <WorkoutPlanEditorCard key={plan.id} plan={plan} exercises={exerciseOptions} />
            ))}
          </div>
        ) : (
          <Card className="border-dashed border-border bg-card/30">
            <CardContent className="p-10 text-center text-sm text-muted-foreground">
              No workout plans assigned yet. Click &ldquo;Assign Workout Plan&rdquo; above to create one.
            </CardContent>
          </Card>
        )}
      </section>

      {/* Goals & Measurements */}
      <StaffGoalAndMeasurementPanel memberId={member.id} goals={goalViews} />

      {/* Measurement History & Progress Photos */}
      <div className="grid grid-cols-1 gap-6">
        <Card className="border-border/50 bg-card/50 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Body Measurement History</CardTitle>
          </CardHeader>
          <CardContent>
            <MeasurementTable measurements={member.measurements} />
          </CardContent>
        </Card>

        {photos.length > 0 && (
          <Card className="border-border/50 bg-card/50 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Progress Photos</CardTitle>
            </CardHeader>
            <CardContent>
              <ProgressPhotoGrid photos={photos} />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Logged Sessions from Member Portal */}
      <Card className="border-border/50 bg-card/50 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" /> Member Logged Workout Sessions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {member.workoutSessions.length > 0 ? (
            <div className="divide-y divide-border/50">
              {member.workoutSessions.map((ws) => (
                <div key={ws.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-sm text-foreground">
                      {ws.workoutPlan?.name || 'Workout Session'}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {ws.startedAt.toLocaleDateString()} • {ws.sessionExercises.length} exercises •{' '}
                      {ws.sessionExercises.reduce((acc, ex) => acc + ex.sets.length, 0)} sets logged
                    </div>
                    {ws.memberNotes && (
                      <div className="text-xs text-muted-foreground italic mt-1">
                        &ldquo;{ws.memberNotes}&rdquo;
                      </div>
                    )}
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      ws.status === 'COMPLETED'
                        ? 'bg-success/10 text-success border-success/20'
                        : 'bg-warning/10 text-warning border-warning/20'
                    }
                  >
                    {ws.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No workout sessions logged by this member yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
