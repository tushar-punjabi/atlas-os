import { AppCard } from "@/components/marketplace/app-card";
import { getMarketplace } from "@/server/actions/modules";

export const metadata = { title: "Marketplace — Atlas OS" };

export default async function MarketplacePage() {
  const entries = await getMarketplace();

  const installed = entries.filter((e) => e.state.installed);
  const available = entries.filter((e) => !e.state.installed);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-9">
        <h1 className="font-[family-name:--font-display] text-3xl">Marketplace</h1>
        <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-[--color-muted]">
          Install the capabilities you need. Each app declares what it plugs
          into, so nothing installs into a broken state.
        </p>
      </header>

      {installed.length > 0 && (
        <Section title="Installed" count={installed.length}>
          {installed.map((e) => (
            <AppCard key={e.slug} entry={e} />
          ))}
        </Section>
      )}

      <Section title="Available" count={available.length}>
        {available.map((e) => (
          <AppCard key={e.slug} entry={e} />
        ))}
      </Section>
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-10">
      <h2 className="mb-3.5 flex items-baseline gap-2 text-xs font-medium uppercase tracking-wider text-[--color-muted]">
        {title}
        <span className="font-[family-name:--font-mono] text-[--color-slate-2]">
          {count}
        </span>
      </h2>
      <div className="grid gap-3.5 md:grid-cols-2">{children}</div>
    </section>
  );
}
