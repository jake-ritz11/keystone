import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const status = (page: Page) => page.getByRole("status").filter({ hasText: /Working|Waiting|Done|Stopped|Something/ }).first();

async function open(page: Page) {
  await page.goto("/?speed=fast");
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

async function setVariants(page: Page, choices: { planning?: string; visibility?: string; approval?: string }) {
  await page.getByRole("button", { name: "Variants" }).click();
  const dialog = page.getByRole("dialog", { name: "Interaction variants" });
  if (choices.planning) await dialog.getByLabel("Planning").selectOption({ label: choices.planning });
  if (choices.visibility) await dialog.getByLabel("Tool calls").selectOption({ label: choices.visibility });
  if (choices.approval) await dialog.getByLabel("Approval").selectOption({ label: choices.approval });
  await dialog.getByRole("button", { name: "Start new session" }).click();
}

const startTask = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(title) }).click();
const conversation = (page: Page) => page.getByRole("list", { name: "Conversation" });

test("every task has a replay, so each one runs without a key", async ({ page }) => {
  await open(page);
  for (const name of [/Fix the pricing table/, /Fix the broken link/, /Add a dark mode/, /Fix accessibility problems/]) {
    await expect(page.getByRole("button", { name })).toBeEnabled();
  }
});

test("the start screen shows the site, and its choices set how the session runs", async ({ page }) => {
  await open(page);
  const site = page.frameLocator('iframe[title="Preview of index.html"]');
  await expect(site.locator("h1")).toHaveText("Notes that stay out of the way");
  // The site's missing screenshot is a placeholder, not a request to the app for a file it lacks.
  await expect(site.locator("img")).toHaveAttribute("src", /^data:image\/svg\+xml,/);

  await page.getByRole("main").getByLabel("Planning").selectOption({ label: "Plan first" });
  await startTask(page, "Fix the broken link");
  await expect(page.getByRole("button", { name: "Approve plan" })).toBeVisible();
});

test("dark mode: the preview shows the site's own dark mode", async ({ page }) => {
  await open(page);
  await setVariants(page, { approval: "Apply automatically" });
  await startTask(page, "Add a dark mode");
  await expect(status(page)).toHaveText("Done");
  const frame = page.frameLocator('iframe[title="Preview of index.html"]');
  const bg = () => frame.locator("body").evaluate((b) => getComputedStyle(b).backgroundColor);
  expect(await bg()).toBe("rgb(255, 255, 255)");
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect.poll(bg).toBe("rgb(22, 24, 29)");
});

