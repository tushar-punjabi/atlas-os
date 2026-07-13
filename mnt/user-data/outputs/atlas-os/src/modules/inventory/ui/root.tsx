import type { ModulePageProps } from "@/core/modules/types";
import { inventory as manifest } from "../manifest";

/**
 * inventory module root.
 *
 * The module owns everything below this component: its own sub-routing
 * (via `segments`), its own queries, its own components. The core does not
 * reach in here, and this file does not reach out to the core beyond types.
 */
export default function Root({ segments, role }: ModulePageProps) {
  const page = segments[0] ?? "index";

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-8">
        <p className="text-xs uppercase tracking-wider text-[--color-muted]">
          {manifest.name}
        </p>
        <h1 className="mt-1 font-[family-name:--font-display] text-3xl capitalize">
          {page === "index" ? manifest.nav[0].label : page}
        </h1>
      </header>

      <div className="rounded-[--radius-card] border border-dashed border-[--color-slate-2] p-10 text-center">
        <p className="text-sm text-[--color-muted]">
          This module is wired into Atlas OS and rendering inside the core shell.
        </p>
        <p className="mt-1 font-[family-name:--font-mono] text-xs text-[--color-slate-2]">
          slug={manifest.slug} · v{manifest.version} · viewer={role.toLowerCase()}
        </p>
      </div>
    </div>
  );
}
