import { requireRole } from '@/lib/auth/utils';
import { Role } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dumbbell,
  Activity,
  Calendar,
  ArrowRight,
  ShieldCheck,
  Target,
  TrendingUp,
  Megaphone,
  UserCheck,
  Play,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FitnessGoalService } from '@/lib/services/fitness-goal.service';
import { WorkoutPlanService } from '@/lib/services/workout-plan.service';
import { MeasurementService } from '@/lib/services/measurement.service';
import { AttendanceStreakService } from '@/lib/services/attendance-streak.service';
import { ExerciseService } from '@/lib/services/exercise.service';
import { startSessionAction } from '@/app/actions/fitness.actions';
import { StreakStrip } from '@/components/member/streak-strip';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function MemberDashboard() {
  const user = await requireRole(Role.MEMBER);

  const profile = await prisma.memberProfile.findUnique({
    where: { userId: user.id },
    include: {
      branch: true,
      memberships: {
        where: { status: { in: ['ACTIVE', 'FROZEN', 'PENDING_PAYMENT'] } },
        orderBy: { endDate: 'desc' },
        take: 3,
      },
      linkedMemberships: {
        where: { status: { in: ['ACTIVE', 'FROZEN', 'PENDING_PAYMENT'] } },
        orderBy: { endDate: 'desc' },
        take: 3,
      },
      trainerAssignments: {
        where: { status: 'ACTIVE' },
        include: { trainer: { include: { staff: true } } },
        orderBy: { assignedAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!profile) {
    return (
      <div className="p-8 text-center min-h-[50vh] flex flex-col items-center justify-center space-y-2">
        <p className="text-zinc-200 font-medium text-lg">Member profile not linked yet.</p>
        <p className="text-zinc-500 text-sm">
          Please ask the gym front desk to complete your member enrollment.
        </p>
      </div>
    );
  }

  const allCurrentMemberships = [...profile.memberships, ...(profile.linkedMemberships || [])];
  const activeMembership =
    allCurrentMemberships.find((m) => m.status === 'ACTIVE') ||
    allCurrentMemberships[0] ||
    null;

  const daysRemaining =
    activeMembership && activeMembership.status === 'ACTIVE'
      ? Math.max(
          0,
          Math.ceil(
            (new Date(activeMembership.endDate).getTime() - new Date().getTime()) /
              (1000 * 60 * 60 * 24)
          )
        )
      : 0;

  const [
    goals,
    plans,
    latestMeasurement,
    streak,
    completedWorkoutsCount,
    activeStartedSession,
    recentNotifications,
    availableExercises,
  ] = await Promise.all([
    FitnessGoalService.getMemberGoals(profile.id),
    WorkoutPlanService.getMemberPlans(profile.id),
    MeasurementService.getLatestMeasurement(profile.id),
    AttendanceStreakService.getMemberStreakSummary(profile.id, profile.branchId),
    prisma.workoutSession.count({
      where: { memberId: profile.id, status: 'COMPLETED' },
    }),
    prisma.workoutSession.findFirst({
      where: { memberId: profile.id, status: 'STARTED' },
      include: { workoutPlan: true },
      orderBy: { startedAt: 'desc' },
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 3,
    }),
    ExerciseService.getAvailableExercises(profile.branchId),
  ]);

  const goal = goals.find((g) => g.status === 'ACTIVE') || null;
  const activePlan = plans.find((p) => p.status === 'ACTIVE') || null;
  const todayWorkout = activePlan?.days?.[0] || null;
  const exerciseMap = new Map(availableExercises.map((ex) => [ex.id, ex.name]));
  const assignedTrainer = profile.trainerAssignments[0]?.trainer || null;
  const unreadBroadcasts = recentNotifications.filter((n) => !n.isRead);

  return (
    <div className="p-4 md:p-8 space-y-8 pb-24 md:pb-8">
      {/* Hero / Greeting */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-800/50 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400 mb-2">
            <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
              #{profile.memberNumber}
            </span>
            <span>•</span>
            <span>{profile.branch.name}</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-zinc-100">
            Welcome back,{' '}
            <span className="text-amber-500">{profile.firstName || user.name}</span>!
          </h1>
          <p className="text-sm text-zinc-400 mt-2">
            {activeMembership?.status === 'ACTIVE'
              ? streak.checkedInToday
                ? 'Checked in today — keep crushing your session!'
                : 'Ready to crush your goals today? Check in at the desk when you arrive.'
              : activeMembership?.status === 'FROZEN'
                ? 'Your membership is currently frozen.'
                : activeMembership?.status === 'PENDING_PAYMENT'
                  ? 'Your membership payment is pending approval.'
                  : 'Your membership is currently inactive.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {activeMembership?.status === 'ACTIVE' ? (
            <span className="flex items-center text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
              <ShieldCheck className="h-4 w-4 mr-1.5" />
              Active Plan ({daysRemaining} days left)
            </span>
          ) : activeMembership?.status === 'FROZEN' ? (
            <span className="flex items-center text-amber-400 bg-amber-500/10 px-3 py-1.5 rounded-full border border-amber-500/20">
              <ShieldCheck className="h-4 w-4 mr-1.5" />
              Plan Frozen
            </span>
          ) : (
            <span className="flex items-center text-red-500 bg-red-500/10 px-3 py-1.5 rounded-full border border-red-500/20">
              <ShieldCheck className="h-4 w-4 mr-1.5" />
              {activeMembership ? activeMembership.status.replace('_', ' ') : 'No Active Plan'}
            </span>
          )}
        </div>
      </div>

      {/* Latest Gym Broadcasts / Alerts */}
      {recentNotifications.length > 0 && (
        <section className="rounded-2xl border border-amber-500/25 bg-gradient-to-r from-amber-500/10 via-zinc-900/70 to-zinc-900/50 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <Megaphone className="h-4 w-4" />
              <span>
                Latest Updates &amp; Broadcasts
                {unreadBroadcasts.length > 0 && ` (${unreadBroadcasts.length} unread)`}
              </span>
            </div>
            <Link
              href="/member/notifications"
              className="text-xs font-medium text-amber-400 hover:text-amber-300 flex items-center gap-1"
            >
              View All <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid gap-2.5 md:grid-cols-3">
            {recentNotifications.map((item) => (
              <Link
                key={item.id}
                href={item.actionUrl || '/member/notifications'}
                className={`block rounded-xl border p-3 transition-colors ${
                  item.isRead
                    ? 'bg-zinc-950/50 border-zinc-800/70 opacity-80 hover:border-zinc-700'
                    : 'bg-zinc-950/90 border-amber-500/30 hover:border-amber-500/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-100 truncate">{item.title}</span>
                  {!item.isRead && (
                    <span className="h-2 w-2 rounded-full bg-amber-500 flex-shrink-0" />
                  )}
                </div>
                <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{item.message}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Main Action Area */}
      <div className="grid gap-6 md:grid-cols-12">
        {/* Today's Workout CTA */}
        <Card className="md:col-span-8 border-zinc-800/80 bg-gradient-to-br from-zinc-900 to-zinc-950 overflow-hidden relative">
          <div className="absolute top-0 right-0 p-8 opacity-5">
            <Dumbbell className="w-48 h-48" />
          </div>
          <CardHeader className="relative z-10 pb-2">
            <CardTitle className="text-sm font-medium text-amber-500 uppercase tracking-wider">
              Today&apos;s Training
            </CardTitle>
          </CardHeader>
          <CardContent className="relative z-10">
            {activeStartedSession ? (
              <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center justify-between mt-2">
                <div>
                  <span className="inline-flex items-center text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 mb-2">
                    Session In Progress
                  </span>
                  <h3 className="text-2xl font-bold text-zinc-100">
                    {activeStartedSession.workoutPlan?.name || 'Active Workout'}
                  </h3>
                  <p className="text-sm text-zinc-400 mt-1">
                    Started at{' '}
                    {new Date(activeStartedSession.startedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <Link href={`/member/workouts/${activeStartedSession.id}`}>
                  <Button
                    size="lg"
                    className="bg-amber-600 text-zinc-950 hover:bg-amber-500 font-bold w-full sm:w-auto h-14 px-8 rounded-full shadow-[0_0_20px_rgba(217,119,6,0.3)]"
                  >
                    <Play className="mr-2 h-5 w-5 fill-current" /> Resume Workout
                  </Button>
                </Link>
              </div>
            ) : todayWorkout ? (
              <div className="space-y-4 mt-2">
                <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center justify-between">
                  <div>
                    <h3 className="text-2xl font-bold text-zinc-100">
                      {todayWorkout.name || `Day ${todayWorkout.dayNumber}`}
                    </h3>
                    <p className="text-sm text-zinc-400 mt-1">
                      {activePlan?.name} • {todayWorkout.exercises?.length || 0} exercises
                      {activePlan?.trainer?.staff
                        ? ` • Coach ${activePlan.trainer.staff.firstName}`
                        : ''}
                    </p>
                  </div>
                  <form
                    action={async () => {
                      'use server';
                      const s = await startSessionAction(profile.id, todayWorkout.id);
                      redirect(`/member/workouts/${s.id}`);
                    }}
                  >
                    <Button
                      type="submit"
                      size="lg"
                      className="bg-amber-600 text-zinc-950 hover:bg-amber-500 font-bold w-full sm:w-auto h-14 px-8 rounded-full shadow-[0_0_20px_rgba(217,119,6,0.3)] hover:shadow-[0_0_30px_rgba(217,119,6,0.5)] transition-all"
                    >
                      Start Workout <ArrowRight className="ml-2 h-5 w-5" />
                    </Button>
                  </form>
                </div>

                {todayWorkout.exercises && todayWorkout.exercises.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-zinc-800/60">
                    {todayWorkout.exercises.slice(0, 4).map((ex) => (
                      <span
                        key={ex.id}
                        className="text-xs px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300"
                      >
                        {exerciseMap.get(ex.exerciseId) || 'Exercise'} ({ex.sets ?? 3}×
                        {ex.reps ?? 10})
                      </span>
                    ))}
                    {todayWorkout.exercises.length > 4 && (
                      <Link
                        href="/member/workouts"
                        className="text-xs px-2.5 py-1 rounded-lg text-amber-400 hover:underline"
                      >
                        +{todayWorkout.exercises.length - 4} more
                      </Link>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-2">
                <h3 className="text-2xl font-bold text-zinc-300">No Active Plan Assigned</h3>
                <p className="text-sm text-zinc-500 mt-1">
                  Once your gym manager or trainer assigns a workout plan, it will appear right here.
                </p>
                <Link href="/member/workouts">
                  <Button
                    variant="outline"
                    className="mt-6 border-zinc-700 text-zinc-300 hover:text-amber-500 hover:border-amber-500/50"
                  >
                    Browse Workouts &amp; Exercises
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Goal & Coach Summary */}
        <Card className="md:col-span-4 border-zinc-800/80 bg-zinc-900/50 flex flex-col justify-between">
          <div>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-zinc-400 uppercase tracking-wider">
                Current Goal
              </CardTitle>
            </CardHeader>
            <CardContent>
              {goal ? (
                <div className="mt-2">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2.5 bg-amber-500/10 rounded-lg">
                      <Target className="h-5 w-5 text-amber-500" />
                    </div>
                    <h3 className="text-lg font-semibold text-zinc-100">{goal.title}</h3>
                  </div>
                  {goal.targetValue ? (
                    <div className="mt-3">
                      <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
                        <span>
                          Target: {Number(goal.targetValue)} {goal.targetUnit}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 mt-2">
                      {goal.description || 'Keep pushing towards your goal.'}
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-2 flex flex-col items-center justify-center text-center py-4">
                  <Target className="h-8 w-8 text-zinc-700 mb-2" />
                  <p className="text-sm text-zinc-500">No active goal set.</p>
                  <Link
                    href="/member/progress"
                    className="text-xs text-amber-400 hover:underline mt-2"
                  >
                    Set a goal →
                  </Link>
                </div>
              )}
            </CardContent>
          </div>

          {assignedTrainer && (
            <div className="px-6 py-3 border-t border-zinc-800/70 flex items-center gap-2.5 text-xs text-zinc-400">
              <UserCheck className="h-4 w-4 text-emerald-500 flex-shrink-0" />
              <span>
                Coach:{' '}
                <strong className="text-zinc-200">
                  {assignedTrainer.staff.firstName} {assignedTrainer.staff.lastName}
                </strong>
              </span>
            </div>
          )}
        </Card>
      </div>

      {/* Mini KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/member/attendance" className="block group">
          <Card className="border-zinc-800/60 bg-zinc-900/30 hover:bg-zinc-800/50 hover:border-amber-500/30 transition-all h-full">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-zinc-400 group-hover:text-zinc-300">
                Active Streak
              </CardTitle>
              <Activity className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-zinc-100">
                {streak.currentStreak}{' '}
                <span className="text-sm font-normal text-zinc-500">
                  {streak.currentStreak === 1 ? 'Day' : 'Days'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                Best: {streak.longestStreak} days • {streak.visitsThisMonth} this month
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/member/progress" className="block group">
          <Card className="border-zinc-800/60 bg-zinc-900/30 hover:bg-zinc-800/50 hover:border-amber-500/30 transition-all h-full">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-zinc-400 group-hover:text-zinc-300">
                Latest Weight
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-zinc-100">
                {latestMeasurement?.weight ? `${Number(latestMeasurement.weight)}` : '--'}
                <span className="text-sm font-normal text-zinc-500 ml-1">
                  {latestMeasurement?.weightUnit || 'kg'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                {latestMeasurement
                  ? new Date(latestMeasurement.recordedAt).toLocaleDateString()
                  : 'No logs yet'}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/member/membership" className="block group">
          <Card className="border-zinc-800/60 bg-zinc-900/30 hover:bg-zinc-800/50 hover:border-amber-500/30 transition-all h-full">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-zinc-400 group-hover:text-zinc-300">
                Membership
              </CardTitle>
              <Calendar className="h-4 w-4 text-zinc-400 group-hover:text-amber-500 transition-colors" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold text-zinc-100 truncate">
                {activeMembership?.planNameSnapshot || 'None'}
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                {activeMembership ? activeMembership.status.replace('_', ' ') : 'Enroll at desk'}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/member/workouts" className="block group">
          <Card className="border-zinc-800/60 bg-zinc-900/30 hover:bg-zinc-800/50 hover:border-amber-500/30 transition-all h-full">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-zinc-400 group-hover:text-zinc-300">
                Completed Workouts
              </CardTitle>
              <Dumbbell className="h-4 w-4 text-zinc-400 group-hover:text-amber-500 transition-colors" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-zinc-100">{completedWorkoutsCount}</div>
              <p className="text-[11px] text-zinc-500 mt-1">All-time logged sessions</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Attendance Streak Strip */}
      <StreakStrip
        currentStreak={streak.currentStreak}
        longestStreak={streak.longestStreak}
        checkedInToday={streak.checkedInToday}
        recentDays={streak.recentDays}
      />
    </div>
  );
}
