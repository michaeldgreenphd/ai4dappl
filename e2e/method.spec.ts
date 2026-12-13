import { expect, test } from "@playwright/test";

const visits = [["Admin", "/admin"], ["Clinician", "/review"], ["Tester", "/chat"]] as const;

for (const [role, landing] of visits) {
  test(`${role} can follow the method from the menu to the agreement section`, async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill(`method-${role.toLowerCase()}-${Date.now()}`);
    await page.getByLabel("Password").fill("any-password");
    await page.getByRole("radio", { name: role }).check();
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`**${landing}`);
    const nav = page.getByRole("navigation", { name: "Main" });
    await nav.getByRole("link", { name: "Method" }).press("Enter");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(/measure failures/);
    await expect(main).not.toContainText("Adda");
    await expect(main).toContainText("Under-trusting");
    if (role === "Tester") {
      await expect(main.getByRole("link", { name: /taxonomy/ })).toHaveCount(0);
    } else {
      await expect(main).toContainText("A3 Wrong venue");
      await expect(main).toContainText("B1 Narrator reliability misjudged");
    }
    await main.getByRole("link", { name: "Agreement by category" }).press("Enter");
    await expect(main.getByRole("heading", { name: /agreement figures/ })).toBeFocused();
    const words = (await main.innerText()).split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token));
    expect(words.length).toBeLessThanOrEqual(450);
  });
}
