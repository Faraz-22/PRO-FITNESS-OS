import { auth } from '@/lib/auth/auth';
import prisma from '@/lib/db/prisma';
import { redirect } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { TrainingQueryService } from '@/lib/services/training-query.service';
import { Badge } from '@/components/ui/badge';
import { Users, ClipboardList, Dumbbell } from 'lucide-react';
import {
  CreateExerciseModal,
  CreateWorkoutPlanModal,
  PromoteTrainerControl,
} from '@/components/staff/training-manager';

export const dynamic = 'force-dynamic';

export default async function TrainingPage() {
  const session = await auth();
  if (!session?.user) redirect('/auth/login');

  const staff = await prisma.staffProfile.findUnique({ where: { userId: session.user.id } });
  const isAdminRole = session.user.role === 'SUPER_ADMIN' || session.user.role === 'ADMIN';

  if (!staff && !isAdminRole) {
    return <div>Unauthorized</div>;
  }

  let branchId = staff?.branchId;
  if (!branchId && isAdminRole) {
    const mainBranch =
      (await prisma.branch.findUnique({ where: { code: 'MAIN' } })) ||
      (await prisma.branch.findFirst({ where: { isActive: true } }));
    branchId = mainBranch?.id;
  }

  const [trainer, workspace] = await Promise.all([
    staff ? TrainingQueryService.getTrainerProfile(staff.id) : Promise.resolve(null),
    TrainingQueryService.getBranchTrainingWorkspace(branchId),
  ]);

  const activePlansCount = workspace.plans.filter((p) => p.status === 'ACTIVE').length;

  const trainerOptions = workspace.trainers.map((t) => ({
    id: t.id,
    staffId: t.staffId,
    name: `${t.staff.firstName} ${t.staff.lastName}`.trim(),
    specializations: t.specializations,
  }));

  const memberOptions = workspace.members.map((m) => ({
    id: m.id,
    memberNumber: m.memberNumber,
    name: `${m.firstName} ${m.lastName}`.trim(),
  }));

  const exerciseOptions = workspace.exercises.map((ex) => ({
    id: ex.id,
    name: ex.name,
    muscleGroups: ex.muscleGroups,
    equipment: ex.equipment,
    difficulty: ex.difficulty,
    instructions: ex.instructions,
    ownershipType: ex.ownershipType,
  }));

  const staffCandidates = workspace.staffList.map((s) => ({
    id: s.id,
    name: `${s.firstName} ${s.lastName}`.trim(),
    role: s.user.role,
    hasTrainerProfile: Boolean(s.trainerProfile),
  }));

  const canManageTeam = ['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(session.user.role);

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Training &amp; Exercise Hub
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Assign coaches, build workout plans, and manage exercises synced to the Member Portal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CreateExerciseModal />
          <CreateWorkoutPlanModal
            members={memberOptions}
            trainers={trainerOptions}
            exercises={exerciseOptions}
            defaultTrainerId={trainer?.id}
          />
        </div>
      </div>

      {canManageTeam && <PromoteTrainerControl staffMembers={staffCandidates} />}

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Branch Members
            </CardTitle>
            <div className="p-2 bg-primary/10 rounded-md">
              <Users className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">
              {workspace.members.length}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Workout Plans
            </CardTitle>
            <div className="p-2 bg-secondary rounded-md border border-border">
              <ClipboardList className="h-4 w-4 text-secondary-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">{activePlansCount}</div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Exercise Library
            </CardTitle>
            <div className="p-2 bg-primary/10 rounded-md">
              <Dumbbell className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">
              {workspace.exercises.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Member Training Roster */}
      <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-sm overflow-hidden">
        <CardHeader>
          <CardTitle className="text-lg font-medium text-foreground">
            Member Training Roster
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground font-medium pl-6">Member</TableHead>
                <TableHead className="text-muted-foreground font-medium">Assigned Coach</TableHead>
                <TableHead className="text-muted-foreground font-medium">Active Plan</TableHead>
                <TableHead className="text-muted-foreground font-medium pr-6 text-right">
                  Manage
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workspace.members.map((member) => {
                const assignedTrainer = member.trainerAssignments[0]?.trainer;
                const activePlan = member.workoutPlans[0];
                return (
                  <TableRow
                    key={member.id}
                    className="border-border hover:bg-secondary/30 transition-colors"
                  >
                    <TableCell className="font-medium text-foreground pl-6">
                      <div>
                        {member.firstName} {member.lastName}
                      </div>
                      <div className="text-xs font-mono text-muted-foreground">
                        #{member.memberNumber}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {assignedTrainer
                        ? `${assignedTrainer.staff.firstName} ${assignedTrainer.staff.lastName}`
                        : 'Unassigned'}
                    </TableCell>
                    <TableCell>
                      {activePlan ? (
                        <Badge
                          variant="outline"
                          className="bg-success/10 text-success border-success/20 font-medium"
                        >
                          {activePlan.name}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">No active plan</span>
                      )}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <Link href={`/staff/members/${member.id}/fitness`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-primary border-primary/30 hover:bg-primary/10"
                        >
                          Training &amp; Plans
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
              {workspace.members.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-12 text-sm">
                    No members found in this branch.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Exercise Library Table */}
      <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-sm overflow-hidden">
        <CardHeader>
          <CardTitle className="text-lg font-medium text-foreground">
            Exercise Library ({workspace.exercises.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="pl-6">Exercise</TableHead>
                <TableHead>Muscle Groups</TableHead>
                <TableHead>Equipment</TableHead>
                <TableHead>Difficulty</TableHead>
                <TableHead className="pr-6 text-right">Scope</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workspace.exercises.map((ex) => (
                <TableRow key={ex.id} className="border-border hover:bg-secondary/30">
                  <TableCell className="pl-6 font-medium text-foreground">{ex.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {ex.muscleGroups.join(', ') || 'General'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {ex.equipment.join(', ') || 'Bodyweight'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {ex.difficulty || 'Standard'}
                  </TableCell>
                  <TableCell className="pr-6 text-right">
                    <Badge variant="outline" className="text-[10px]">
                      {ex.ownershipType}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {workspace.exercises.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-10 text-sm">
                    No exercises yet. Click &ldquo;Add Exercise&rdquo; above to build your library.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
