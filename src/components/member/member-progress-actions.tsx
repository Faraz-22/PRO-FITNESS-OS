'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { CheckCircle2, Loader2, Plus, Ruler, Target } from 'lucide-react';
import { recordMeasurementAction } from '@/app/actions/fitness.actions';
import { completeGoalAction, memberCreateGoalAction } from '@/app/actions/training.actions';
import type { GoalType } from '@prisma/client';

const GOAL_TYPE_OPTIONS: { value: GoalType; label: string }[] = [
  { value: 'WEIGHT_LOSS', label: 'Weight Loss' },
  { value: 'MUSCLE_GAIN', label: 'Muscle Gain' },
  { value: 'STRENGTH', label: 'Strength' },
  { value: 'ENDURANCE', label: 'Endurance' },
  { value: 'BODY_RECOMPOSITION', label: 'Body Recomposition' },
  { value: 'FLEXIBILITY', label: 'Flexibility' },
  { value: 'GENERAL_FITNESS', label: 'General Fitness' },
  { value: 'CUSTOM', label: 'Custom' },
];

export function MemberProgressActions({ memberId }: { memberId: string }) {
  const router = useRouter();
  const [measurementOpen, setMeasurementOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [savingMeasurement, setSavingMeasurement] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);

  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [hips, setHips] = useState('');
  const [notes, setNotes] = useState('');

  const [goalTitle, setGoalTitle] = useState('');
  const [goalType, setGoalType] = useState<GoalType>('GENERAL_FITNESS');
  const [targetValue, setTargetValue] = useState('');
  const [targetUnit, setTargetUnit] = useState('kg');
  const [goalDescription, setGoalDescription] = useState('');

  const handleLogMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMeasurement(true);
    try {
      await recordMeasurementAction(memberId, null, {
        weight: weight ? Number(weight) : null,
        weightUnit: 'KG',
        bodyFatPercentage: bodyFat ? Number(bodyFat) : null,
        chest: chest ? Number(chest) : null,
        waist: waist ? Number(waist) : null,
        hips: hips ? Number(hips) : null,
        lengthUnit: 'CM',
        notes: notes.trim() || null,
      });

      toast.add({ title: 'Measurement logged!', type: 'success' });
      setWeight('');
      setBodyFat('');
      setChest('');
      setWaist('');
      setHips('');
      setNotes('');
      setMeasurementOpen(false);
      router.refresh();
    } catch (err) {
      const error = err as Error;
      toast.add({ title: error.message || 'Failed to log measurement', type: 'error' });
    } finally {
      setSavingMeasurement(false);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoal(true);
    try {
      const res = await memberCreateGoalAction({
        title: goalTitle,
        goalType,
        targetValue: targetValue ? Number(targetValue) : null,
        targetUnit: targetUnit.trim() || null,
        description: goalDescription.trim() || null,
      });
      if (res.success) {
        toast.add({ title: 'Fitness goal added!', type: 'success' });
        setGoalTitle('');
        setTargetValue('');
        setGoalDescription('');
        setGoalOpen(false);
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to create goal', type: 'error' });
      }
    } catch {
      toast.add({ title: 'Unexpected error occurred', type: 'error' });
    } finally {
      setSavingGoal(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Dialog open={measurementOpen} onOpenChange={setMeasurementOpen}>
        <DialogTrigger
          render={
            <Button className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold">
              <Ruler className="h-4 w-4 mr-1.5" />
              Log Measurement
            </Button>
          }
        />
        <DialogContent className="sm:max-w-[460px] bg-zinc-950 border-zinc-800 text-zinc-100">
          <DialogHeader>
            <DialogTitle>Log Body Measurements</DialogTitle>
            <DialogDescription className="text-zinc-400">
              Your trainer and gym manager can also view your measurement progress.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleLogMeasurement} className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="m-weight">Weight (kg)</Label>
                <Input
                  id="m-weight"
                  type="number"
                  step="0.1"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="72.5"
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-bf">Body Fat (%)</Label>
                <Input
                  id="m-bf"
                  type="number"
                  step="0.1"
                  value={bodyFat}
                  onChange={(e) => setBodyFat(e.target.value)}
                  placeholder="18.0"
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-chest">Chest (cm)</Label>
                <Input
                  id="m-chest"
                  type="number"
                  step="0.1"
                  value={chest}
                  onChange={(e) => setChest(e.target.value)}
                  placeholder="98"
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-waist">Waist (cm)</Label>
                <Input
                  id="m-waist"
                  type="number"
                  step="0.1"
                  value={waist}
                  onChange={(e) => setWaist(e.target.value)}
                  placeholder="82"
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="m-hips">Hips (cm)</Label>
                <Input
                  id="m-hips"
                  type="number"
                  step="0.1"
                  value={hips}
                  onChange={(e) => setHips(e.target.value)}
                  placeholder="95"
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-notes">Notes</Label>
                <Input
                  id="m-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Morning fasted"
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="submit"
                disabled={savingMeasurement}
                className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold"
              >
                {savingMeasurement && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Measurement
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={goalOpen} onOpenChange={setGoalOpen}>
        <DialogTrigger
          render={
            <Button
              variant="outline"
              className="border-zinc-700 text-zinc-200 hover:text-amber-400 hover:border-amber-500/40 bg-zinc-900/60"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Add Goal
            </Button>
          }
        />
        <DialogContent className="sm:max-w-[440px] bg-zinc-950 border-zinc-800 text-zinc-100">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-amber-500" /> New Fitness Goal
            </DialogTitle>
            <DialogDescription className="text-zinc-400">
              Set a clear milestone to track alongside your training plan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateGoal} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="g-title">Goal Title</Label>
              <Input
                id="g-title"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g. Reach 70 kg lean weight"
                className="bg-zinc-900 border-zinc-700"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-type">Goal Type</Label>
              <select
                id="g-type"
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as GoalType)}
                className="w-full h-9 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100"
              >
                {GOAL_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="g-val">Target Value</Label>
                <Input
                  id="g-val"
                  type="number"
                  step="0.1"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="70"
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="g-unit">Unit</Label>
                <Input
                  id="g-unit"
                  value={targetUnit}
                  onChange={(e) => setTargetUnit(e.target.value)}
                  placeholder="kg / reps / %"
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-desc">Notes (optional)</Label>
              <Input
                id="g-desc"
                value={goalDescription}
                onChange={(e) => setGoalDescription(e.target.value)}
                placeholder="Focus on consistency 4x/week"
                className="bg-zinc-900 border-zinc-700"
              />
            </div>
            <DialogFooter>
              <Button
                type="submit"
                disabled={savingGoal}
                className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold"
              >
                {savingGoal && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Goal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function CompleteGoalButton({ goalId }: { goalId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    setLoading(true);
    try {
      const res = await completeGoalAction(goalId);
      if (res.success) {
        toast.add({ title: 'Goal marked achieved!', type: 'success' });
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Could not update goal', type: 'error' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={loading}
      onClick={handleComplete}
      className="border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 h-7 text-xs"
    >
      {loading ? (
        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
      ) : (
        <CheckCircle2 className="h-3 w-3 mr-1" />
      )}
      Mark Achieved
    </Button>
  );
}
