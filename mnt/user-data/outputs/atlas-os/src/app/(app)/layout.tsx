import { Sidebar } from "@/components/shell/sidebar";
import { requireOrg } from "@/core/auth/guard";
import { getInstalledNav } from "@/server/actions/modules";
import { prisma } from "@/lib/db";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireOrg();

  const [modules, org] = await Promise.all([
    getInstalledNav(),
    prisma.organization.findUniqueOrThrow({
      where: { id: ctx.organizationId },
      select: { name: true },
    }),
  ]);

  return (
    <div className="min-h-screen">
      <Sidebar modules={modules} orgName={org.name} />
      <main className="px-5 py-8 md:ml-64 md:px-10 md:py-10">{children}</main>
    </div>
  );
}
