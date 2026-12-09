'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/toast';
import {
  addWorkoutDayAction,
  addWorkoutExerciseAction,
  assignTrainerToMemberAction,
  completeGoalAction,
  createExerciseAction,
  createWorkoutPlanAction,
  ensureTrainerProfileAction,
  removeWorkoutExerciseAction,
  staffCreateGoalAction,
  staffRecordMeasurementAction,
  updateWorkoutPlanStatusAction,
} from '@/app/actions/training.actions';
import { ExerciseOwnership, GoalType, WorkoutPlanStatus } from '@prisma/client';
import {
  CheckCircle2,
  Dumbbell,
  Loader2,
  PauseCircle,
  Play,
  Plus,
  Ruler,
  Target,
  Trash2,
  UserPlus,
} from 'lucide-react';

export interface ExerciseOption {
  id: string;
  name: string;
  muscleGroups: string[];
  equipment: string[];
  difficulty: string | null;
  instructions: string | null;
  ownershipType: string;
}

export interface TrainerOption {
  id: string;
  staffId: string;
  name: string;
  specializations: string[];
}

export interface MemberOption {
  id: string;
  memberNumber: string;
  name: string;
}

export interface PlanDayView {
  id: string;
  name: string;
  dayNumber: number;
  notes: string | null;
  exercises: Array<{
    id: string;
    exerciseId: string;
    exerciseName: string;
    sets: number | null;
    reps: number | null;
    targetWeight: number | null;
    restSeconds: number | null;
    notes: string | null;
  }>;
}

export interface WorkoutPlanView {
  id: string;
  name: string;
  description: string | null;
  goal: string | null;
  status: WorkoutPlanStatus;
  trainerName: string;
  days: PlanDayView[];
}

export function CreateExerciseModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [muscleGroups, setMuscleGroups] = useState('');
  const [equipment, setEquipment] = useState('');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [instructions, setInstructions] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [ownershipType, setOwnershipType] = useState<ExerciseOwnership>(ExerciseOwnership.BRANCH);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createExerciseAction({
        name,
        muscleGroups: muscleGroups
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        equipment: equipment
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        difficulty,
        instructions,
        videoUrl,
        ownershipType,
      });

      if (res.success) {
        toast.add({ title: `Exercise "${name}" added to library`, type: 'success' });
        setName('');
        setMuscleGroups('');
        setEquipment('');
        setInstructions('');
        setVideoUrl('');
        setOpen(false);
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to add exercise', type: 'error' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" className="border-border gap-1.5">
            <Plus className="h-4 w-4" />
            Add Exercise
          </Button>
        }
      />
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add Exercise to Library</DialogTitle>
          <DialogDescription>
            Exercises added here are immediately available for workout plans and visible in the member portal.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="ex-name">Exercise Name</Label>
            <Input
              id="ex-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Barbell Bench Press"
              required
              disabled={saving}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ex-muscles">Muscle Groups (comma-separated)</Label>
              <Input
                id="ex-muscles"
                value={muscleGroups}
                onChange={(e) => setMuscleGroups(e.target.value)}
                placeholder="Chest, Triceps"
                disabled={saving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ex-equip">Equipment</Label>
              <Input
                id="ex-equip"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                placeholder="Barbell, Bench"
                disabled={saving}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ex-diff">Difficulty</Label>
              <select
                id="ex-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ex-scope">Scope</Label>
              <select
                id="ex-scope"
                value={ownershipType}
                onChange={(e) => setOwnershipType(e.target.value as ExerciseOwnership)}
                className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm"
              >
                <option value={ExerciseOwnership.BRANCH}>This Branch</option>
                <option value={ExerciseOwnership.GLOBAL}>All Branches (Global)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ex-inst">Form Instructions</Label>
            <textarea
              id="ex-inst"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={3}
              placeholder="Keep shoulder blades retracted, lower bar to mid-chest..."
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ex-video">Form Video URL (optional)</Label>
            <Input
              id="ex-video"
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://..."
              disabled={saving}
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Exercise
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PromoteTrainerControl({
  staffMembers,
}: {
  staffMembers: Array<{ id: string; name: string; role: string; hasTrainerProfile: boolean }>;
}) {
  const router = useRouter();
  const candidates = staffMembers.filter((s) => !s.hasTrainerProfile);
  const [selectedStaffId, setSelectedStaffId] = useState(candidates[0]?.id || '');
  const [saving, setSaving] = useState(false);

  if (candidates.length === 0) return null;

  const handleEnable = async () => {
    if (!selectedStaffId) return;
    setSaving(true);
    try {
      const res = await ensureTrainerProfileAction(selectedStaffId);
      if (res.success) {
        toast.add({ title: 'Trainer profile enabled!', type: 'success' });
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to enable trainer profile', type: 'error' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-secondary/30 border border-border">
      <span className="text-xs font-medium text-muted-foreground">Enable staff as trainer:</span>
      <select
        value={selectedStaffId}
        onChange={(e) => setSelectedStaffId(e.target.value)}
        className="h-8 rounded-md border border-border bg-background px-2 text-xs"
      >
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} ({c.role})
          </option>
        ))}
      </select>
      <Button type="button" size="sm" variant="outline" disabled={saving} onClick={handleEnable} className="h-8 text-xs">
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Enable Trainer'}
      </Button>
    </div>
  );
}

