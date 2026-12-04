import { test, expect } from "@playwright/test";

// One registration for the whole journey: signups are rate-limited (5/min per IP), so per-test accounts would make
// the suite flaky when re-run back to back.
test("student journey: register, stay out of research, chat with the tutor, answer a quiz question", async ({ page }) => {
  await test.step("register and land in the student app", async () => {
    await page.goto("/register");
    await page.getByLabel("Name").fill("E2E Student");
    await page.getByLabel("Email").fill(`e2e-${Date.now()}@example.com`);
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: /create account/i }).click();
    await page.waitForURL("**/learn");
    await expect(page.getByRole("heading", { name: /E2E!/ })).toBeVisible();
  });

  await test.step("the research workspace redirects a student back to the student app", async () => {
    await page.goto("/dashboard");
    await page.waitForURL("**/learn");
  });

  await test.step("chat with the tutor; the conversation is saved", async () => {
    await page.goto("/learn/chat");
    await page.getByLabel("Message the tutor").fill("What is a base case?");
    await page.getByRole("button", { name: "Send message" }).click();
    await page.waitForURL(/\/learn\/chat\/[^/]+$/);

    const messages = page.getByRole("log", { name: "Messages" });
    await expect(messages.getByText("You said: What is a base case?")).toBeVisible();
    await expect(page.getByRole("button", { name: "Listen" }).first()).toBeVisible();

    await page.reload();
    await expect(messages.getByText("You said: What is a base case?")).toBeVisible();
  });

  await test.step("answer a practice quiz question and get instant feedback", async () => {
    await page.goto("/learn/quiz");
    await page.getByRole("button", { name: "Start quiz" }).click();
    await page.waitForURL(/\/learn\/quiz\/[^/]+$/);
    await page.getByRole("radiogroup", { name: "Answer options" }).getByRole("radio").first().click();
    await page.getByRole("button", { name: "Submit answer" }).click();
    await expect(page.getByText(/^(Correct!|Not quite)$/)).toBeVisible();
  });

  await test.step("progress shows the answer", async () => {
    await page.goto("/learn/progress");
    await expect(page.getByText("out of 1 answered")).toBeVisible();
  });
});
