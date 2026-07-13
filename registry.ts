/**
 * Atlas OS — Module Registry
 *
 * The single place the core learns which modules exist.
 *
 * Today: a static import map. It's a plain object, and that's fine — it gives
 * us type safety, tree-shaking, and zero runtime cost.
 *
 * Later (Docker / remote modules): swap the body of `allManifests()` for a
 * fetch against the container registry. Nothing else in the codebase changes,
 * because nothing else in the codebase knows where manifests come from.
 * That is the entire point of this file.
 */

import type {
  CapabilityKey,
  MarketplaceEntry,
  ModuleManifest,
  ModuleState,
} from "./types";

import { crm } from "@/modules/crm/manifest";
import { billing } from "@/modules/billing/manifest";
import { inventory } from "@/modules/inventory/manifest";

const MANIFESTS: ModuleManifest[] = [crm, billing, inventory];

let index: Map<string, ModuleManifest> | null = null;

function getIndex(): Map<string, ModuleManifest> {
  if (!index) {
    index = new Map();
    for (const m of MANIFESTS) {
      if (index.has(m.slug)) {
        throw new Error(`Duplicate module slug: ${m.slug}`);
      }
      index.set(m.slug, m);
    }
  }
  return index;
}

export function allManifests(): ModuleManifest[] {
  return [...getIndex().values()];
}

export function getManifest(slug: string): ModuleManifest | null {
  return getIndex().get(slug) ?? null;
}

/* ------------------------------------------------------------------ */
/* Capability graph                                                    */
/* ------------------------------------------------------------------ */

/**
 * Which installed modules satisfy a capability?
 * Billing needs `crm.customer.lookup`; only CRM provides it.
 */
export function providersOf(
  capability: CapabilityKey,
  installedSlugs: string[]
): ModuleManifest[] {
  const installed = new Set(installedSlugs);
  return allManifests().filter(
    (m) => installed.has(m.slug) && m.provides?.includes(capability)
  );
}

export interface DependencyCheck {
  ok: boolean;
  /** Capabilities the target module needs that nothing installed provides. */
  missing: { capability: CapabilityKey; providedBy: string[] }[];
}

/** Can we install `slug` given what's already installed? */
export function canInstall(
  slug: string,
  installedSlugs: string[]
): DependencyCheck {
  const manifest = getManifest(slug);
  if (!manifest) return { ok: false, missing: [] };

  const missing = (manifest.needs ?? [])
    .filter((cap) => providersOf(cap, installedSlugs).length === 0)
    .map((capability) => ({
      capability,
      // Tell the user WHICH module would fix it. Empty states are invitations.
      providedBy: allManifests()
        .filter((m) => m.provides?.includes(capability))
        .map((m) => m.name),
    }));

  return { ok: missing.length === 0, missing };
}

/** Which installed modules would break if we removed `slug`? */
export function dependentsOf(slug: string, installedSlugs: string[]): string[] {
  const manifest = getManifest(slug);
  if (!manifest?.provides?.length) return [];

  const remaining = installedSlugs.filter((s) => s !== slug);

  return allManifests()
    .filter((m) => remaining.includes(m.slug))
    .filter((m) =>
      (m.needs ?? []).some(
        (cap) =>
          manifest.provides!.includes(cap) &&
          providersOf(cap, remaining).length === 0
      )
    )
    .map((m) => m.name);
}

/* ------------------------------------------------------------------ */
/* Marketplace projection                                              */
/* ------------------------------------------------------------------ */

export interface InstallationRow {
  slug: string;
  enabled: boolean;
  version: string;
}

/** Join static manifests against DB install rows. This is what the UI renders. */
export function toMarketplace(rows: InstallationRow[]): MarketplaceEntry[] {
  const bySlug = new Map(rows.map((r) => [r.slug, r]));

  return allManifests().map((m) => {
    const row = bySlug.get(m.slug);
    const state: ModuleState = {
      installed: Boolean(row),
      enabled: row?.enabled ?? false,
      installedVersion: row?.version ?? null,
      updateAvailable: Boolean(row && row.version !== m.version),
    };
    return { ...m, state };
  });
}
