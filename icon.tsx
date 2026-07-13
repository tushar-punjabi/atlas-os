"use client";

import * as Lucide from "lucide-react";
import type { LucideProps } from "lucide-react";

/**
 * Resolves a manifest's icon name to a component at RENDER time.
 *
 * Why not just have manifests export the component? Because manifests must
 * stay serialisable — the day they come from a registry API instead of a
 * TS import, `icon` will be a string in JSON. Designing for that now costs
 * nothing; retrofitting it costs a refactor.
 */
export function ModuleIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = (Lucide as unknown as Record<string, React.ComponentType<LucideProps>>)[name];
  const Fallback = Lucide.Box;
  const Resolved = Icon ?? Fallback;
  return <Resolved {...props} />;
}
