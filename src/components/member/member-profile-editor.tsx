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
import { KeyRound, Loader2, Pencil } from 'lucide-react';
import {
  changeOwnPasswordAction,
  updateOwnMemberProfileAction,
} from '@/app/actions/member.actions';

interface MemberProfileEditorProps {
  profile: {
    phone: string;
    addressLine1: string;
    city: string;
    zipCode: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  };
}

export function MemberProfileEditor({ profile }: MemberProfileEditorProps) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [phone, setPhone] = useState(profile.phone);
  const [addressLine1, setAddressLine1] = useState(profile.addressLine1);
  const [city, setCity] = useState(profile.city);
  const [zipCode, setZipCode] = useState(profile.zipCode);
  const [emergencyContactName, setEmergencyContactName] = useState(profile.emergencyContactName);
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(profile.emergencyContactPhone);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateOwnMemberProfileAction({
        phone,
        addressLine1,
        city,
        zipCode,
        emergencyContactName,
        emergencyContactPhone,
      });

      if (res.success) {
        toast.add({ title: 'Profile updated and synced with gym desk', type: 'success' });
        setEditOpen(false);
        router.refresh();
      } else {
        toast.add({ title: res.error || 'Failed to update profile', type: 'error' });
      }
    } catch {
      toast.add({ title: 'Unexpected error occurred', type: 'error' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.add({ title: 'New passwords do not match', type: 'error' });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await changeOwnPasswordAction({
        currentPassword,
        newPassword,
      });

      if (res.success) {
        toast.add({ title: 'Password updated successfully', type: 'success' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordOpen(false);
      } else {
        toast.add({ title: res.error || 'Failed to update password', type: 'error' });
      }
    } catch {
      toast.add({ title: 'Unexpected error occurred', type: 'error' });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogTrigger
          render={
            <Button
              variant="outline"
              className="border-zinc-700 text-zinc-200 hover:text-amber-400 hover:border-amber-500/50 bg-zinc-900/60"
            >
              <Pencil className="h-4 w-4 mr-1.5" />
              Edit Details
            </Button>
          }
        />
        <DialogContent className="sm:max-w-[500px] bg-zinc-950 border-zinc-800 text-zinc-100">
          <DialogHeader>
            <DialogTitle>Update Contact & Emergency Details</DialogTitle>
            <DialogDescription className="text-zinc-400">
              Changes made here immediately reflect in the gym management portal as well.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveProfile} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="member-phone">Phone Number</Label>
              <Input
                id="member-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={savingProfile}
                className="bg-zinc-900 border-zinc-700"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="member-address">Address</Label>
              <Input
                id="member-address"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                disabled={savingProfile}
                className="bg-zinc-900 border-zinc-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="member-city">City</Label>
                <Input
                  id="member-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={savingProfile}
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="member-zip">PIN / Zip Code</Label>
                <Input
                  id="member-zip"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  disabled={savingProfile}
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800">
              <div className="space-y-1.5">
                <Label htmlFor="member-ec-name">Emergency Contact Name</Label>
                <Input
                  id="member-ec-name"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  disabled={savingProfile}
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="member-ec-phone">Emergency Contact Phone</Label>
                <Input
                  id="member-ec-phone"
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  disabled={savingProfile}
                  className="bg-zinc-900 border-zinc-700"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="submit"
                disabled={savingProfile}
                className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold"
              >
                {savingProfile && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogTrigger
          render={
            <Button
              variant="outline"
              className="border-zinc-700 text-zinc-300 hover:text-amber-400 hover:border-amber-500/50 bg-zinc-900/60"
            >
              <KeyRound className="h-4 w-4 mr-1.5" />
              Change Password
            </Button>
          }
        />
        <DialogContent className="sm:max-w-[420px] bg-zinc-950 border-zinc-800 text-zinc-100">
          <DialogHeader>
            <DialogTitle>Change Portal Password</DialogTitle>
            <DialogDescription className="text-zinc-400">
              Update your login password. Default initial password assigned at enrollment is{' '}
              <span className="font-mono text-zinc-300">profitness123</span>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleChangePassword} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="current-pw">Current Password</Label>
              <Input
                id="current-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                disabled={savingPassword}
                className="bg-zinc-900 border-zinc-700"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-pw">New Password</Label>
              <Input
                id="new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                disabled={savingPassword}
                className="bg-zinc-900 border-zinc-700"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-pw">Confirm New Password</Label>
              <Input
                id="confirm-pw"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                disabled={savingPassword}
                className="bg-zinc-900 border-zinc-700"
              />
            </div>
            <DialogFooter>
              <Button
                type="submit"
                disabled={savingPassword}
                className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold"
              >
                {savingPassword && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Update Password
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
