import { Flame, CheckCircle2 } from 'lucide-react';
import type { StreakDayEntry } from '@/lib/services/attendance-streak.service';

interface StreakStripProps {
  currentStreak: number;
  longestStreak: number;
  checkedInToday: boolean;
  recentDays: StreakDayEntry[];
  compact?: boolean;
}

export function StreakStrip({
  currentStreak,
  longestStreak,
  checkedInToday,
  recentDays,
  compact = false,
}: StreakStripProps) {
  return (
    <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Flame className="h-6 w-6 text-amber-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-zinc-100">
                {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'} Streak
              </span>
              {checkedInToday ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="h-3 w-3" /> Checked in today
                </span>
              ) : (
                <span className="inline-flex items-center text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                  {currentStreak > 0 ? 'Check in today to keep streak' : 'Check in today to start'}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Best streak: <span className="text-zinc-200 font-semibold">{longestStreak} days</span>
            </p>
          </div>
        </div>
      </div>

      <div
        className={`grid gap-1.5 sm:gap-2 ${
          compact ? 'grid-cols-7' : 'grid-cols-7 sm:grid-cols-14'
        }`}
      >
        {(compact ? recentDays.slice(-7) : recentDays).map((day) => (
          <div
            key={day.dateKey}
            title={`${day.dateKey} (${day.visited ? 'Visited' : 'No visit'})`}
            className={`flex flex-col items-center justify-center rounded-xl py-2 px-1 border text-center transition-colors ${
              day.visited
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                : day.isToday
                  ? 'bg-zinc-800/70 border-zinc-600 text-zinc-300'
                  : 'bg-zinc-950/60 border-zinc-800/60 text-zinc-600'
            }`}
          >
            <span className="text-[10px] font-medium uppercase tracking-wider">{day.dayShort}</span>
            <span className="text-xs font-bold mt-0.5">{day.dayNumber}</span>
            <span
              className={`mt-1 h-1.5 w-1.5 rounded-full ${
                day.visited ? 'bg-amber-500' : day.isToday ? 'bg-zinc-500' : 'bg-zinc-800'
              }`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