export function AssignTrainerForm({
  memberId,
  trainers,
  currentTrainerId,
}: {
  memberId: string;
  trainers: TrainerOption[];
  currentTrainerId?: string;
}) {
  const router = useRouter();
  const [trainerId, setTrainerId] = useState(currentTrainerId || trainers[0]?.id || '');
  const [saving, setSaving] = useState(false);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trainerId) return;
    setSaving(true);
    try {
      const res = await assignTrainerToMemberAction({ memberId, trainerId });
      if (res.success) {
        toast.add({ title: 'Trainer assigned & member notified', type: 'success' });
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to assign trainer', type: 'error' });
      }
    } finally {
      setSaving(false);
    }
  };

  if (trainers.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No active trainers in this branch yet. Enable a trainer profile first.
      </p>
    );
  }

  return (
    <form onSubmit={handleAssign} className="flex flex-wrap items-center gap-2">
      <select
        value={trainerId}
        onChange={(e) => setTrainerId(e.target.value)}
        className="h-9 rounded-md border border-border bg-background px-3 text-sm min-w-[200px]"
      >
        {trainers.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <UserPlus className="h-4 w-4 mr-1.5" />}
        Assign Coach
      </Button>
    </form>
  );
}

interface DraftExerciseRow {
  exerciseId: string;
  sets: number;
  reps: number;
  targetWeight: string;
  restSeconds: number;
}

