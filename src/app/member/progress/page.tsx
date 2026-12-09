import { requireRole } from '@/lib/auth/utils';
import { Role } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { MeasurementService } from '@/lib/services/measurement.service';
import { ProgressPhotoService } from '@/lib/services/progress-photo.service';
import { FitnessGoalService } from '@/lib/services/fitness-goal.service';
import { MeasurementTable } from '@/components/fitness/measurement-table';
import { ProgressPhotoGrid } from '@/components/fitness/progress-photo-grid';
import { WorkoutCard } from '@/components/fitness/workout-card';
import {
  CompleteGoalButton,
  MemberProgressActions,
} from '@/components/member/member-progress-actions';
import { notFound } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Activity, LineChart, Target, Camera, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function MemberProgressPage() {
  const session = await requireRole(Role.MEMBER);

  const member = await prisma.memberProfile.findUnique({
    where: { userId: session.id },
  });

  if (!member) return notFound();

  const [measurements, photos, goals, recentSessions] = await Promise.all([
    MeasurementService.getMemberMeasurements(member.id),
    ProgressPhotoService.getMemberPhotos(member.id),
    FitnessGoalService.getMemberGoals(member.id),
    prisma.workoutSession.findMany({
      where: { memberId: member.id, status: 'COMPLETED' },
      orderBy: { completedAt: 'desc' },
      take: 6,
      include: {
        workoutPlan: true,
        sessionExercises: true,
      },
    }),
  ]);

  return (
    <div className="p-4 md:p-8 space-y-10 pb-24 md:pb-8">
      <header className="border-b border-zinc-800/50 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-zinc-100">
            Progress &amp; Analytics
          </h1>
          <p className="text-sm text-zinc-400 mt-2">
            Track your fitness goals, body measurements, and completed workouts.
          </p>
        </div>
        <MemberProgressActions memberId={member.id} />
      </header>

      {/* Fitness Goals */}
      <section>
        <h2 className="text-xl font-semibold text-zinc-100 mb-4 flex items-center">
          <Target className="w-5 h-5 mr-2 text-amber-500" /> Fitness Goals
        </h2>
        {goals.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {goals.map((goal) => (
              <Card key={goal.id} className="bg-zinc-900/40 border-zinc-800/80">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-zinc-100">{goal.title}</h3>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {goal.goalType.replace(/_/g, ' ')}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        goal.status === 'ACHIEVED'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : goal.status === 'ACTIVE'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {goal.status}
                    </span>
                  </div>
                  {goal.targetValue && (
                    <p className="text-xs text-zinc-300">
                      Target: {Number(goal.targetValue)} {goal.targetUnit}
                    </p>
                  )}
                  {goal.description && (
                    <p className="text-xs text-zinc-400">{goal.description}</p>
                  )}
                  <div className="pt-1 flex items-center justify-between">
                    {goal.status === 'ACTIVE' ? (
                      <CompleteGoalButton goalId={goal.id} />
                    ) : goal.status === 'ACHIEVED' && goal.completedAt ? (
                      <span className="inline-flex items-center text-xs text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        Achieved {new Date(goal.completedAt).toLocaleDateString()}
                      </span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-zinc-800/50 border-dashed bg-zinc-900/20 shadow-none rounded-2xl">
            <CardContent className="p-10 text-center flex flex-col items-center justify-center">
              <Target className="h-9 w-9 text-zinc-700 mb-3" />
              <p className="text-zinc-300 font-medium">No fitness goals yet.</p>
              <p className="text-sm text-zinc-500 mt-1">
                Add a goal above or ask your trainer to set one for you.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-zinc-100 flex items-center">
            <LineChart className="w-5 h-5 mr-2 text-amber-500" /> Body Measurements
          </h2>
        </div>

        {measurements.length > 0 ? (
          <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl overflow-hidden shadow-sm">
            <MeasurementTable measurements={measurements} />
          </div>
        ) : (
          <Card className="border-zinc-800/50 border-dashed bg-zinc-900/20 shadow-none rounded-2xl">
            <CardContent className="p-12 text-center flex flex-col items-center justify-center">
              <Target className="h-10 w-10 text-zinc-700 mb-4" />
              <p className="text-zinc-300 font-medium text-lg">No measurements recorded yet.</p>
              <p className="text-sm text-zinc-500 mt-1">
                Log your measurements above or ask your trainer to record your assessment.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-zinc-100 flex items-center">
            <Camera className="w-5 h-5 mr-2 text-amber-500" /> Progress Photos
          </h2>
        </div>

        {photos.length > 0 ? (
          <ProgressPhotoGrid photos={photos} />
        ) : (
          <Card className="border-zinc-800/50 border-dashed bg-zinc-900/20 shadow-none rounded-2xl">
            <CardContent className="p-12 text-center flex flex-col items-center justify-center">
              <Camera className="h-10 w-10 text-zinc-700 mb-4" />
              <p className="text-zinc-300 font-medium text-lg">No progress photos found.</p>
              <p className="text-sm text-zinc-500 mt-1 max-w-sm mx-auto">
                Your trainer or you can upload progress photos to track transformation milestones.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-zinc-100 flex items-center">
            <Activity className="w-5 h-5 mr-2 text-amber-500" /> Recent Completed Workouts
          </h2>
          {recentSessions.length > 0 && (
            <Link
              href="/member/workouts"
              className="text-sm text-amber-500 hover:text-amber-400 font-medium"
            >
              View All
            </Link>
          )}
        </div>

        {recentSessions.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentSessions.map((ws) => (
              <WorkoutCard
                key={ws.id}
                id={ws.id}
                name={ws.workoutPlan?.name || 'Workout Session'}
                status={ws.status}
                date={ws.completedAt}
                exerciseCount={ws.sessionExercises.length}
                isSession={true}
              />
            ))}
          </div>
        ) : (
          <Card className="border-zinc-800/50 border-dashed bg-zinc-900/20 shadow-none rounded-2xl">
            <CardContent className="p-12 text-center flex flex-col items-center justify-center">
              <Activity className="h-10 w-10 text-zinc-700 mb-4" />
              <p className="text-zinc-300 font-medium text-lg">No completed workouts yet.</p>
              <p className="text-sm text-zinc-500 mt-1">
                Start a session from the workouts tab to see it here.
              </p>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
