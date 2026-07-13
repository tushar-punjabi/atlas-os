import type { ModuleManifest } from "@/core/modules/types";

/**
 * CRM — the first module, and the proof the contract works.
 *
 * This is where Atlas CRM (Companies / Contacts / Leads, already shipped)
 * plugs in. It provides `crm.customer.lookup`, which is what lets Billing
 * attach an invoice to a customer without importing a single CRM file.
 */
export const crm: ModuleManifest = {
  slug: "crm",
  name: "CRM",
  description: "Track companies, contacts, and leads through your pipeline.",
  version: "1.2.0",
  category: "sales",
  icon: "Users",
  accent: "#3ECFCF",

  provides: ["crm.customer.lookup", "crm.activity.feed"],

  installRole: "ADMIN",

  permissions: [
    { key: "crm:contact:view", label: "View contacts", defaultRole: "EMPLOYEE" },
    { key: "crm:contact:edit", label: "Edit contacts", defaultRole: "EMPLOYEE" },
    { key: "crm:contact:delete", label: "Delete contacts", defaultRole: "MANAGER" },
    { key: "crm:lead:assign", label: "Assign leads", defaultRole: "MANAGER" },
    { key: "crm:export", label: "Export CRM data", defaultRole: "ADMIN" },
  ],

  nav: [
    { label: "Pipeline", href: "", icon: "GitBranch" },
    { label: "Companies", href: "/companies", icon: "Building2" },
    { label: "Contacts", href: "/contacts", icon: "Users" },
    { label: "Leads", href: "/leads", icon: "Target", requires: "crm:lead:assign" },
  ],

  data: {
    ownsModels: ["CrmCompany", "CrmContact", "CrmLead", "CrmActivity"],
    tenantScoped: true,
  },

  lifecycle: {
    async onInstall(ctx) {
      await ctx.settings.set("pipeline.stages", [
        "New", "Qualified", "Proposal", "Won", "Lost",
      ]);
      await ctx.log("installed");
    },
    async onUpgrade(ctx, from) {
      await ctx.log("upgraded", { from });
    },
  },

  entry: () => import("./ui/root"),
};
