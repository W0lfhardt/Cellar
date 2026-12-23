import { test, expect } from "@playwright/test";
test("authenticated Spring API: receive, reserve, ship and persist", async ({
  page,
}) => {
  await page.goto("/");
  const email = process.env["BOOTSTRAP_ADMIN_EMAIL"];
  const password = process.env["BOOTSTRAP_ADMIN_PASSWORD"];
  if (!email || !password)
    throw Error("Isolated CI admin credentials are required.");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Your cellar, in order." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Catalogue", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Live Test Mead");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(
    page.getByRole("cell", { name: "Live Test Mead" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await page
    .getByLabel("Product", { exact: true })
    .selectOption({ label: "Live Test Mead" });
  await page.getByLabel("Lot number").fill("LIVE-01");
  await page.getByLabel("Quantity", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Receive batch" }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "LIVE-01" }),
  ).toContainText("12");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page.getByLabel("Customer reference").fill("Live Test customer");
  await page
    .getByLabel("Product", { exact: true })
    .selectOption({ label: "Live Test Mead" });
  await page.getByLabel("Quantity", { exact: true }).fill("3");
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("CONFIRMED", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "LIVE-01" });
  await expect(row.getByRole("cell").nth(3)).toHaveText("3");
  await expect(row.getByRole("cell").nth(4)).toHaveText("9");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page.getByRole("button", { name: "Prepare", exact: true }).click();
  await page.getByRole("button", { name: "Ship", exact: true }).click();
  await expect(page.getByText("SHIPPED", { exact: true }).last()).toBeVisible();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await expect(row.getByRole("cell").nth(2)).toHaveText("9");
  await expect(row.getByRole("cell").nth(3)).toHaveText("0");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await expect(row.getByRole("cell").nth(2)).toHaveText("9");
});
