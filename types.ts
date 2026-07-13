/**
 * Atlas OS — Module Contract
 *
 * This file is the most important file in the codebase.
 *
 * A module is a self-contained business capability (CRM, Billing, Inventory).
 * The core knows NOTHING about any specific module. It only knows this shape.
 *
 * Rules the core enforces:
 *  1. The core never imports from `src/modules/*` except through the registry.
 *  2. A module never imports from another module. It talks via `capabilities`.
 *  3. Adding a module = adding a manifest. No core files change. Ever.
 *
 * If you ever find yourself editing a core file to add a module, the
 * abstraction has failed and you should fix the contract, not the core.
 */

import type { ComponentType } from "react";

/** Roles, ordered. Higher index = more authority. Used for `>=` checks. */
export const ROLES = ["GUEST", "EMPLOYEE", "MANAGER", "ADMIN", "OWNER"] as const;
export type Role = (typeof ROLES)[number];

export function roleAtLeast(actual: Role, required: Role): boolean {
  return ROLES.indexOf(actual) >= ROLES.indexOf(required);
}

/**
 * A permission a module declares. The core stores these and gates routes.
 * Convention: `<moduleSlug>:<resource>:<action>` e.g. "crm:contact:delete".
 */
export interface ModulePermission {
  key: string;
  label: string;
  /** Minimum role that holds this permission by default. */
  defaultRole: Role;
}

/** A navigation entry a module contributes to the sidebar. */
export interface ModuleNavItem {
  label: string;
  /** Path relative to the module root. "" = the module index. */
  href: string;
  /** lucide-react icon name. Resolved at render time, not import time. */
  icon: string;
  /** Hidden unless the viewer holds this permission. */
  requires?: string;
}

/**
 * A capability is how modules talk WITHOUT importing each other.
 * Billing declares `needs: ["crm.customer.lookup"]`.
 * CRM declares `provides: ["crm.customer.lookup"]`.
 * The core refuses to install Billing if nothing provides that capability.
 *
 * This is what stops Atlas OS from quietly becoming a monolith in 6 months.
 */
export type CapabilityKey = string;

/** Where a module's data lives. Enforced at query time, not by convention. */
export interface ModuleDataPolicy {
  /** Prisma model names this module owns. Nothing else may write them. */
  ownsModels: string[];
  /** True if every row is scoped by `organizationId`. Should always be true. */
  tenantScoped: boolean;
}

export interface ModuleManifest {
  /** Stable identifier. Never change this after release — it's a DB key. */
  slug: string;
  name: string;
  /** One line, end-user voice. Shown on the marketplace card. */
  description: string;
  /** Semver. The core compares this against the installed version. */
  version: string;
  category: ModuleCategory;
  /** lucide-react icon name. */
  icon: string;
  /** Brand accent for the card. Falls back to Atlas cyan. */
  accent?: string;

  /** Modules that must be installed first. Core blocks install otherwise. */
  provides?: CapabilityKey[];
  needs?: CapabilityKey[];

  permissions: ModulePermission[];
  nav: ModuleNavItem[];
  data: ModuleDataPolicy;

  /** Minimum role required to install/uninstall this module. */
  installRole: Role;

  /**
   * Lifecycle hooks. Run inside a transaction by the core.
   * Keep them idempotent — installs get retried.
   */
  lifecycle?: {
    onInstall?: (ctx: ModuleContext) => Promise<void>;
    onUninstall?: (ctx: ModuleContext) => Promise<void>;
    /** Called when installed version < manifest version. */
    onUpgrade?: (ctx: ModuleContext, from: string) => Promise<void>;
  };

  /**
   * The module's root UI. Lazily imported by the core route host at
   * /m/[slug] — this is what keeps module code out of the core bundle.
   */
  entry: () => Promise<{ default: ComponentType<ModulePageProps> }>;
}

export type ModuleCategory =
  | "sales"
  | "finance"
  | "operations"
  | "insight"
  | "platform";

/** Handed to lifecycle hooks. Deliberately narrow — no raw DB access. */
export interface ModuleContext {
  organizationId: string;
  actorId: string;
  /** Namespaced key/value store. Module settings live here, not in core tables. */
  settings: {
    get<T>(key: string): Promise<T | null>;
    set<T>(key: string, value: T): Promise<void>;
  };
  log: (event: string, meta?: Record<string, unknown>) => Promise<void>;
}

/** Props the core passes into every module's root component. */
export interface ModulePageProps {
  organizationId: string;
  role: Role;
  /** Path segments after /m/[slug] — the module owns its own sub-routing. */
  segments: string[];
}

/** Runtime install state, joined from the DB onto the static manifest. */
export interface ModuleState {
  installed: boolean;
  enabled: boolean;
  installedVersion: string | null;
  /** True when installedVersion !== manifest.version. */
  updateAvailable: boolean;
}

export type MarketplaceEntry = ModuleManifest & { state: ModuleState };
