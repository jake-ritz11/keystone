import { expect, test } from "@playwright/test";
import { COMPONENTS } from "@keystone-ui/ui/docs";
import { SITE, WRITING } from "../app/_docs/registry";

// Plain HTTP: these are files for agents, so one engine is enough.
test.skip(({ browserName }) => browserName !== "chromium");

test("llms.txt is served as text and every link in it resolves", async ({ request }) => {
  const res = await request.get("/llms.txt");
  expect(res.headers()["content-type"]).toContain("text/plain");
  // Absolute links to the deployed site; fetch each from this server instead.
  const links = [...(await res.text()).matchAll(/\]\(([^)]+)\)/g)]
    .map((m) => m[1]!)
    .filter((href) => href.startsWith(SITE))
    .map((href) => href.slice(SITE.length));
  expect(links.length).toBe(COMPONENTS.length + WRITING.length + 2);
  for (const path of links) expect((await request.get(path)).status(), path).toBe(200);
});

test("each page's Markdown is at its own URL plus .md, and the page links to it", async ({ page, request }) => {
  const res = await request.get("/components/dialog.md");
  expect(res.headers()["content-type"]).toContain("text/markdown");
  expect(await res.text()).toMatch(/^# Dialog\n/);
  expect((await request.get("/components/nothing.md")).status()).toBe(404);

  await page.goto("/writing/decisions");
  await page.getByRole("link", { name: "View as Markdown" }).click();
  await expect(page).toHaveURL(/\/writing\/decisions\.md$/);
  await expect(page.locator("body")).toContainText("# Decisions");
});

test("tokens.json is the W3C format the package ships", async ({ request }) => {
  const tokens = await (await request.get("/tokens.json")).json();
  expect(tokens.palette.$type).toBe("color");
  expect(tokens.palette.neutral["0"].$value.hex).toBe("#ffffff");
});
