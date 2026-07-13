import type { ModuleManifest } from "@/core/modules/types";

export const inventory: ModuleManifest = {
  slug: "inventory",
  name: "Inventory",
  description: "Know what's in stock, what's moving, and what's about to run out.",
  version: "0.4.0",
  category: "operations",
  icon: "Package",
  accent: "#E8A33D",

  provides: ["inventory.stock.lookup"],

  installRole: "ADMIN",

  permissions: [
    { key: "inventory:item:view", label: "View stock", defaultRole: "EMPLOYEE" },
    { key: "inventory:item:adjust", label: "Adjust stock", defaultRole: "MANAGER" },
    { key: "inventory:item:delete", label: "Delete items", defaultRole: "ADMIN" },
  ],

  nav: [
    { label: "Stock", href: "", icon: "Package" },
    { label: "Movements", href: "/movements", icon: "ArrowLeftRight" },
  ],

  data: {
    ownsModels: ["InventoryItem", "InventoryMovement"],
    tenantScoped: true,
  },

  entry: () => import("./ui/root"),
};
