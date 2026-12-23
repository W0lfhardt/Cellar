import { test, expect } from "@playwright/test";
test("receives stock, creates and fulfils an order", async ({ page }) => {
  await page.goto("/?demo=1");
  await expect(
    page.getByRole("heading", { name: "Your cellar, in order." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Catalogue", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Test Mead");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("cell", { name: "Test Mead" })).toBeVisible();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await page
    .getByLabel("Product", { exact: true })
    .selectOption({ label: "Test Mead" });
  await page.getByLabel("Lot number").fill("TEST-01");
  await page.getByLabel("Quantity", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Receive batch" }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "TEST-01" }),
  ).toContainText("12");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page.getByLabel("Customer reference").fill("Test customer");
  await page
    .getByLabel("Product", { exact: true })
    .selectOption({ label: "Test Mead" });
  await page.getByLabel("Quantity", { exact: true }).fill("3");
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("CONFIRMED", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "TEST-01" });
  await expect(row.getByRole("cell").nth(3)).toHaveText("3");
  await expect(row.getByRole("cell").nth(4)).toHaveText("9");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page.getByRole("button", { name: "Prepare", exact: true }).click();
  await page.getByRole("button", { name: "Ship", exact: true }).click();
  await expect(page.getByText("SHIPPED", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await expect(row.getByRole("cell").nth(2)).toHaveText("9");
  await expect(row.getByRole("cell").nth(3)).toHaveText("0");
  await page.getByRole("button", { name: "Reset data" }).click();
  await expect(page.getByText("TEST-01", { exact: true })).toHaveCount(0);
});
test("local app does not open a fake admin session", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Explore with fictional data instead" }),
  ).toBeVisible();
});
