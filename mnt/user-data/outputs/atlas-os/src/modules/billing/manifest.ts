import type { ModuleManifest } from "@/core/modules/types";

/**
 * Billing — deliberately depends on CRM.
 *
 * An invoice needs a customer. Rather than Billing owning its own duplicate
 * customer table (the road to a monolith), it declares `needs` and the core
 * refuses to install it until something provides customer lookup.
 *
 * This is the dependency graph doing real work, not a diagram.
 */
export const billing: ModuleManifest = {
  slug: "billing",
  name: "Billing",
  description: "Send invoices, take payments, and chase what's overdue.",
  version: "0.9.0",
  category: "finance",
  icon: "Receipt",
  accent: "#8B7FD4",

  needs: ["crm.customer.lookup"],
  provides: ["billing.invoice.create"],

  installRole: "OWNER",

  permissions: [
    { key: "billing:invoice:view", label: "View invoices", defaultRole: "MANAGER" },
    { key: "billing:invoice:send", label: "Send invoices", defaultRole: "MANAGER" },
    { key: "billing:invoice:void", label: "Void invoices", defaultRole: "ADMIN" },
    { key: "billing:payment:refund", label: "Issue refunds", defaultRole: "OWNER" },
  ],

  nav: [
    { label: "Invoices", href: "", icon: "Receipt" },
    { label: "Payments", href: "/payments", icon: "CreditCard" },
    { label: "Overdue", href: "/overdue", icon: "AlarmClock" },
  ],

  data: {
    // Amounts are Decimal(12,2). If anyone ships a Float here, revert it.
    ownsModels: ["BillingInvoice", "BillingLineItem", "BillingPayment"],
    tenantScoped: true,
  },

  lifecycle: {
    async onInstall(ctx) {
      await ctx.settings.set("currency", "CLP");
      await ctx.settings.set("invoice.prefix", "ATL-");
      await ctx.log("installed");
    },
  },

  entry: () => import("./ui/root"),
};
