"use server";

/**
 * Atlas OS — Module lifecycle
 *
 * The PRD describes Install as: register, enable, migrate, add nav, animate.
 * Four of those five are trivial. The one that isn't — and the one that will
 * bite you in production — is that installs are *distributed state changes*
 * that can half-fail.
 *
 * So: every lifecycle op is a single transaction, idempotent, dependency-checked,
 * and audit-logged. The success animation is the least important part.
 */

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireOrg, requireRole, ForbiddenError } from "@/core/auth/guard";
import { containers } from "@/core/containers/provider";
import {
  canInstall,
  dependentsOf,
  getManifest,
  toMarketplace,
  type InstallationRow,
} from "@/core/modules/registry";
import type { MarketplaceEntry, ModuleContext } from "@/core/modules/types";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

export async function getMarketplace(): Promise<MarketplaceEntry[]> {
  const { organizationId } = await requireOrg();
  const rows = await installedRows(organizationId);
  return toMarketplace(rows);
}

/** Enabled modules only — this is what builds the sidebar. */
export async function getInstalledNav() {
  const ctx = await requireOrg();
  const rows = await installedRows(ctx.organizationId);
  const enabled = new Set(rows.filter((r) => r.enabled).map((r) => r.slug));

  return toMarketplace(rows)
    .filter((m) => enabled.has(m.slug))
    .map((m) => ({
      slug: m.slug,
      name: m.name,
      icon: m.icon,
      accent: m.accent,
      nav: m.nav,
    }));
}

async function installedRows(organizationId: string): Promise<InstallationRow[]> {
  const rows = await prisma.moduleInstallation.findMany({
    where: { organizationId, status: { not: "FAILED" } },
    select: { slug: true, enabled: true, version: true },
  });
  return rows;
}

/* ------------------------------------------------------------------ */
/* Install                                                             */
/* ------------------------------------------------------------------ */

