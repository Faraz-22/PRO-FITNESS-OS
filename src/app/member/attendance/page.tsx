import { requireRole } from '@/lib/auth/utils';
import { Role } from '@prisma/client';
import prisma from '@/lib/db/prisma';
import { notFound } from 'next/navigation';
import { CalendarCheck, Clock, MapPin, Activity, Flame, Trophy, ShieldAlert } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { AttendanceStreakService } from '@/lib/services/attendance-streak.service';
import { StreakStrip } from '@/components/member/streak-strip';

export const dynamic = 'force-dynamic';

export default async function MemberAttendancePage() {
  const session = await requireRole(Role.MEMBER);

  const member = await prisma.memberProfile.findUnique({
    where: { userId: session.id },
    include: { branch: true },
  });

  if (!member) return notFound();

  const [attendances, streak] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { memberId: member.id },
      orderBy: { checkInTime: 'desc' },
      take: 60,
    }),
    AttendanceStreakService.getMemberStreakSummary(member.id, member.branchId),
  ]);

  const timezone = streak.timezone;

  return (
    <div className="p-4 md:p-8 space-y-8 pb-24 md:pb-8">
      <header className="border-b border-zinc-800/50 pb-6">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-zinc-100">
          Attendance &amp; Streak
        </h1>
        <p className="text-sm text-zinc-400 mt-2">
          Track your gym check-ins, daily consistency, and active streak at {member.branch.name}.
        </p>
      </header>

      {/* Streak & Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/80">
          <CardContent className="p-5">
            <div className="flex items-center space-x-2 text-amber-500 mb-2">
              <Flame className="h-5 w-5" />
              <h3 className="font-semibold text-xs uppercase tracking-wider">Current Streak</h3>
            </div>
            <div className="text-3xl font-bold text-zinc-100">
              {streak.currentStreak}{' '}
              <span className="text-sm text-zinc-500 font-normal">
                {streak.currentStreak === 1 ? 'day' : 'days'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/80">
          <CardContent className="p-5">
            <div className="flex items-center space-x-2 text-emerald-500 mb-2">
              <Trophy className="h-5 w-5" />
              <h3 className="font-semibold text-xs uppercase tracking-wider">Longest Streak</h3>
            </div>
            <div className="text-3xl font-bold text-zinc-100">
              {streak.longestStreak}{' '}
              <span className="text-sm text-zinc-500 font-normal">days</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/80">
          <CardContent className="p-5">
            <div className="flex items-center space-x-2 text-sky-400 mb-2">
              <CalendarCheck className="h-5 w-5" />
              <h3 className="font-semibold text-xs uppercase tracking-wider">This Month</h3>
            </div>
            <div className="text-3xl font-bold text-zinc-100">
              {streak.visitsThisMonth}{' '}
              <span className="text-sm text-zinc-500 font-normal">days</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/80">
          <CardContent className="p-5">
            <div className="flex items-center space-x-2 text-zinc-300 mb-2">
              <Activity className="h-5 w-5" />
              <h3 className="font-semibold text-xs uppercase tracking-wider">Total Visits</h3>
            </div>
            <div className="text-3xl font-bold text-zinc-100">
              {streak.totalVisits}{' '}
              <span className="text-sm text-zinc-500 font-normal">days</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <StreakStrip
        currentStreak={streak.currentStreak}
        longestStreak={streak.longestStreak}
        checkedInToday={streak.checkedInToday}
        recentDays={streak.recentDays}
      />

      <section>
        <h2 className="text-xl font-semibold text-zinc-100 mb-4 flex items-center">
          <CalendarCheck className="w-5 h-5 mr-2 text-zinc-400" /> Check-in History
        </h2>

        {attendances.length > 0 ? (
          <div className="space-y-3">
            {attendances.map((record) => {
              const isAllowed = record.accessDecision === 'ALLOWED';
              return (
                <Card
                  key={record.id}
                  className="bg-zinc-900/40 border-zinc-800/50 hover:bg-zinc-900/60 transition-colors"
                >
                  <CardContent className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center space-x-4">
                      <div
                        className={`h-10 w-10 rounded-full flex items-center justify-center border ${
                          isAllowed
                            ? 'bg-emerald-500/10 border-emerald-500/20'
                            : 'bg-red-500/10 border-red-500/20'
                        }`}
                      >
                        {isAllowed ? (
                          <MapPin className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <ShieldAlert className="h-4 w-4 text-red-500" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-zinc-200">
                          {new Date(record.checkInTime).toLocaleDateString('en-IN', {
                            timeZone: timezone,
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })}
                        </p>
                        <div className="flex flex-wrap items-center text-xs text-zinc-500 mt-1 gap-x-2">
                          <span className="inline-flex items-center">
                            <Clock className="h-3 w-3 mr-1" />
                            In:{' '}
                            {new Date(record.checkInTime).toLocaleTimeString('en-IN', {
                              timeZone: timezone,
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {record.checkOutTime && (
                            <span>
                              • Out:{' '}
                              {new Date(record.checkOutTime).toLocaleTimeString('en-IN', {
                                timeZone: timezone,
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                          <span>• {record.method}</span>
                          {!isAllowed && record.denialReason && (
                            <span className="text-red-400">
                              • {record.denialReason.replace(/_/g, ' ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`text-xs font-medium px-2.5 py-1 rounded-full border flex-shrink-0 ${
                        isAllowed
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : 'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}
                    >
                      {isAllowed ? 'Granted' : 'Denied'}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="border-zinc-800/50 border-dashed bg-zinc-900/20 shadow-none rounded-2xl">
            <CardContent className="p-12 text-center flex flex-col items-center justify-center">
              <CalendarCheck className="h-10 w-10 text-zinc-700 mb-4" />
              <p className="text-zinc-300 font-medium text-lg">No attendance records found.</p>
              <p className="text-sm text-zinc-500 mt-1">
                Check in at the front desk or via the biometric scanner to start your streak.
              </p>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
