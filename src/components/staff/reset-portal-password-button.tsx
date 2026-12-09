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
import { KeyRound, Loader2 } from 'lucide-react';
import { resetMemberPortalPasswordAction } from '@/app/actions/member.actions';

export function ResetPortalPasswordButton({
  memberId,
  loginEmail,
}: {
  memberId: string;
  loginEmail: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('profitness123');
  const [saving, setSaving] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await resetMemberPortalPasswordAction(memberId, newPassword);
      if (res.success) {
        toast.add({ title: 'Member portal password updated', type: 'success' });
        setOpen(false);
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to reset password', type: 'error' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm" className="border-border h-8 text-xs gap-1.5">
            <KeyRound className="h-3.5 w-3.5" />
            Reset Portal Password
          </Button>
        }
      />
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Reset Member Portal Password</DialogTitle>
          <DialogDescription>
            Login email: <span className="font-mono text-foreground">{loginEmail}</span>
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleReset} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="reset-member-pw">New Portal Password</Label>
            <Input
              id="reset-member-pw"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
              disabled={saving}
            />
            <p className="text-xs text-muted-foreground">
              Share this email and password with the member so they can sign in at /auth/login.
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Update Password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
