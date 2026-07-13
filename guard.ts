/**
 * Atlas OS — Authorization guard
 *
 * READ THIS BEFORE WRITING ANY QUERY.
 *
 * Prisma connects as the table owner and therefore bypasses Postgres RLS.
 * There is no database-level net under you. Tenancy is enforced *here*,
 * in application code, and only here.
 *
 * The rule: no Server Action, Route Handler, or Server Component touches
 * `prisma` without first calling `requireOrg()` and threading the returned
 * `organizationId` into every single where-clause.
 *
 * If that discipline ever slips, Atlas OS leaks one customer's data into
 * another customer's dashboard. Enforce it in code review.
 */

import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/core/auth/config";
import { prisma } from "@/lib/db";
import { roleAtLeast, type Role } from "@/core/modules/types";
import { getManifest } from "@/core/modules/registry";

export class ForbiddenError extends Error {
  constructor(message = "You don't have access to that.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export interface OrgContext {
  userId: string;
  organizationId: string;
  role: Role;
}

/**
 * Resolves the caller's active org + role, or bounces them to sign-in.
 * `cache()` dedupes this across a single request — call it freely.
 */
export const requireOrg = cache(async (): Promise<OrgContext> => {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    select: { organizationId: true, role: true },
  });

  // A user with no org isn't broken — they're new. Send them to onboarding.
  if (!membership) redirect("/onboarding");

  return {
    userId: session.user.id,
    organizationId: membership.organizationId,
    role: membership.role as Role,
  };
});

/** Throws unless the caller's role meets `required`. */
export function requireRole(ctx: OrgContext, required: Role): void {
  if (!roleAtLeast(ctx.role, required)) {
    throw new ForbiddenError(
      `This needs the ${required.toLowerCase()} role. You're a ${ctx.role.toLowerCase()}.`
    );
  }
}

/**
 * Checks a module-declared permission key, e.g. "crm:contact:delete".
 * Resolves the permission's `defaultRole` from the owning module's manifest —
 * so permissions live with the module, not in a core lookup table.
 */
export function requirePermission(ctx: OrgContext, key: string): void {
  const [slug] = key.split(":");
  const manifest = getManifest(slug);
  const permission = manifest?.permissions.find((p) => p.key === key);

  if (!permission) {
    throw new ForbiddenError(`Unknown permission: ${key}`);
  }
  if (!roleAtLeast(ctx.role, permission.defaultRole)) {
    throw new ForbiddenError(`You can't ${permission.label.toLowerCase()}.`);
  }
}

/** Non-throwing variant, for hiding nav items the user can't use. */
export function hasPermission(ctx: OrgContext, key: string): boolean {
  try {
    requirePermission(ctx, key);
    return true;
  } catch {
    return false;
  }
}
