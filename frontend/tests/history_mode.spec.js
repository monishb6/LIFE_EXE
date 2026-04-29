const { test, expect } = require('@playwright/test');
const { MOCK_STORY, mockHistoryMode, skipTypewriter } = require('./helpers');

const ROUNDS = Array.from({ length: 6 }, (_, i) => MOCK_STORY(i + 1));

test.describe('History Mode', () => {
  test('history input screen renders with suggestions', async ({ page }) => {
    await page.goto('/');
    await page.locator('.mode-history').click();
    await expect(page.locator('.history-input-screen')).toBeVisible();
    await expect(page.locator('.h-input')).toBeVisible();
    await expect(page.locator('.sug-chip').first()).toBeVisible();
  });

  test('typing an event and pressing Enter starts history mode', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.h-input').fill('Cuban Missile Crisis');
    await page.keyboard.press('Enter');
    await expect(page.locator('.loading-screen')).toBeVisible();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.hud-hist')).toBeVisible();
  });

  test('clicking a suggestion chip starts history mode', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.sug-chip').first().click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
  });

  test('wiki link appears in HUD when wiki_title is returned', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.h-input').fill('Cuban Missile Crisis');
    await page.keyboard.press('Enter');
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.wiki-link')).toBeVisible();
    await expect(page.locator('.wiki-link')).toContainText('Cuban Missile Crisis');
  });

  test('completing all 6 rounds shows history debrief', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.h-input').fill('Cuban Missile Crisis');
    await page.keyboard.press('Enter');
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 6; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      if (r < 6) await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.debrief-tag-hist')).toContainText('HISTORY REPORT');
  });

  test('history debrief navigates through all 6 sections', async ({ page }) => {
    await mockHistoryMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-history').click();
    await page.locator('.h-input').fill('Cuban Missile Crisis');
    await page.keyboard.press('Enter');
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 6; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      if (r < 6) await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });

    for (let i = 0; i < 5; i++) {
      await page.locator('.btn-ghost-hist').click();
    }

    await expect(page.locator('.btn-hist.btn-primary')).toContainText('PLAY ANOTHER EVENT');
  });
});
