import { expect, test } from "@playwright/test";

import { waitForAnimations } from "../helpers/animations";
import { installMockBridge } from "../helpers/bridge";

test("Bestie Feed triages cards and opens item-scoped floating conversations", async ({
  page,
}) => {
  await installMockBridge(page);
  await page.goto("/");

  await page.getByTestId("open-bestie-feed").click();
  await expect(page).toHaveURL(/#\/\?view=bestie$/);
  await expect(
    page.getByRole("heading", { name: /what your Bestie/i }),
  ).toBeVisible();
  await expect(page.locator("[data-bestie-kind]")).toHaveCount(3);

  await page.getByTestId("bestie-filter-messages").click();
  await expect(page.locator("[data-bestie-kind]")).toHaveCount(1);
  await page.getByTestId("bestie-filter-all").click();

  const messageCard = page.getByTestId("bestie-card-bestie-dessa-update");
  await messageCard.getByTestId("bestie-snooze-bestie-dessa-update").click();
  await expect(page.locator("[data-bestie-kind]")).toHaveCount(2);
  await expect(page.getByTestId("bestie-snooze-notice")).toContainText(
    "Snoozed",
  );
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("[data-bestie-kind]")).toHaveCount(3);

  const replyTrigger = page.getByTestId("bestie-reply-bestie-dessa-update");
  await replyTrigger.click();
  const replyPanel = page.getByTestId("bestie-reply-panel");
  await expect(replyPanel).toContainText("Reply in #dessa-learning");
  await expect(page.getByTestId("bestie-panel-input")).toBeFocused();
  await page
    .getByTestId("bestie-panel-input")
    .fill("I’ll share the update today.");
  await page.getByRole("button", { name: "Add reply" }).click();
  await expect(replyPanel.locator('[data-author="you"]')).toContainText(
    "I’ll share the update today.",
  );
  await page.keyboard.press("Escape");
  await expect(replyPanel).toHaveCount(0);
  await expect(replyTrigger).toBeFocused();

  await page.getByTestId("bestie-chat-bestie-pr-6699").click();
  const chatPanel = page.getByTestId("bestie-chat-panel");
  await expect(chatPanel).toContainText("Bestie · About this item");
  await page
    .getByTestId("bestie-panel-input")
    .fill("Why is this ranked second?");
  await page.getByRole("button", { name: "Ask Bestie" }).click();
  await expect(chatPanel.locator('[data-author="bestie"]')).toHaveCount(2);

  await page.keyboard.press("Escape");
  await page.getByTestId("bestie-open-inbox").click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByTestId("home-inbox")).toBeVisible();
});

test("captures the Bestie Feed prototype", async ({ page }) => {
  await page.setViewportSize({ height: 1100, width: 1440 });
  await installMockBridge(page);
  await page.goto("/#/?view=bestie");
  await expect(page.getByTestId("bestie-feed")).toBeVisible();
  await waitForAnimations(page);
  await page.screenshot({
    path: "test-results/bestie-feed/01-ranked-cards.png",
  });

  await page.getByTestId("bestie-chat-bestie-pr-6699").click();
  await expect(page.getByTestId("bestie-chat-panel")).toBeVisible();
  await waitForAnimations(page);
  await page.screenshot({
    path: "test-results/bestie-feed/02-item-scoped-bestie-chat.png",
  });
});
