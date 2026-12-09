import { requireRole } from '@/lib/auth/utils';
import { Role } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { WorkoutPlanService } from '@/lib/services/workout-plan.service';
import { ExerciseService } from '@/lib/services/exercise.service';
import {
  Dumbbell,
  Activity,
  CalendarDays,
  Play,
  UserCheck,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { startSessionAction } from '@/app/actions/fitness.actions';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function WorkoutsPage() {
  const session = await requireRole(Role.MEMBER);

  const member = await prisma.memberProfile.findUnique({
    where: { userId: session.id },
    include: {
      trainerAssignments: {
        where: { status: 'ACTIVE' },
        include: { trainer: { include: { staff: true } } },
        take: 1,
      },
    },
  });

  if (!member) {
    return (
      <div className="p-8 text-center min-h-[50vh] flex items-center justify-center text-zinc-500">
        <p>Member profile not found.</p>
      </div>
    );
  }

  const [plans, recentSessions, exercises, activeStartedSession] = await Promise.all([
    WorkoutPlanService.getMemberPlans(member.id),
    prisma.workoutSession.findMany({
      where: { memberId: member.id },
      orderBy: { startedAt: 'desc' },
      take: 12,
      include: {
        workoutPlan: true,
        sessionExercises: true,
      },
    }),
    ExerciseService.getAvailableExercises(member.branchId),
    prisma.workoutSession.findFirst({
      where: { memberId: member.id, status: 'STARTED' },
      include: { workoutPlan: true },
      orderBy: { startedAt: 'desc' },
    }),
  ]);

  const activePlan = plans.find((p) => p.status === 'ACTIVE') || null;
  const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));

  // Resolve day labels for historical sessions
  const dayIds = Array.from(
    new Set(recentSessions.map((s) => s.workoutDayId).filter((id): id is string => Boolean(id)))
  );
  const workoutDays =
    dayIds.length > 0
      ? await prisma.workoutDay.findMany({
          where: { id: { in: dayIds } },
          select: { id: true, name: true, dayNumber: true },
        })
      : [];
  const dayMap = new Map(workoutDays.map((d) => [d.id, d]));

  const assignedTrainer = member.trainerAssignments[0]?.trainer || activePlan?.trainer || null;

  return (
    <div className="p-4 md:p-8 space-y-10 pb-24 md:pb-8">
      <header className="border-b border-zinc-800/50 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-100">
            Training &amp; Workouts
          </h1>
          <p className="text-sm text-zinc-400 mt-2">
            Your assigned workout plans, prescribed exercises, and session history.
          </p>
        </div>
        {assignedTrainer && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">
            <UserCheck className="h-4 w-4 text-emerald-500" />
            <span>
              Coach:{' '}
              <strong className="text-zinc-100">
                {assignedTrainer.staff.firstName} {assignedTrainer.staff.lastName}
              </strong>
            </span>
          </div>
        )}
      </header>

      {/* Active In-Progress Session Banner */}
      {activeStartedSession && (
        <Card className="border-amber-500/40 bg-gradient-to-r from-amber-500/15 to-zinc-900">
          <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                In Progress
              </span>
              <h3 className="text-lg font-bold text-zinc-100 mt-2">
                {activeStartedSession.workoutPlan?.name || 'Workout Session'}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Started at{' '}
                {new Date(activeStartedSession.startedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <Link href={`/member/workouts/${activeStartedSession.id}`}>
              <Button className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold">
                <Play className="h-4 w-4 mr-2 fill-current" /> Resume Session
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Current Active Workout Plan */}
      <section>
        <h2 className="text-xl font-semibold text-zinc-100 mb-4 flex items-center">
          <Dumbbell className="w-5 h-5 mr-2 text-amber-500" /> Current Plan
        </h2>
        {activePlan ? (
          <div className="space-y-6">
            <div className="p-6 bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/80 rounded-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6 pb-4 border-b border-zinc-800/60">
                <div>
                  <h3 className="text-xl font-bold text-zinc-100">{activePlan.name}</h3>
                  <p className="text-sm text-zinc-400 mt-1">
                    {activePlan.description || 'Your active training regimen.'}
                  </p>
                </div>
                {activePlan.goal && (
                  <span className="text-xs font-medium px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 self-start sm:self-center">
                    Goal: {activePlan.goal}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activePlan.days.map((day) => (
                  <Card
                    key={day.id}
                    className="bg-zinc-900/50 border-zinc-800/60 hover:border-amber-500/30 transition-colors flex flex-col justify-between"
                  >
                    <CardHeader className="pb-3 border-b border-zinc-800/50">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold text-amber-500 uppercase tracking-wider mb-1">
                            Day {day.dayNumber}
                          </div>
                          <CardTitle className="text-lg text-zinc-100">{day.name}</CardTitle>
                          {day.notes && (
                            <p className="text-xs text-zinc-400 mt-1">{day.notes}</p>
                          )}
                        </div>
                        {activeStartedSession ? (
                          <Link href={`/member/workouts/${activeStartedSession.id}`}>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                            >
                              Resume
                            </Button>
                          </Link>
                        ) : (
                          <form
                            action={async () => {
                              'use server';
                              const s = await startSessionAction(member.id, day.id);
                              redirect(`/member/workouts/${s.id}`);
                            }}
                          >
                            <Button
                              type="submit"
                              size="sm"
                              className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold rounded-full"
                            >
                              <Play className="h-3.5 w-3.5 mr-1 fill-current" /> Start
                            </Button>
                          </form>
                        )}
                      </div>
                    </CardHeader>

                    <CardContent className="pt-4 space-y-2.5">
                      {day.exercises.length > 0 ? (
                        day.exercises.map((item, idx) => {
                          const ex = exerciseMap.get(item.exerciseId);
                          return (
                            <div
                              key={item.id}
                              className="rounded-xl bg-zinc-950/70 border border-zinc-800/70 p-3 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-sm text-zinc-100">
                                  {idx + 1}. {ex?.name || 'Exercise'}
                                </span>
                                <span className="text-xs font-mono text-amber-400">
                                  {item.sets ?? 3} ×{' '}
                                  {item.targetDurationSeconds
                                    ? `${item.targetDurationSeconds}s`
                                    : `${item.reps ?? 10} reps`}
                                  {item.targetWeight ? ` @ ${Number(item.targetWeight)}kg` : ''}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                                {ex?.muscleGroups && ex.muscleGroups.length > 0 && (
                                  <span>{ex.muscleGroups.join(', ')}</span>
                                )}
                                {item.restSeconds !== null && (
                                  <span className="inline-flex items-center">
                                    • <Clock className="h-3 w-3 mx-0.5" /> {item.restSeconds}s rest
                                  </span>
                                )}
                                {item.tempo && <span>• Tempo {item.tempo}</span>}
                              </div>
                              {item.notes && (
                                <p className="text-xs text-zinc-400 pt-1">{item.notes}</p>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-zinc-500 py-4 text-center">
                          No exercises added to this day yet.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <Card className="border-zinc-800/50 border-dashed bg-zinc-900/20 shadow-none">
            <CardContent className="p-12 text-center flex flex-col items-center justify-center">
              <Dumbbell className="h-10 w-10 text-zinc-700 mb-4" />
              <p className="text-zinc-300 font-medium">No active workout plan.</p>
              <p className="text-sm text-zinc-500 mt-1">
                Your gym manager or trainer will assign a personalized workout plan soon.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Exercise Library Reference */}
      {exercises.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold text-zinc-100 mb-4 flex items-center">
            <Activity className="w-5 h-5 mr-2 text-amber-500" /> Gym Exercise Library
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {exercises.slice(0, 12).map((ex) => (
              <Card key={ex.id} className="bg-zinc-900/40 border-zinc-800/60">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-zinc-100">{ex.name}</h3>
                    {ex.difficulty && (
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
                        {ex.difficulty}
                      </span>
                    )}
                  </div>
                  {ex.muscleGroups.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ex.muscleGroups.map((m) => (
                        <span
                          key={m}
                          className="text-[10px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  )}
                  {ex.instructions && (
                    <p className="text-xs text-zinc-400 line-clamp-2">{ex.instructions}</p>
                  )}
                  {ex.videoUrl && (
                    <a
                      href={ex.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-xs text-amber-400 hover:underline pt-1"
                    >
                      Watch Form Guide <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Recent Workout Sessions */}
      <section>
        <h2 className="text-xl font-semibold text-zinc-100 mb-4 flex items-center">
          <CalendarDays className="w-5 h-5 mr-2 text-zinc-400" /> Recent History
        </h2>
        {recentSessions.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentSessions.map((ws) => {
              const day = ws.workoutDayId ? dayMap.get(ws.workoutDayId) : undefined;
              return (
                <Link href={`/member/workouts/${ws.id}`} key={ws.id} className="block">
                  <Card className="bg-zinc-900/50 border-zinc-800/50 hover:border-zinc-700 transition-colors h-full">
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-2 gap-2">
                        <div>
                          <div className="font-semibold text-zinc-200">
                            {ws.workoutPlan?.name || 'Workout'}
                            {day ? ` • ${day.name}` : ''}
                          </div>
                          <div className="text-xs text-zinc-500 mt-1">
                            {new Date(ws.startedAt).toLocaleDateString(undefined, {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${
                            ws.status === 'COMPLETED'
                              ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                              : ws.status === 'ABANDONED'
                                ? 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                                : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                          }`}
                        >
                          {ws.status}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-400 mt-4 flex items-center gap-2">
                        <Activity className="w-3 h-3" /> {ws.sessionExercises.length} exercises logged
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center bg-zinc-900/20 border border-zinc-800/50 rounded-xl">
            <p className="text-zinc-500 text-sm">No recent workouts found.</p>
          </div>
        )}
      </section>
    </div>
  );
}
