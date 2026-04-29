const { test, expect } = require('@playwright/test');
const { MOCK_STORY, mockLifeMode, skipTypewriter } = require('./helpers');

const ROUNDS = Array.from({ length: 7 }, (_, i) => MOCK_STORY(i + 1));

test.describe('Life Mode', () => {
  test('mode select screen shows both mode buttons', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.glitch-title')).toContainText('LIFE.EXE');
    await expect(page.locator('.mode-life')).toBeVisible();
    await expect(page.locator('.mode-history')).toBeVisible();
  });

  test('clicking LIFE MODE starts the game and shows round 1', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.loading-screen')).toBeVisible();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.round-counter')).toContainText('ROUND');
    await expect(page.locator('.round-counter')).toContainText('1');
  });

  test('shadow screen appears at round 4 and continues to round 5', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 3; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    await skipTypewriter(page);
    await page.locator('.choice-btn').first().click();
    await page.locator('.btn-primary').click();

    await expect(page.locator('.shadow-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.shadow-content')).toBeVisible();

    await page.locator('.shadow-content').click();
    await page.locator('.shadow-screen .btn-primary').click();

    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.round-counter')).toContainText('5');
  });

  test('completing all 7 rounds shows the life debrief', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 7; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();

      if (r === 4) {
        await expect(page.locator('.shadow-screen')).toBeVisible({ timeout: 10000 });
        await page.locator('.shadow-content').click();
        await page.locator('.shadow-screen .btn-primary').click();
      }

      if (r < 7) {
        await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
      }
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.debrief-tag-life')).toContainText('SIMULATION COMPLETE');
  });

  test('life debrief navigates through all 6 sections', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    for (let r = 1; r <= 7; r++) {
      await skipTypewriter(page);
      await page.locator('.choice-btn').first().click();
      await page.locator('.btn-primary').click();
      if (r === 4) {
        await expect(page.locator('.shadow-screen')).toBeVisible({ timeout: 10000 });
        await page.locator('.shadow-content').click();
        await page.locator('.shadow-screen .btn-primary').click();
      }
      if (r < 7) await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    }

    await expect(page.locator('.debrief-screen')).toBeVisible({ timeout: 10000 });

    for (let i = 0; i < 5; i++) {
      await page.locator('.btn-ghost').click();
    }

    await expect(page.locator('.btn-primary')).toContainText('RUN SIMULATION AGAIN');
  });
});
