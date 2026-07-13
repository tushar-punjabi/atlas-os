"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Loader2, Plug, Trash2, ArrowUp } from "lucide-react";
import { ModuleIcon } from "@/core/modules/icon";
import {
  installModule,
  uninstallModule,
  updateModule,
} from "@/server/actions/modules";
import type { MarketplaceEntry } from "@/core/modules/types";
import { cn } from "@/lib/cn";

/**
 * The card shows what the module WIRES INTO, not just what it does.
 *
 * Every app store shows an icon, a name, and an Install button. Atlas OS's
 * whole claim is that these things compose — so the composition is the
 * front of the card, not a detail page nobody opens. When Billing can't
 * install because CRM is missing, the card says so before you click.
 */
export function AppCard({ entry }: { entry: MarketplaceEntry }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { state } = entry;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "That didn't work.");
    });
  };

  const accent = entry.accent ?? "var(--color-cyan)";

  return (
    <article
      className={cn(
        "group relative flex flex-col rounded-[--radius-card] border bg-[--color-navy] p-5 transition-colors",
        state.installed
          ? "border-[--color-slate-2]"
          : "border-[--color-slate-2]/60 hover:border-[--color-slate-2]"
      )}
    >
      <header className="flex items-start gap-3.5">
        <span
          className="grid size-11 shrink-0 place-items-center rounded-xl"
          style={{ background: `${accent}1a`, color: accent }}
        >
          <ModuleIcon name={entry.icon} size={20} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[15px] font-medium">{entry.name}</h3>
            <span className="font-[family-name:--font-mono] text-[10px] text-[--color-muted]">
              {state.installedVersion ?? entry.version}
            </span>
            {state.updateAvailable && (
              <span className="rounded-full bg-[--color-warn]/15 px-1.5 py-0.5 text-[10px] font-medium text-[--color-warn]">
                {entry.version} available
              </span>
            )}
          </div>
          <p className="mt-1 text-[13px] leading-snug text-[--color-muted]">
            {entry.description}
          </p>
        </div>
      </header>

      {/* Signature: the capability wiring. */}
      <Wiring needs={entry.needs} provides={entry.provides} accent={accent} />

      {error && (
        <p role="alert" className="mt-3 text-[12px] leading-snug text-[--color-danger]">
          {error}
        </p>
      )}

      <footer className="mt-4 flex items-center gap-2 border-t border-[--color-slate-2] pt-4">
        {!state.installed ? (
          <button
            onClick={() => run(() => installModule(entry.slug))}
            disabled={pending}
            className="flex items-center gap-1.5 rounded-lg bg-[--color-cyan] px-3 py-1.5 text-[13px] font-medium text-[--color-navy] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {pending ? <Loader2 size={14} className="animate-spin" /> : <Plug size={14} />}
            Install
          </button>
        ) : (
          <>
            <Link
              href={`/m/${entry.slug}`}
              className="flex items-center gap-1.5 rounded-lg border border-[--color-slate-2] px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-[--color-slate-1]"
            >
              Open <ArrowUpRight size={14} />
            </Link>

            {state.updateAvailable && (
              <button
                onClick={() => run(() => updateModule(entry.slug))}
                disabled={pending}
                className="flex items-center gap-1.5 rounded-lg border border-[--color-warn]/40 px-3 py-1.5 text-[13px] font-medium text-[--color-warn] transition-colors hover:bg-[--color-warn]/10 disabled:opacity-50"
              >
                <ArrowUp size={14} /> Update
              </button>
            )}

            <button
              onClick={() => run(() => uninstallModule(entry.slug))}
              disabled={pending}
              aria-label={`Remove ${entry.name}`}
              className="ml-auto rounded-lg p-1.5 text-[--color-muted] transition-colors hover:bg-[--color-danger]/10 hover:text-[--color-danger] disabled:opacity-50"
            >
              {pending ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
            </button>

            <span className="flex items-center gap-1 text-[12px] text-[--color-cyan]">
              <Check size={13} /> Installed
            </span>
          </>
        )}
      </footer>
    </article>
  );
}

/**
 * Renders the module's edges in the capability graph. Reads as a circuit,
 * because that's what it is: what plugs into this, and what this plugs into.
 */
function Wiring({
  needs,
  provides,
  accent,
}: {
  needs?: string[];
  provides?: string[];
  accent: string;
}) {
  if (!needs?.length && !provides?.length) return null;

  return (
    <div className="mt-4 flex flex-col gap-1.5 rounded-lg bg-[--color-void]/60 px-3 py-2.5">
      {needs?.map((cap) => (
        <Edge key={cap} label={cap} direction="in" color="var(--color-warn)" />
      ))}
      {provides?.map((cap) => (
        <Edge key={cap} label={cap} direction="out" color={accent} />
      ))}
    </div>
  );
}

function Edge({
  label,
  direction,
  color,
}: {
  label: string;
  direction: "in" | "out";
  color: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <svg width="18" height="10" viewBox="0 0 18 10" aria-hidden className="shrink-0">
        <path
          d={direction === "in" ? "M17 5 H1" : "M1 5 H17"}
          className="wire"
          stroke={color}
          strokeWidth="1.25"
          fill="none"
        />
        <circle
          cx={direction === "in" ? 1 : 17}
          cy="5"
          r="2"
          fill={color}
        />
      </svg>
      <span className="font-[family-name:--font-mono] text-[10.5px] text-[--color-muted]">
        {direction === "in" ? "needs" : "gives"}
      </span>
      <span className="font-[family-name:--font-mono] text-[10.5px]" style={{ color }}>
        {label}
      </span>
    </div>
  );
}