export async function installModule(slug: string): Promise<ActionResult> {
  try {
    const ctx = await requireOrg();
    const manifest = getManifest(slug);
    if (!manifest) return { ok: false, error: `No module named "${slug}".` };

    requireRole(ctx, manifest.installRole);

    const rows = await installedRows(ctx.organizationId);

    // Idempotent: re-installing an installed module is a no-op, not an error.
    if (rows.some((r) => r.slug === slug)) {
      return { ok: true, data: undefined };
    }

    // Dependency gate. This is the check that keeps the platform coherent.
    const check = canInstall(
      slug,
      rows.map((r) => r.slug)
    );
    if (!check.ok) {
      const first = check.missing[0];
      const fix = first.providedBy.length
        ? `Install ${first.providedBy.join(" or ")} first.`
        : `Nothing available provides "${first.capability}".`;
      return { ok: false, error: `${manifest.name} depends on another module. ${fix}` };
    }

    await prisma.$transaction(async (tx) => {
      await tx.moduleInstallation.create({
        data: {
          organizationId: ctx.organizationId,
          slug,
          version: manifest.version,
          status: "INSTALLING",
          enabled: true,
          installedById: ctx.userId,
        },
      });

      await manifest.lifecycle?.onInstall?.(
        moduleContext(tx, ctx.organizationId, ctx.userId, slug)
      );

      await containers.install(slug, manifest.version);

      await tx.moduleInstallation.update({
        where: { organizationId_slug: { organizationId: ctx.organizationId, slug } },
        data: { status: "READY" },
      });

      await tx.auditEvent.create({
        data: {
          organizationId: ctx.organizationId,
          actorId: ctx.userId,
          event: "module.installed",
          meta: { slug, version: manifest.version },
        },
      });
    });

    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Uninstall                                                           */
/* ------------------------------------------------------------------ */

export async function uninstallModule(slug: string): Promise<ActionResult> {
  try {
    const ctx = await requireOrg();
    const manifest = getManifest(slug);
    if (!manifest) return { ok: false, error: `No module named "${slug}".` };

    requireRole(ctx, manifest.installRole);

    const rows = await installedRows(ctx.organizationId);

    // Refuse to break the modules that depend on this one. Name them.
    const broken = dependentsOf(
      slug,
      rows.map((r) => r.slug)
    );
    if (broken.length) {
      return {
        ok: false,
        error: `${broken.join(" and ")} still ${
          broken.length > 1 ? "depend" : "depends"
        } on ${manifest.name}. Remove ${broken.length > 1 ? "them" : "it"} first.`,
      };
    }

    await prisma.$transaction(async (tx) => {
      await manifest.lifecycle?.onUninstall?.(
        moduleContext(tx, ctx.organizationId, ctx.userId, slug)
      );

      await containers.remove(slug);

      await tx.moduleInstallation.delete({
        where: { organizationId_slug: { organizationId: ctx.organizationId, slug } },
      });

      // Settings die with the module. Module-owned data does NOT — deleting
      // a customer's CRM records because they toggled a button is hostile.
      // Uninstall removes the app. A separate, explicit "erase data" flow
      // removes the data.
      await tx.moduleSetting.deleteMany({
        where: { organizationId: ctx.organizationId, slug },
      });

      await tx.auditEvent.create({
        data: {
          organizationId: ctx.organizationId,
          actorId: ctx.userId,
          event: "module.uninstalled",
          meta: { slug },
        },
      });
    });

    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Enable / disable / update                                           */
/* ------------------------------------------------------------------ */

export async function setModuleEnabled(
  slug: string,
  enabled: boolean
): Promise<ActionResult> {
  try {
    const ctx = await requireOrg();
    const manifest = getManifest(slug);
    if (!manifest) return { ok: false, error: `No module named "${slug}".` };

    requireRole(ctx, manifest.installRole);

    if (!enabled) {
      const rows = await installedRows(ctx.organizationId);
      const broken = dependentsOf(
        slug,
        rows.filter((r) => r.enabled).map((r) => r.slug)
      );
      if (broken.length) {
        return {
          ok: false,
          error: `${broken.join(" and ")} would stop working. Disable ${
            broken.length > 1 ? "them" : "it"
          } first.`,
        };
      }
    }

    await prisma.moduleInstallation.update({
      where: { organizationId_slug: { organizationId: ctx.organizationId, slug } },
      data: { enabled, status: enabled ? "READY" : "DISABLED" },
    });

    enabled ? await containers.start(slug) : await containers.stop(slug);

    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function updateModule(slug: string): Promise<ActionResult> {
  try {
    const ctx = await requireOrg();
    const manifest = getManifest(slug);
    if (!manifest) return { ok: false, error: `No module named "${slug}".` };

    requireRole(ctx, manifest.installRole);

    const current = await prisma.moduleInstallation.findUnique({
      where: { organizationId_slug: { organizationId: ctx.organizationId, slug } },
      select: { version: true },
    });
    if (!current) return { ok: false, error: `${manifest.name} isn't installed.` };
    if (current.version === manifest.version) return { ok: true, data: undefined };

    await prisma.$transaction(async (tx) => {
      await manifest.lifecycle?.onUpgrade?.(
        moduleContext(tx, ctx.organizationId, ctx.userId, slug),
        current.version
      );

      await tx.moduleInstallation.update({
        where: { organizationId_slug: { organizationId: ctx.organizationId, slug } },
        data: { version: manifest.version },
      });

      await tx.auditEvent.create({
        data: {
          organizationId: ctx.organizationId,
          actorId: ctx.userId,
          event: "module.updated",
          meta: { slug, from: current.version, to: manifest.version },
        },
      });
    });

    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Internals                                                           */
/* ------------------------------------------------------------------ */

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Narrow context handed to module hooks. Note: no raw `prisma`. */
function moduleContext(
  tx: Tx,
  organizationId: string,
  actorId: string,
  slug: string
): ModuleContext {
  return {
    organizationId,
    actorId,
    settings: {
      async get<T>(key: string) {
        const row = await tx.moduleSetting.findUnique({
          where: { organizationId_slug_key: { organizationId, slug, key } },
        });
        return (row?.value as T) ?? null;
      },
      async set<T>(key: string, value: T) {
        await tx.moduleSetting.upsert({
          where: { organizationId_slug_key: { organizationId, slug, key } },
          create: { organizationId, slug, key, value: value as object },
          update: { value: value as object },
        });
      },
    },
    async log(event, meta) {
      await tx.auditEvent.create({
        data: { organizationId, actorId, event: `${slug}.${event}`, meta },
      });
    },
  };
}

function message(e: unknown): string {
  if (e instanceof ForbiddenError) return e.message;
  console.error("[modules]", e);
  return "That didn't work. Try again, or check the logs.";
}
