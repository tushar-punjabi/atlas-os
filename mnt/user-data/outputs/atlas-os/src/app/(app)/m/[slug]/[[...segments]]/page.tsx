import { notFound } from "next/navigation";
import { requireOrg } from "@/core/auth/guard";
import { getManifest } from "@/core/modules/registry";
import { prisma } from "@/lib/db";

/**
 * The module host.
 *
 * This is the ONLY route the core provides for module UI. It resolves the
 * manifest, checks the module is installed AND enabled for this org, then
 * lazily imports the module's entry component and hands it a narrow context.
 *
 * Note what it does NOT do: it doesn't know what a CRM is. It never will.
 */
export default async function ModuleHost({
  params,
}: {
  params: Promise<{ slug: string; segments?: string[] }>;
}) {
  const { slug, segments = [] } = await params;
  const ctx = await requireOrg();

  const manifest = getManifest(slug);
  if (!manifest) notFound();

  const installation = await prisma.moduleInstallation.findUnique({
    where: { organizationId_slug: { organizationId: ctx.organizationId, slug } },
    select: { enabled: true, status: true },
  });

  // Not installed, or turned off. Either way: not available to this org.
  if (!installation || !installation.enabled || installation.status !== "READY") {
    notFound();
  }

  const { default: Root } = await manifest.entry();

  return (
    <Root
      organizationId={ctx.organizationId}
      role={ctx.role}
      segments={segments}
    />
  );
}
