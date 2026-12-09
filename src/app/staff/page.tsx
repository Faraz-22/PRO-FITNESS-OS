import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/auth';
import { Role } from '@prisma/client';

export default async function StaffLandingPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/auth/login');
  }

  if (session.user.role === Role.MEMBER) {
    redirect('/member');
  }

  redirect('/staff/dashboard');
}
