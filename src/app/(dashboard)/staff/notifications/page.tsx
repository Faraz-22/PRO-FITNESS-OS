import { auth } from '@/lib/auth/auth';
import prisma from '@/lib/db/prisma';
import { redirect } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { BroadcastComposer } from '@/components/staff/broadcast-composer';
import { BroadcastService } from '@/lib/services/broadcast.service';
import { Megaphone, History, Users, CheckCircle2 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const session = await auth();
  if (!session?.user) redirect('/auth/login');

  const staff = await prisma.staffProfile.findUnique({
    where: { userId: session.user.id },
  });

  let branchId = staff?.branchId;
  if (!branchId && (session.user.role === 'SUPER_ADMIN' || session.user.role === 'ADMIN')) {
    const mainBranch =
      (await prisma.branch.findUnique({ where: { code: 'MAIN' } })) ||
      (await prisma.branch.findFirst({ where: { isActive: true } }));
    branchId = mainBranch?.id;
  }

  if (!branchId) {
    return (
      <div className="p-8 text-sm text-muted-foreground">
        Unauthorized: No branch assigned for broadcasts.
      </div>
    );
  }

  const [members, history] = await Promise.all([
    prisma.memberProfile.findMany({
      where: {
        branchId,
        archivedAt: null,
        memberNumber: { not: { startsWith: 'GST' } },
      },
      include: {
        memberships: { where: { status: 'ACTIVE' }, take: 1 },
        linkedMemberships: { where: { status: 'ACTIVE' }, take: 1 },
      },
      orderBy: { firstName: 'asc' },
    }),
    BroadcastService.getBroadcastHistory(branchId, 30),
  ]);

  const memberOptions = members.map((m) => ({
    id: m.id,
    memberNumber: m.memberNumber,
    firstName: m.firstName,
    lastName: m.lastName,
    hasActivePlan: m.memberships.length > 0 || m.linkedMemberships.length > 0,
  }));

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Broadcasts &amp; Member Messaging
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Send announcements, training reminders, and notices directly to the Member Portal.
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-border/50 bg-card/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Reachable Members
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">{memberOptions.length}</div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Plan Members
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">
              {memberOptions.filter((m) => m.hasActivePlan).length}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Broadcasts Sent
            </CardTitle>
            <Megaphone className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">{history.length}</div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/50 bg-card/50 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" /> Compose Broadcast Message
          </CardTitle>
          <CardDescription>
            Every targeted member sees this message on their portal dashboard and notifications center.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BroadcastComposer members={memberOptions} />
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/50 shadow-sm overflow-hidden">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <History className="h-5 w-5 text-muted-foreground" /> Sent Broadcast History
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="pl-6">Title &amp; Message</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Audience</TableHead>
                <TableHead>Delivered / Read</TableHead>
                <TableHead className="pr-6 text-right">Sent</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((item) => (
                <TableRow key={item.id} className="border-border hover:bg-secondary/30">
                  <TableCell className="pl-6 max-w-md">
                    <div className="font-medium text-foreground">{item.title}</div>
                    <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                      {item.message}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {item.category.replace(/_/g, ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {item.targetType.replace(/_/g, ' ')}
                  </TableCell>
                  <TableCell className="text-xs font-mono">
                    {item.recipientCount} sent • {item.readCount} read
                  </TableCell>
                  <TableCell className="pr-6 text-right text-xs text-muted-foreground">
                    <div>{item.createdAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</div>
                    <div>{item.senderName}</div>
                  </TableCell>
                </TableRow>
              ))}
              {history.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-12 text-sm">
                    No broadcast messages sent yet.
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
