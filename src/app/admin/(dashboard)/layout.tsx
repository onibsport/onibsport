import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/admin/AdminShell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;
  // The proxy already sends signed-out visitors to the sign-in page; this is a second lock
  // in case a request ever reaches the admin without passing through it.
  if (!session) redirect("/admin/login");
  const pendingCount = await prisma.article.count({ where: { status: "PENDING_REVIEW" } }).catch(() => 0);

  return (
    <AdminShell email={session.email} pendingCount={pendingCount}>
      {children}
    </AdminShell>
  );
}
