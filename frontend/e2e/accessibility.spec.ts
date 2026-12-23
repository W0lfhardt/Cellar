import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("demo landing screen passes automated WCAG 2.x A/AA rules", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const report = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(report.violations).toEqual([]);
});