export function CreateWorkoutPlanModal({
  members,
  trainers,
  exercises,
  fixedMemberId,
  defaultTrainerId,
}: {
  members: MemberOption[];
  trainers: TrainerOption[];
  exercises: ExerciseOption[];
  fixedMemberId?: string;
  defaultTrainerId?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [memberId, setMemberId] = useState(fixedMemberId || members[0]?.id || '');
  const [trainerId, setTrainerId] = useState(defaultTrainerId || trainers[0]?.id || '');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [description, setDescription] = useState('');
  const [dayName, setDayName] = useState('Day 1 - Push / Upper');
  const [activateNow, setActivateNow] = useState(true);
  const [rows, setRows] = useState<DraftExerciseRow[]>(
    exercises[0]
      ? [{ exerciseId: exercises[0].id, sets: 3, reps: 10, targetWeight: '', restSeconds: 60 }]
      : []
  );

  const addRow = () => {
    if (exercises.length === 0) return;
    setRows((prev) => [
      ...prev,
      { exerciseId: exercises[0].id, sets: 3, reps: 10, targetWeight: '', restSeconds: 60 },
    ]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateRow = (index: number, patch: Partial<DraftExerciseRow>) => {
    setRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId || !trainerId) {
      toast.add({ title: 'Please select both a member and a trainer.', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await createWorkoutPlanAction({
        memberId: fixedMemberId || memberId,
        trainerId,
        name,
        goal,
        description,
        dayName,
        activateNow,
        exercises: rows.map((r) => ({
          exerciseId: r.exerciseId,
          exerciseType: 'STRENGTH',
          sets: Number(r.sets) || 3,
          reps: Number(r.reps) || 10,
          targetWeight: r.targetWeight ? Number(r.targetWeight) : null,
          restSeconds: Number(r.restSeconds) || 60,
        })),
      });

      if (res.success) {
        toast.add({
          title: activateNow
            ? 'Workout plan created, activated & synced to member portal!'
            : 'Workout plan saved as draft',
          type: 'success',
        });
        setName('');
        setGoal('');
        setDescription('');
        setOpen(false);
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to create workout plan', type: 'error' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5">
            <Dumbbell className="h-4 w-4" />
            Assign Workout Plan
          </Button>
        }
      />
      <DialogContent className="sm:max-w-[620px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create &amp; Assign Workout Plan</DialogTitle>
          <DialogDescription>
            Assigned plans immediately appear on the member&apos;s Workouts tab and send them a notification.
          </DialogDescription>
        </DialogHeader>

        {trainers.length === 0 ? (
          <div className="p-4 rounded-lg bg-warning/10 border border-warning/30 text-sm text-warning">
            No trainer profile exists in this branch yet. Use &ldquo;Enable Trainer&rdquo; first to promote a staff member or manager.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!fixedMemberId && (
                <div className="space-y-1.5">
                  <Label htmlFor="wp-member">Member</Label>
                  <select
                    id="wp-member"
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm"
                    required
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (#{m.memberNumber})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="wp-trainer">Trainer / Coach</Label>
                <select
                  id="wp-trainer"
                  value={trainerId}
                  onChange={(e) => setTrainerId(e.target.value)}
                  className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm"
                  required
                >
                  {trainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="wp-name">Plan Name</Label>
                <Input
                  id="wp-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., 4-Day Strength Split"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wp-goal">Goal</Label>
                <Input
                  id="wp-goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g., Hypertrophy & Fat Loss"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wp-desc">Coach Instructions / Notes</Label>
              <Input
                id="wp-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Focus on progressive overload each week..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wp-day">Day 1 Title</Label>
              <Input
                id="wp-day"
                value={dayName}
                onChange={(e) => setDayName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <Label>Day 1 Exercises</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addRow}
                  disabled={exercises.length === 0}
                  className="h-7 text-xs"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Exercise
                </Button>
              </div>

              {exercises.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Your exercise library is empty. Add exercises first (or create the plan and add exercises after).
                </p>
              ) : (
                <div className="space-y-2">
                  {rows.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center p-2 rounded-md bg-secondary/30 border border-border"
                    >
                      <div className="col-span-12 sm:col-span-5">
                        <select
                          value={row.exerciseId}
                          onChange={(e) => updateRow(idx, { exerciseId: e.target.value })}
                          className="w-full h-8 rounded border border-border bg-background px-2 text-xs"
                        >
                          {exercises.map((ex) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-3 sm:col-span-2">
                        <Input
                          type="number"
                          min={1}
                          value={row.sets}
                          onChange={(e) => updateRow(idx, { sets: Number(e.target.value) })}
                          placeholder="Sets"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-2">
                        <Input
                          type="number"
                          min={1}
                          value={row.reps}
                          onChange={(e) => updateRow(idx, { reps: Number(e.target.value) })}
                          placeholder="Reps"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <Input
                          type="number"
                          step="0.5"
                          value={row.targetWeight}
                          onChange={(e) => updateRow(idx, { targetWeight: e.target.value })}
                          placeholder="kg"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => removeRow(idx)}
                          className="h-8 w-8 text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={activateNow}
                onChange={(e) => setActivateNow(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Activate plan immediately &amp; notify member</span>
            </label>

            <DialogFooter>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Workout Plan
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function WorkoutPlanEditorCard({
  plan,
  exercises,
}: {
  plan: WorkoutPlanView;
  exercises: ExerciseOption[];
}) {
  const router = useRouter();
  const [newDayName, setNewDayName] = useState('');
  const [addingDay, setAddingDay] = useState(false);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [exerciseId, setExerciseId] = useState(exercises[0]?.id || '');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('10');
  const [weight, setWeight] = useState('');
  const [restSeconds, setRestSeconds] = useState('60');
  const [busyPlan, setBusyPlan] = useState(false);

  const handleStatusChange = async (status: WorkoutPlanStatus) => {
    setBusyPlan(true);
    try {
      const res = await updateWorkoutPlanStatusAction(plan.id, status);
      if (res.success) {
        toast.add({
          title: status === 'ACTIVE' ? 'Plan activated & member notified!' : `Plan marked ${status}`,
          type: 'success',
        });
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Could not update plan', type: 'error' });
      }
    } finally {
      setBusyPlan(false);
    }
  };

  const handleAddDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDayName.trim()) return;
    setAddingDay(true);
    try {
      const res = await addWorkoutDayAction({ workoutPlanId: plan.id, name: newDayName });
      if (res.success) {
        toast.add({ title: 'Workout day added', type: 'success' });
        setNewDayName('');
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to add day', type: 'error' });
      }
    } finally {
      setAddingDay(false);
    }
  };

  const handleAddExercise = async (e: React.FormEvent, dayId: string) => {
    e.preventDefault();
    if (!exerciseId) return;
    setBusyPlan(true);
    try {
      const res = await addWorkoutExerciseAction({
        workoutDayId: dayId,
        exerciseId,
        sets: Number(sets) || 3,
        reps: Number(reps) || 10,
        targetWeight: weight ? Number(weight) : null,
        restSeconds: Number(restSeconds) || 60,
      });
      if (res.success) {
        toast.add({ title: 'Exercise added & synced', type: 'success' });
        setSelectedDayId(null);
        setWeight('');
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to add exercise', type: 'error' });
      }
    } finally {
      setBusyPlan(false);
    }
  };

  const handleRemoveExercise = async (workoutExerciseId: string) => {
    setBusyPlan(true);
    try {
      const res = await removeWorkoutExerciseAction(workoutExerciseId);
      if (res.success) {
        toast.add({ title: 'Exercise removed', type: 'success' });
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to remove exercise', type: 'error' });
      }
    } finally {
      setBusyPlan(false);
    }
  };

  return (
    <Card className="border-border/50 bg-card/50 shadow-sm">
      <CardHeader className="pb-3 border-b border-border/50">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-lg">{plan.name}</CardTitle>
              <Badge
                variant="outline"
                className={
                  plan.status === 'ACTIVE'
                    ? 'bg-success/10 text-success border-success/20'
                    : 'bg-secondary text-secondary-foreground border-border'
                }
              >
                {plan.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Coach: {plan.trainerName}
              {plan.goal ? ` • Goal: ${plan.goal}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {plan.status !== 'ACTIVE' ? (
              <Button
                type="button"
                size="sm"
                disabled={busyPlan}
                onClick={() => handleStatusChange(WorkoutPlanStatus.ACTIVE)}
                className="h-8 text-xs"
              >
                <Play className="h-3.5 w-3.5 mr-1" /> Activate Plan
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busyPlan}
                onClick={() => handleStatusChange(WorkoutPlanStatus.PAUSED)}
                className="h-8 text-xs border-border"
              >
                <PauseCircle className="h-3.5 w-3.5 mr-1" /> Pause
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plan.days.map((day) => (
            <div
              key={day.id}
              className="rounded-lg border border-border bg-secondary/20 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-primary">
                    Day {day.dayNumber}
                  </span>
                  <h4 className="font-semibold text-sm text-foreground">{day.name}</h4>
                </div>
                {exercises.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedDayId(selectedDayId === day.id ? null : day.id)}
                    className="h-7 text-xs text-primary"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Exercise
                  </Button>
                )}
              </div>

              {selectedDayId === day.id && (
                <form
                  onSubmit={(e) => handleAddExercise(e, day.id)}
                  className="p-2.5 rounded-md bg-background border border-border space-y-2"
                >
                  <select
                    value={exerciseId}
                    onChange={(e) => setExerciseId(e.target.value)}
                    className="w-full h-8 rounded border border-border bg-background px-2 text-xs"
                  >
                    {exercises.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-4 gap-1.5">
                    <Input
                      type="number"
                      min={1}
                      value={sets}
                      onChange={(e) => setSets(e.target.value)}
                      placeholder="Sets"
                      className="h-8 text-xs"
                    />
                    <Input
                      type="number"
                      min={1}
                      value={reps}
                      onChange={(e) => setReps(e.target.value)}
                      placeholder="Reps"
                      className="h-8 text-xs"
                    />
                    <Input
                      type="number"
                      step="0.5"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      placeholder="kg"
                      className="h-8 text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={restSeconds}
                      onChange={(e) => setRestSeconds(e.target.value)}
                      placeholder="Rest s"
                      className="h-8 text-xs"
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={busyPlan} className="w-full h-7 text-xs">
                    Add to Day {day.dayNumber}
                  </Button>
                </form>
              )}

              <div className="space-y-1.5">
                {day.exercises.length > 0 ? (
                  day.exercises.map((ex, idx) => (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between gap-2 text-xs p-2 rounded bg-background/70 border border-border/60"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">
                          {idx + 1}. {ex.exerciseName}
                        </span>
                        <span className="text-muted-foreground ml-2 font-mono">
                          {ex.sets ?? 3}×{ex.reps ?? 10}
                          {ex.targetWeight ? ` @ ${ex.targetWeight}kg` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={busyPlan}
                        onClick={() => handleRemoveExercise(ex.id)}
                        className="text-muted-foreground hover:text-destructive p-1"
                        title="Remove exercise"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    No exercises on this day.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddDay} className="flex gap-2 pt-2 border-t border-border/50">
          <Input
            value={newDayName}
            onChange={(e) => setNewDayName(e.target.value)}
            placeholder={`Add Day ${plan.days.length + 1} (e.g., Pull / Back & Biceps)`}
            className="h-8 text-xs"
          />
          <Button type="submit" size="sm" variant="outline" disabled={addingDay} className="h-8 text-xs">
            <Plus className="h-3.5 w-3.5 mr-1" /> Add Day
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function StaffGoalAndMeasurementPanel({
  memberId,
  goals,
}: {
  memberId: string;
  goals: Array<{
    id: string;
    title: string;
    goalType: string;
    status: string;
    targetValue: number | null;
    targetUnit: string | null;
  }>;
}) {
  const router = useRouter();
  const [goalTitle, setGoalTitle] = useState('');
  const [goalType, setGoalType] = useState<GoalType>('GENERAL_FITNESS');
  const [targetValue, setTargetValue] = useState('');
  const [targetUnit, setTargetUnit] = useState('kg');
  const [savingGoal, setSavingGoal] = useState(false);

  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [waist, setWaist] = useState('');
  const [savingMeas, setSavingMeas] = useState(false);

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoal(true);
    try {
      const res = await staffCreateGoalAction(memberId, {
        title: goalTitle,
        goalType,
        targetValue: targetValue ? Number(targetValue) : null,
        targetUnit,
      });
      if (res.success) {
        toast.add({ title: 'Goal created & member notified', type: 'success' });
        setGoalTitle('');
        setTargetValue('');
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to add goal', type: 'error' });
      }
    } finally {
      setSavingGoal(false);
    }
  };

  const handleCompleteGoal = async (goalId: string) => {
    const res = await completeGoalAction(goalId);
    if (res.success) {
      toast.add({ title: 'Goal marked achieved', type: 'success' });
      router.refresh();
    } else {
      toast.add({ title: res.error || 'Failed to update goal', type: 'error' });
    }
  };

  const handleRecordMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMeas(true);
    try {
      const res = await staffRecordMeasurementAction(memberId, {
        weight: weight ? Number(weight) : null,
        weightUnit: 'KG',
        bodyFatPercentage: bodyFat ? Number(bodyFat) : null,
        waist: waist ? Number(waist) : null,
      });
      if (res.success) {
        toast.add({ title: 'Measurement recorded & synced', type: 'success' });
        setWeight('');
        setBodyFat('');
        setWaist('');
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to record measurement', type: 'error' });
      }
    } finally {
      setSavingMeas(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" /> Fitness Goals
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAddGoal} className="grid grid-cols-12 gap-2">
            <Input
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Goal title (e.g. Lose 5kg)"
              required
              className="col-span-12 sm:col-span-6 h-8 text-xs"
            />
            <select
              value={goalType}
              onChange={(e) => setGoalType(e.target.value as GoalType)}
              className="col-span-6 sm:col-span-3 h-8 rounded border border-border bg-background px-2 text-xs"
            >
              <option value="WEIGHT_LOSS">Weight Loss</option>
              <option value="MUSCLE_GAIN">Muscle Gain</option>
              <option value="STRENGTH">Strength</option>
              <option value="ENDURANCE">Endurance</option>
              <option value="GENERAL_FITNESS">General</option>
            </select>
            <Input
              type="number"
              step="0.1"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              placeholder="Target"
              className="col-span-3 sm:col-span-2 h-8 text-xs"
            />
            <Input
              value={targetUnit}
              onChange={(e) => setTargetUnit(e.target.value)}
              placeholder="kg"
              className="col-span-3 sm:col-span-1 h-8 text-xs px-1.5 text-center"
            />
            <Button type="submit" size="sm" disabled={savingGoal} className="col-span-12 h-8 text-xs">
              {savingGoal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Add Goal'}
            </Button>
          </form>

          <div className="space-y-2">
            {goals.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-md border border-border bg-secondary/20 text-xs"
              >
                <div>
                  <span className="font-medium text-foreground">{g.title}</span>
                  <span className="text-muted-foreground ml-2">
                    {g.targetValue ? `${g.targetValue} ${g.targetUnit || ''}` : g.goalType}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px]">
                    {g.status}
                  </Badge>
                  {g.status === 'ACTIVE' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleCompleteGoal(g.id)}
                      className="h-6 px-2 text-[10px] text-success"
                    >
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Done
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/50 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Ruler className="h-4 w-4 text-primary" /> Record Body Measurement
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRecordMeasurement} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Weight (kg)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="74.5"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Body Fat (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={bodyFat}
                  onChange={(e) => setBodyFat(e.target.value)}
                  placeholder="17.5"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Waist (cm)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={waist}
                  onChange={(e) => setWaist(e.target.value)}
                  placeholder="82"
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <Button type="submit" size="sm" disabled={savingMeas} className="w-full h-8 text-xs">
              {savingMeas && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              Save Measurement &amp; Sync
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
