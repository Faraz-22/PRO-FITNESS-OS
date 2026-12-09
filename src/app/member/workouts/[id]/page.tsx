import { requireRole } from '@/lib/auth/utils';
import { Role } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { WorkoutExerciseCard } from '@/components/fitness/workout-exercise-card';
import {
  abandonWorkoutSessionAction,
  completeWorkoutSessionAction,
} from '@/app/actions/fitness.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { notFound, redirect } from 'next/navigation';
import { CheckCircle2, ArrowLeft, Trophy, XCircle } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function WorkoutExecutionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireRole(Role.MEMBER);

  const member = await prisma.memberProfile.findUnique({
    where: { userId: session.id },
  });

  if (!member) return notFound();

  const workoutSession = await prisma.workoutSession.findUnique({
    where: { id, memberId: member.id },
    include: {
      workoutPlan: true,
      sessionExercises: {
        include: { sets: true },
        orderBy: { orderIndex: 'asc' },
      },
    },
  });

  if (!workoutSession) return notFound();

  const workoutDay = workoutSession.workoutDayId
    ? await prisma.workoutDay.findUnique({
        where: { id: workoutSession.workoutDayId },
        select: { name: true, dayNumber: true },
      })
    : null;

  const isCompleted = workoutSession.status === 'COMPLETED';
  const isAbandoned = workoutSession.status === 'ABANDONED';
  const isFinished = isCompleted || isAbandoned;

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8 pb-24">
      <div className="flex items-center justify-between border-b border-zinc-800/50 pb-6 gap-4">
        <div>
          <Link
            href="/member/workouts"
            className="inline-flex items-center text-sm text-zinc-400 hover:text-amber-500 mb-2 transition-colors"
          >
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Workouts
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-100">
            {workoutSession.workoutPlan?.name || 'Workout Session'}
            {workoutDay ? ` • ${workoutDay.name}` : ''}
          </h1>
          <p className="text-zinc-500 mt-1 text-sm">
            Started at{' '}
            {new Date(workoutSession.startedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
            {workoutSession.completedAt
              ? ` • Finished at ${new Date(workoutSession.completedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : ''}
          </p>
        </div>
        {isCompleted && (
          <div className="flex flex-col items-center justify-center p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <CheckCircle2 className="h-6 w-6 text-emerald-500 mb-1" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500">
              Done
            </span>
          </div>
        )}
        {isAbandoned && (
          <div className="flex flex-col items-center justify-center p-3 bg-zinc-800/60 border border-zinc-700 rounded-xl">
            <XCircle className="h-6 w-6 text-zinc-400 mb-1" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Discarded
            </span>
          </div>
        )}
      </div>

      <div className="space-y-6">
        {workoutSession.sessionExercises.length > 0 ? (
          workoutSession.sessionExercises.map((exercise) => (
            <WorkoutExerciseCard
              key={exercise.id}
              exercise={{
                ...exercise,
                targetWeightSnapshot: exercise.targetWeightSnapshot
                  ? Number(exercise.targetWeightSnapshot)
                  : null,
                sets: exercise.sets.map((s) => ({
                  ...s,
                  weightUsed: s.weightUsed ? Number(s.weightUsed) : null,
                  distance: s.distance ? Number(s.distance) : null,
                })),
              }}
            />
          ))
        ) : (
          <div className="text-center p-12 bg-zinc-900/20 border border-zinc-800/50 rounded-2xl">
            <p className="text-zinc-500">No exercises found for this session.</p>
          </div>
        )}
      </div>

      {workoutSession.memberNotes && isFinished && (
        <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 text-sm text-zinc-300">
          <span className="text-xs uppercase tracking-wider text-zinc-500 block mb-1">
            Session Notes
          </span>
          {workoutSession.memberNotes}
        </div>
      )}

      {!isFinished && (
        <div className="pt-4 space-y-3">
          <form
            action={async (formData: FormData) => {
              'use server';
              const notes = String(formData.get('memberNotes') || '').trim();
              await completeWorkoutSessionAction(workoutSession.id, notes || undefined);
              redirect('/member/workouts');
            }}
            className="space-y-3"
          >
            <Input
              name="memberNotes"
              placeholder="Optional session notes (e.g., felt strong on bench press)"
              className="bg-zinc-900 border-zinc-800 text-zinc-100 h-12 rounded-xl"
            />
            <Button
              type="submit"
              size="lg"
              className="w-full h-16 text-lg bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold rounded-2xl shadow-[0_0_20px_rgba(217,119,6,0.2)] hover:shadow-[0_0_30px_rgba(217,119,6,0.4)] transition-all"
            >
              <Trophy className="h-5 w-5 mr-2" /> Finish Workout
            </Button>
          </form>

          <form
            action={async () => {
              'use server';
              await abandonWorkoutSessionAction(workoutSession.id);
              redirect('/member/workouts');
            }}
          >
            <Button
              type="submit"
              variant="ghost"
              className="w-full text-zinc-500 hover:text-red-400 hover:bg-red-500/10"
            >
              Discard In-Progress Session
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
