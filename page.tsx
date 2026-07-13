import Link from "next/link";
import { requireOrg } from "@/core/auth/guard";
import { prisma } from "@/lib/db";
import { getMarketplace } from "@/server/actions/modules";
import { ModuleIcon } from "@/core/modules/icon";

export const metadata = { title: "Dashboard — Atlas OS" };

/**
 * The PRD asks for Revenue / Customers / Storage widgets on day one.
 *
 * Those are lies until the modules that own that data are installed — and a
 * dashboard that shows $0 revenue because Billing isn't installed teaches
 * users to distrust the dashboard. So: the dashboard reports on the SYSTEM
 * (what's running, what's wired, what happened), and modules contribute
 * their own widgets once they exist.
 *
 * Draggable widgets are Phase 3. They are a nice-to-have that costs a week.
 */
export default async function DashboardPage() {
  const ctx = await requireOrg();

  const [entries, events] = await Promise.all([
    getMarketplace(),
    prisma.auditEvent.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { at: "desc" },
      take: 6,
      select: { id: true, event: true, at: true, actor: { select: { name: true } } },
    }),
  ]);

  const installed = entries.filter((e) => e.state.installed);
  const updates = installed.filter((e) => e.state.updateAvailable);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-9">
        <h1 className="font-[family-name:--font-display] text-3xl">
          Good to see you
        </h1>
        <p className="mt-1.5 text-sm text-[--color-muted]">
          {installed.length === 0
            ? "Nothing is running yet."
            : `${installed.length} app${installed.length > 1 ? "s" : ""} running${
                updates.length ? ` · ${updates.length} update${updates.length > 1 ? "s" : ""} waiting` : ""
              }`}
        </p>
      </header>

      {installed.length === 0 ? (
        <div className="rounded-[--radius-card] border border-[--color-slate-2] bg-[--color-navy] p-10 text-center">
          <p className="font-[family-name:--font-display] text-xl">
            An empty Atlas
          </p>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[--color-muted]">
            Atlas OS ships with nothing turned on. Pick the capabilities your
            business actually runs on and install those.
          </p>
          <Link
            href="/marketplace"
            className="mt-5 inline-block rounded-lg bg-[--color-cyan] px-4 py-2 text-sm font-medium text-[--color-navy] hover:opacity-90"
          >
            Open the marketplace
          </Link>
        </div>
      ) : (
        <section className="mb-10">
          <h2 className="mb-3.5 text-xs font-medium uppercase tracking-wider text-[--color-muted]">
            Running
          </h2>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {installed.map((m) => (
              <Link
                key={m.slug}
                href={`/m/${m.slug}`}
                className="rounded-[--radius-card] border border-[--color-slate-2] bg-[--color-navy] p-4 transition-colors hover:border-[--color-cyan]/40"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="grid size-9 place-items-center rounded-lg"
                    style={{
                      background: `${m.accent ?? "#3ECFCF"}1a`,
                      color: m.accent ?? "#3ECFCF",
                    }}
                  >
                    <ModuleIcon name={m.icon} size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.name}</p>
                    <p className="font-[family-name:--font-mono] text-[10px] text-[--color-muted]">
                      v{m.state.installedVersion}
                      {m.state.updateAvailable && (
                        <span className="text-[--color-warn]"> · update ready</span>
                      )}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3.5 text-xs font-medium uppercase tracking-wider text-[--color-muted]">
          Recent activity
        </h2>
        {events.length === 0 ? (
          <p className="text-sm text-[--color-muted]">
            Nothing has happened yet. Activity from every app lands here.
          </p>
        ) : (
          <ul className="divide-y divide-[--color-slate-2] rounded-[--radius-card] border border-[--color-slate-2] bg-[--color-navy]">
            {events.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                <code className="font-[family-name:--font-mono] text-[11px] text-[--color-cyan]">
                  {e.event}
                </code>
                <span className="ml-auto text-[11px] text-[--color-muted]">
                  {e.actor?.name ?? "System"} ·{" "}
                  {e.at.toLocaleString("en-GB", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
