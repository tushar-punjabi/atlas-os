import type { NextConfig } from "next";

const config: NextConfig = {
  experimental: { typedRoutes: true },
  // Modules are lazily imported by the host route, so they code-split
  // automatically. Don't add them to optimizePackageImports — that would
  // pull module code into the core bundle and defeat the architecture.
};

export default config;
