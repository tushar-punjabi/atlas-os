/**
 * Atlas OS — Container Provider
 *
 * The PRD says "simulate installation, add Docker later without rewriting."
 * The way you actually earn that is by making the core depend on this
 * interface and never on Docker. Today the only implementation runs modules
 * in-process. Tomorrow a DockerProvider implements the same six methods.
 *
 * Note the deliberate absence of anything Docker-shaped in this file:
 * no image names, no ports, no compose files. If those leak into the
 * interface, the abstraction is fake and the rewrite is coming.
 */

export type ContainerStatus =
  | "not_installed"
  | "installing"
  | "running"
  | "stopped"
  | "failed";

export interface ContainerHandle {
  slug: string;
  status: ContainerStatus;
  version: string;
  /** Where the core proxies UI/API requests. In-process modules use a path. */
  endpoint: string;
  startedAt: Date | null;
}

export interface LogLine {
  at: Date;
  level: "info" | "warn" | "error";
  message: string;
}

export interface ContainerProvider {
  install(slug: string, version: string): Promise<ContainerHandle>;
  remove(slug: string): Promise<void>;
  start(slug: string): Promise<ContainerHandle>;
  stop(slug: string): Promise<ContainerHandle>;
  restart(slug: string): Promise<ContainerHandle>;
  logs(slug: string, limit?: number): Promise<LogLine[]>;
  status(slug: string): Promise<ContainerHandle | null>;
}

/**
 * In-process provider. Modules are TypeScript in the same Next.js app, so
 * "installing" means: mark it installed, hand back a route path.
 *
 * This is honest about what it is. It is not a fake Docker.
 */
export class InProcessProvider implements ContainerProvider {
  private handles = new Map<string, ContainerHandle>();
  private logbook = new Map<string, LogLine[]>();

  private write(slug: string, level: LogLine["level"], message: string) {
    const lines = this.logbook.get(slug) ?? [];
    lines.push({ at: new Date(), level, message });
    this.logbook.set(slug, lines.slice(-500));
  }

  async install(slug: string, version: string): Promise<ContainerHandle> {
    this.write(slug, "info", `Installing ${slug}@${version}`);
    const handle: ContainerHandle = {
      slug,
      status: "running",
      version,
      endpoint: `/m/${slug}`,
      startedAt: new Date(),
    };
    this.handles.set(slug, handle);
    this.write(slug, "info", `Ready at ${handle.endpoint}`);
    return handle;
  }

  async remove(slug: string): Promise<void> {
    this.handles.delete(slug);
    this.write(slug, "info", `Removed ${slug}`);
  }

  async start(slug: string): Promise<ContainerHandle> {
    return this.transition(slug, "running");
  }

  async stop(slug: string): Promise<ContainerHandle> {
    return this.transition(slug, "stopped");
  }

  async restart(slug: string): Promise<ContainerHandle> {
    await this.stop(slug);
    return this.start(slug);
  }

  async logs(slug: string, limit = 100): Promise<LogLine[]> {
    return (this.logbook.get(slug) ?? []).slice(-limit);
  }

  async status(slug: string): Promise<ContainerHandle | null> {
    return this.handles.get(slug) ?? null;
  }

  private transition(slug: string, status: ContainerStatus): ContainerHandle {
    const existing = this.handles.get(slug);
    if (!existing) throw new Error(`Module not installed: ${slug}`);
    const next: ContainerHandle = {
      ...existing,
      status,
      startedAt: status === "running" ? new Date() : null,
    };
    this.handles.set(slug, next);
    this.write(slug, "info", `Status → ${status}`);
    return next;
  }
}

/** Swap this line — and only this line — the day Docker lands. */
export const containers: ContainerProvider = new InProcessProvider();
