import type { NextConfig } from "next";

const config: NextConfig = {
  // The packages ship TypeScript source, so Next compiles them along with the app.
  transpilePackages: ["@keystone-ui/tokens", "@keystone-ui/ui", "@keystone-ui/agent-core", "@keystone-ui/mcp"],
  // Every component and write-up has a Markdown twin for agents, at its own URL plus ".md".
  async rewrites() {
    return [
      { source: "/components/:slug([a-z-]+).md", destination: "/md/components/:slug" },
      { source: "/writing/:slug([a-z0-9-]+).md", destination: "/md/writing/:slug" },
    ];
  },
};

export default config;
