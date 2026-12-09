'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { checkInMemberAction, checkOutMemberAction } from '@/app/actions/attendance.actions';
import { Flame, Loader2, LogIn, LogOut, Search } from 'lucide-react';
import { AttendanceMethod } from '@prisma/client';

export interface CheckInMemberOption {
  id: string;
  memberNumber: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  hasOpenCheckInToday: boolean;
  currentStreak: number;
}

export function QuickCheckInPanel({ members }: { members: CheckInMemberOption[] }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [method, setMethod] = useState<AttendanceMethod>(AttendanceMethod.MANUAL);
  const [pendingMemberId, setPendingMemberId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = members
    .filter((m) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      const fullName = `${m.firstName} ${m.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        m.memberNumber.toLowerCase().includes(q) ||
        (m.phone && m.phone.includes(q))
      );
    })
    .slice(0, 8);

  const handleCheckIn = (memberId: string) => {
    setPendingMemberId(memberId);
    startTransition(async () => {
      const res = await checkInMemberAction(memberId, method);
      setPendingMemberId(null);
      if (res.success) {
        if (res.allowed) {
          toast.add({
            title: `${res.memberName} checked in! Streak: ${res.currentStreak} ${res.currentStreak === 1 ? 'day' : 'days'}`,
            type: 'success',
          });
        } else {
          toast.add({
            title: `Access Denied (${res.reason?.replace(/_/g, ' ') || 'INELIGIBLE'})`,
            type: 'error',
          });
        }
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Check-in failed', type: 'error' });
      }
    });
  };

  const handleCheckOut = (memberId: string) => {
    setPendingMemberId(memberId);
    startTransition(async () => {
      const res = await checkOutMemberAction(memberId);
      setPendingMemberId(null);
      if (res.success) {
        toast.add({ title: `${res.memberName} checked out`, type: 'success' });
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Check-out failed', type: 'error' });
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search member name, #ID, or phone..."
            className="pl-9 bg-background border-border"
          />
        </div>
        <select
          aria-label="Check-in method"
          value={method}
          onChange={(e) => setMethod(e.target.value as AttendanceMethod)}
          className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
        >
          <option value={AttendanceMethod.MANUAL}>Desk / Manual</option>
          <option value={AttendanceMethod.QR}>QR Scan</option>
          <option value={AttendanceMethod.RFID}>RFID Tap</option>
          <option value={AttendanceMethod.BIOMETRIC}>Biometric</option>
        </select>
      </div>

      <div className="divide-y divide-border/60 rounded-lg border border-border overflow-hidden bg-background/50">
        {filtered.length > 0 ? (
          filtered.map((m) => {
            const busy = isPending && pendingMemberId === m.id;
            return (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 p-3 hover:bg-secondary/30 transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-medium text-sm text-foreground truncate">
                    {m.firstName} {m.lastName}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                    <span className="font-mono">#{m.memberNumber}</span>
                    {m.phone && <span>• {m.phone}</span>}
                    <span className="inline-flex items-center text-amber-500 font-medium">
                      • <Flame className="h-3 w-3 mr-0.5" /> {m.currentStreak}d
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {m.hasOpenCheckInToday ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleCheckOut(m.id)}
                      className="border-border h-8"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <LogOut className="h-3.5 w-3.5 mr-1" /> Check Out
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleCheckIn(m.id)}
                      className="bg-primary text-primary-foreground hover:bg-primary/90 h-8"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <LogIn className="h-3.5 w-3.5 mr-1" /> Check In
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-6 text-center text-sm text-muted-foreground">
            No matching members found.
          </div>
        )}
      </div>
    </div>
  );
}

export function SingleMemberCheckInButton({
  memberId,
  hasOpenCheckInToday,
}: {
  memberId: string;
  hasOpenCheckInToday: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleAction = () => {
    startTransition(async () => {
      if (hasOpenCheckInToday) {
        const res = await checkOutMemberAction(memberId);
        if (res.success) {
          toast.add({ title: 'Member checked out', type: 'success' });
          router.refresh();
        } else {
          toast.add({ title: res.error || 'Failed to check out', type: 'error' });
        }
      } else {
        const res = await checkInMemberAction(memberId, AttendanceMethod.MANUAL);
        if (res.success) {
          if (res.allowed) {
            toast.add({
              title: `Checked in! Active streak: ${res.currentStreak} days`,
              type: 'success',
            });
          } else {
            toast.add({
              title: `Access Denied: ${res.reason?.replace(/_/g, ' ') || 'INELIGIBLE'}`,
              type: 'error',
            });
          }
          router.refresh();
        } else {
          toast.add({ title: res.error || 'Failed to check in', type: 'error' });
        }
      }
    });
  };

  return (
    <Button
      type="button"
      size="sm"
      disabled={isPending}
      onClick={handleAction}
      variant={hasOpenCheckInToday ? 'outline' : 'default'}
      className={hasOpenCheckInToday ? 'border-border' : 'bg-primary text-primary-foreground'}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
      ) : hasOpenCheckInToday ? (
        <LogOut className="h-4 w-4 mr-1.5" />
      ) : (
        <LogIn className="h-4 w-4 mr-1.5" />
      )}
      {hasOpenCheckInToday ? 'Check Out' : 'Manual Check-In'}
    </Button>
  );
}
