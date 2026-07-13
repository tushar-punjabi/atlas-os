"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutGrid, Store, Settings, Menu, X } from "lucide-react";
import { ModuleIcon } from "@/core/modules/icon";
import { cn } from "@/lib/cn";

/**
 * The sidebar has exactly three hardcoded links. Everything below the rule
 * is generated from installed manifests.
 *
 * If you ever need to edit this file to add a module, the module system has
 * failed. That's the test.
 */

export interface NavModule {
  slug: string;
  name: string;
  icon: string;
  accent?: string;
  nav: { label: string; href: string; icon: string; requires?: string }[];
}

const CORE = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutGrid },
  { label: "Marketplace", href: "/marketplace", icon: Store },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar({
  modules,
  orgName,
}: {
  modules: NavModule[];
  orgName: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close menu" : "Open menu"}
        className="fixed left-4 top-4 z-50 rounded-lg border border-[--color-slate-2] bg-[--color-navy] p-2 md:hidden"
      >
        {open ? <X size={18} /> : <Menu size={18} />}
      </button>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[--color-slate-2] bg-[--color-navy] px-3 py-5 transition-transform md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="mb-7 px-3 pt-8 md:pt-0">
          <p className="font-[family-name:--font-display] text-xl leading-none text-[--color-ink]">
            Atlas
          </p>
          <p className="mt-1 truncate text-xs text-[--color-muted]">{orgName}</p>
        </div>

        <nav className="flex flex-col gap-0.5">
          {CORE.map(({ label, href, icon: Icon }) => (
            <Item
              key={href}
              href={href}
              label={label}
              active={pathname === href}
              icon={<Icon size={16} />}
            />
          ))}
        </nav>

        <div className="my-5 border-t border-[--color-slate-2]" />

        {modules.length === 0 ? (
          // An empty screen is an invitation to act.
          <div className="px-3">
            <p className="text-xs leading-relaxed text-[--color-muted]">
              No apps installed yet.
            </p>
            <Link
              href="/marketplace"
              className="mt-2 inline-block text-xs text-[--color-cyan] hover:underline"
            >
              Browse the marketplace →
            </Link>
          </div>
        ) : (
          <nav className="flex flex-col gap-4 overflow-y-auto">
            {modules.map((m) => (
              <div key={m.slug}>
                <p className="mb-1 flex items-center gap-2 px-3 text-[11px] font-medium uppercase tracking-wider text-[--color-muted]">
                  <span
                    className="size-1.5 rounded-full"
                    style={{ background: m.accent ?? "var(--color-cyan)" }}
                  />
                  {m.name}
                </p>
                {m.nav.map((n) => {
                  const href = `/m/${m.slug}${n.href}`;
                  return (
                    <Item
                      key={href}
                      href={href}
                      label={n.label}
                      active={pathname === href}
                      icon={<ModuleIcon name={n.icon} size={16} />}
                    />
                  );
                })}
              </div>
            ))}
          </nav>
        )}
      </aside>
    </>
  );
}

function Item({
  href,
  label,
  icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
        active
          ? "bg-[--color-slate-1] text-[--color-ink]"
          : "text-[--color-muted] hover:bg-[--color-slate-1]/60 hover:text-[--color-ink]"
      )}
    >
      <span className={active ? "text-[--color-cyan]" : ""}>{icon}</span>
      {label}
    </Link>
  );
}
