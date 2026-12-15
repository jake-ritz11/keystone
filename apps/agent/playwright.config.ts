import { defineConfig, devices } from "@playwright/test";

const PORT = 3212;

/** Behavior tests for the agent app, run against its production build with replays. */
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } },
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    port: PORT,
    // Set but empty, so a key in .env.local never reaches the tests: Next doesn't override a
    // variable that's already set. The tests cover replays and the no-key path, and spend nothing.
    env: { ANTHROPIC_API_KEY: "" },
    reuseExistingServer: !process.env.CI,
  },
});