test("approve each edit: the run waits, approval applies it, the run finishes", async ({ page }) => {
  await open(page);
  await startTask(page, "Fix the broken link");
  await expect(status(page)).toHaveText("Waiting for you");
  const diff = page.getByRole("region", { name: "index.html", exact: true });
  await expect(diff).toContainText('Added: <a href="about.html">About</a>');
  await diff.getByRole("button", { name: "Approve" }).click();
  await expect(status(page)).toHaveText("Done");
  await expect(conversation(page)).toContainText("Fixed the About link");
  // The plan finished complete.
  await expect(page.getByRole("region", { name: "Plan" }).getByText("Done:")).toHaveCount(2);
  // And the workspace shows the change.
  await page.getByRole("tab", { name: /Changes/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText('<a href="about.html">About</a>');
});

test("links in the preview open the workspace's pages, so the broken link and its fix both show", async ({ page }) => {
  await open(page);
  await startTask(page, "Fix the broken link");
  await expect(status(page)).toHaveText("Waiting for you");
  const pageSelect = page.getByRole("combobox", { name: "Page" });
  const link = (name: string) => page.frameLocator('iframe[title^="Preview of"]:not([aria-hidden])').getByRole("link", { name, exact: true });

  // Before the fix, About points at a page the workspace doesn't have.
  await link("About").click();
  await expect(page.locator('iframe[title="Preview of abuot.html"]')).toBeVisible();
  await expect(page.frameLocator('iframe[title="Preview of abuot.html"]').locator("body")).toContainText("This page doesn't exist.");
  await expect(pageSelect).toHaveValue("abuot.html");

  await pageSelect.selectOption("index.html");
  await page.getByRole("region", { name: "index.html", exact: true }).getByRole("button", { name: "Approve" }).click();
  await expect(status(page)).toHaveText("Done");

  // After it, About opens the about page, still inside the preview.
  await link("About").click();
  await expect(pageSelect).toHaveValue("about.html");
  await expect(page.frameLocator('iframe[title="Preview of about.html"]').locator("h1")).toBeVisible();
  // And Home comes back.
  await page.frameLocator('iframe[title="Preview of about.html"]').getByRole("link", { name: "Home", exact: true }).click();
  await expect(pageSelect).toHaveValue("index.html");
});

test("a finished session sums up what changed and offers the diff; a replay says it's recorded", async ({ page }) => {
  await open(page);
  await startTask(page, "Fix the broken link");
  await expect(page.getByText("Recorded session")).toBeVisible();
  await expect(status(page)).toHaveText("Waiting for you");
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(status(page)).toHaveText("Done");

  const summary = page.getByRole("region", { name: "1 file changed" });
  await expect(summary).toContainText("index.html");
  await expect(summary).toContainText("1 added, 1 removed");
  await expect(summary).toContainText("Edits: 1 kept.");
  const download = summary.getByRole("link", { name: "Download the diff" });
  await expect(download).toHaveAttribute("download", "changes.diff");
  const diff = decodeURIComponent((await download.getAttribute("href"))!.split(",").slice(1).join(","));
  expect(diff).toContain('-        <a href="abuot.html">About</a>');
  expect(diff).toContain('+        <a href="about.html">About</a>');

  // Restart is there throughout a replay, and starts the same task over.
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await expect(status(page)).toHaveText("Waiting for you");
  await expect(summary).toHaveCount(0);
});

test("a checkpoint previews what restoring undoes, then puts the files back and keeps the conversation", async ({ page }) => {
  await open(page);
  await startTask(page, "Fix the broken link");
  const checkpoint = page.getByText(/^Checkpoint:/);
  // Nothing to restore until an edit lands and the run is over.
  await expect(status(page)).toHaveText("Waiting for you");
  await expect(checkpoint).toHaveCount(0);
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(status(page)).toHaveText("Done");

  await expect(checkpoint).toHaveText("Checkpoint: 1 change since");
  await checkpoint.click();
  const conversation = page.getByRole("list", { name: "Conversation" });
  await expect(conversation).toContainText("Edit index.html +1 −1");
  const entries = await conversation.locator(":scope > li").count();
  await page.getByRole("button", { name: "Restore files to here" }).press("Enter");

  // The edit is undone, the conversation is all still there, and focus lands on what happened.
  const notice = conversation.getByText(/^Files restored to how they were before “Someone reported/);
  await expect(notice).toBeFocused();
  await expect(notice).toContainText("1 change undone.");
  await expect(conversation.locator(":scope > li")).toHaveCount(entries + 1);
  await expect(checkpoint).toHaveCount(0);
  await expect(page.getByRole("region", { name: "No files changed" })).toContainText("Edits: 1 undone.");
});

test("rejecting an edit sends the reason back and changes nothing", async ({ page }) => {
  await open(page);
  await startTask(page, "Fix the broken link");
  const diff = page.getByRole("region", { name: "index.html", exact: true });
  await diff.getByRole("button", { name: "Reject" }).click();
  await page.getByLabel("Why? (optional)").fill("Link to the pricing page instead");
  await page.getByRole("button", { name: "Reject edit" }).click();
  await expect(diff).toContainText("Rejected");
  await expect(page.getByText("Your reason: Link to the pricing page instead")).toBeVisible();
  await page.getByRole("tab", { name: /Changes/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText("No changes yet.");
});

test("plan first: nothing runs until the plan is approved", async ({ page }) => {
  await open(page);
  await setVariants(page, { planning: "Plan first" });
  await startTask(page, "Fix the broken link");
  const plan = page.getByRole("region", { name: "Plan" });
  await expect(plan.getByText("Waiting for your approval")).toBeVisible();
  await plan.getByLabel("Anything to change? (optional)").fill("Check about.html too");
  await plan.getByRole("button", { name: "Approve plan" }).click();
  await expect(status(page)).toHaveText("Waiting for you");
  await page.getByRole("region", { name: "index.html", exact: true }).getByRole("button", { name: "Approve" }).click();
  await expect(status(page)).toHaveText("Done");
});

test("review at the end: edits apply as it works, then wait for review", async ({ page }) => {
  await open(page);
  await setVariants(page, { approval: "Review at the end" });
  await startTask(page, "Fix the pricing table on phones");
  await expect(status(page)).toHaveText("Done. Review the changes.");
  await expect(page.getByRole("region", { name: "Review 4 changes" })).toBeVisible();
  const review = page.getByRole("region", { name: /^Review \d+ changes?$/ });
  await review.getByRole("button", { name: "Undo" }).first().click();
  await expect(page.getByRole("region", { name: "Review 3 changes" })).toBeVisible();
  await review.getByRole("button", { name: "Keep the rest" }).click();
  await expect(status(page)).toHaveText("Done");
});

test("apply automatically: edits land at once and can be undone", async ({ page }) => {
  await open(page);
  await setVariants(page, { approval: "Apply automatically" });
  await startTask(page, "Fix the broken link");
  await expect(status(page)).toHaveText("Done");
  const diff = page.getByRole("region", { name: "index.html", exact: true });
  await diff.getByRole("button", { name: "Undo" }).click();
  await expect(diff).toContainText("Undone");
  await page.getByRole("tab", { name: /Changes/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText("No changes yet.");
});

test("visibility variants draw the same run differently", async ({ page }) => {
  await open(page);
  await setVariants(page, { visibility: "Narrative", approval: "Apply automatically" });
  await startTask(page, "Fix the broken link");
  await expect(status(page)).toHaveText("Done");
  await expect(conversation(page)).toContainText("Updated the plan, listed the files and searched once");
  await expect(conversation(page).getByText("Read index.html")).toHaveCount(0);

  // Changing variants mid-session restarts the same task under the new ones.
  await setVariants(page, { visibility: "Outcomes only", approval: "Apply automatically" });
  await expect(status(page)).toHaveText("Done");
  await expect(conversation(page).getByText(/Listed the files|Searched for/)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "index.html", exact: true })).toBeVisible();
});

test("Stop answers every pending edit and lets you carry on", async ({ page }) => {
  await open(page);
  await startTask(page, "Fix the pricing table on phones");
  await expect(status(page)).toHaveText("Waiting for you");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(status(page)).toHaveText("Stopped");
  await expect(conversation(page).getByText("Rejected")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
});

test("preview: page, before and after, and phone width", async ({ page }) => {
  await open(page);
  await setVariants(page, { approval: "Apply automatically" });
  await startTask(page, "Fix the pricing table on phones");
  await expect(status(page)).toHaveText("Done");
  const frame = page.frameLocator('iframe[title="Preview of index.html"]');
  await expect(frame.locator(".plans-scroll")).toHaveCount(1);
  await page.getByRole("radio", { name: "Before" }).click();
  await expect(frame.locator(".plans-scroll")).toHaveCount(0);
  await page.getByRole("radio", { name: "Phone" }).click();
  await expect(page.getByRole("radio", { name: "Phone" })).toHaveAttribute("aria-checked", "true");
  const width = await page.locator('iframe[title="Preview of index.html"]').evaluate((f) => f.getBoundingClientRect().width);
  expect(width).toBeLessThanOrEqual(390);
});

for (const theme of ["light", "dark"] as const) {
  test(`no axe violations in ${theme}: picker and a session awaiting review`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await open(page);
    const scan = async () => {
      const { violations } = await new AxeBuilder({ page }).exclude("iframe").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
    };
    expect(await scan()).toEqual([]);
    await startTask(page, "Fix the pricing table on phones");
    await expect(status(page)).toHaveText("Waiting for you");
    expect(await scan()).toEqual([]);
  });
}

test("the app fits the window on desktop and never scrolls sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await open(page);
  await startTask(page, "Fix the pricing table on phones");
  await expect(status(page)).toHaveText("Waiting for you");
  const overflow = () =>
    page.evaluate(() => ({
      y: document.documentElement.scrollHeight - window.innerHeight,
      // The root reserves a scrollbar gutter, which can leave scrollWidth short of clientWidth;
      // only a positive difference is a sideways scroll.
      x: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    }));
  expect(await overflow()).toEqual({ y: 0, x: 0 });
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await overflow()).x).toBe(0);
  // Review buttons wrap below the file name instead of running off the right edge.
  for (const button of await page.getByRole("button", { name: "Approve" }).all()) {
    const box = (await button.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
});
