'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toast';
import { sendBroadcastAction } from '@/app/actions/notification.actions';
import { NotificationCategory } from '@prisma/client';
import type { BroadcastTargetType } from '@/lib/services/broadcast.service';
import { Loader2, Megaphone, Send, Search } from 'lucide-react';

interface BroadcastMemberOption {
  id: string;
  memberNumber: string;
  firstName: string;
  lastName: string;
  hasActivePlan: boolean;
}

export function BroadcastComposer({ members }: { members: BroadcastMemberOption[] }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<NotificationCategory>(NotificationCategory.SYSTEM);
  const [targetType, setTargetType] = useState<BroadcastTargetType>('ALL_ACTIVE_MEMBERS');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [actionUrl, setActionUrl] = useState('/member/notifications');
  const [memberSearch, setMemberSearch] = useState('');
  const [sending, setSending] = useState(false);

  const filteredMembers = members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(q) ||
      m.memberNumber.toLowerCase().includes(q)
    );
  });

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await sendBroadcastAction({
        title,
        message,
        category,
        targetType,
        memberIds: targetType === 'SELECTED_MEMBERS' ? selectedIds : undefined,
        actionUrl,
      });

      if (res.success) {
        toast.add({
          title: `Broadcast sent to ${res.deliveredCount} member${res.deliveredCount === 1 ? '' : 's'}!`,
          type: 'success',
        });
        setTitle('');
        setMessage('');
        setSelectedIds([]);
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to send broadcast', type: 'error' });
      }
    } catch {
      toast.add({ title: 'Unexpected error occurred', type: 'error' });
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="broadcast-title">Broadcast Title</Label>
          <Input
            id="broadcast-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Sunday Bootcamp & Gym Hours Update"
            required
            disabled={sending}
            className="bg-background border-border"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="broadcast-category">Message Category</Label>
          <select
            id="broadcast-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as NotificationCategory)}
            disabled={sending}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value={NotificationCategory.SYSTEM}>Gym Announcement / Broadcast</option>
            <option value={NotificationCategory.WORKOUT_REMINDER}>Training / Workout Reminder</option>
            <option value={NotificationCategory.WORKOUT_ASSIGNED}>Workout Plan Update</option>
            <option value={NotificationCategory.GOAL_UPDATE}>Challenge / Goal Update</option>
            <option value={NotificationCategory.MEMBERSHIP_EXPIRING}>Membership Notice</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="broadcast-audience">Target Audience</Label>
          <select
            id="broadcast-audience"
            value={targetType}
            onChange={(e) => setTargetType(e.target.value as BroadcastTargetType)}
            disabled={sending}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="ALL_ACTIVE_MEMBERS">
              Active Members ({members.filter((m) => m.hasActivePlan).length})
            </option>
            <option value="ALL_MEMBERS">All Branch Members ({members.length})</option>
            <option value="SELECTED_MEMBERS">Specific Members ({selectedIds.length} selected)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="broadcast-link">Member Portal Destination</Label>
          <select
            id="broadcast-link"
            value={actionUrl}
            onChange={(e) => setActionUrl(e.target.value)}
            disabled={sending}
            className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="/member/notifications">Notifications Center</option>
            <option value="/member/workouts">Workouts &amp; Training</option>
            <option value="/member/attendance">Attendance &amp; Streak</option>
            <option value="/member/membership">Membership &amp; Billing</option>
            <option value="/member/progress">Progress &amp; Goals</option>
          </select>
        </div>
      </div>

      {targetType === 'SELECTED_MEMBERS' && (
        <div className="rounded-lg border border-border bg-secondary/20 p-3 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Filter members by name or #ID..."
              className="pl-9 bg-background border-border h-8 text-sm"
            />
          </div>
          <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
            {filteredMembers.map((m) => {
              const checked = selectedIds.includes(m.id);
              return (
                <label
                  key={m.id}
                  className={`flex items-center gap-2 p-2 rounded-md border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-primary/10 border-primary/40 text-foreground'
                      : 'bg-background/60 border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleMember(m.id)}
                    className="accent-amber-500"
                  />
                  <span className="font-medium truncate">
                    {m.firstName} {m.lastName}
                  </span>
                  <span className="font-mono text-[10px] opacity-70 ml-auto">
                    #{m.memberNumber}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="broadcast-message">Message Content</Label>
        <textarea
          id="broadcast-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write the message that will appear immediately in the member portal..."
          required
          rows={4}
          disabled={sending}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="flex items-center justify-between pt-2">
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Megaphone className="h-3.5 w-3.5 text-primary" />
          Broadcasts appear immediately on the member dashboard and notifications tab.
        </p>
        <Button
          type="submit"
          disabled={sending}
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-medium"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Send className="h-4 w-4 mr-2" />
          )}
          Send Broadcast
        </Button>
      </div>
    </form>
  );
}
