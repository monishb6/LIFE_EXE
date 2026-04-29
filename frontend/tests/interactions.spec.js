const { test, expect } = require('@playwright/test');
const { MOCK_STORY, mockLifeMode, skipTypewriter } = require('./helpers');

const ROUNDS = Array.from({ length: 7 }, (_, i) => MOCK_STORY(i + 1));

test.describe('Interactions', () => {
  test('keyboard A/B/C selects a choice', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await skipTypewriter(page);

    await page.keyboard.press('b');
    await expect(page.locator('.choice-btn.selected')).toContainText('B');
  });

  test('pressing Enter after selecting confirms choice', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await skipTypewriter(page);

    await page.keyboard.press('a');
    await expect(page.locator('.confirm-row')).toBeVisible();
    await page.keyboard.press('Enter');

    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.round-counter')).toContainText('2');
  });

  test('clicking story box while typewriter runs skips to full text', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    await page.locator('.story-box').click();
    await expect(page.locator('.choices-section')).toBeVisible({ timeout: 5000 });
  });

  test('confirm button only appears after a choice is selected', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });
    await skipTypewriter(page);

    await expect(page.locator('.confirm-row')).not.toBeVisible();

    await page.locator('.choice-btn').first().click();
    await expect(page.locator('.confirm-row')).toBeVisible();
  });

  test('choice trail breadcrumbs accumulate across rounds', async ({ page }) => {
    await mockLifeMode(page, ROUNDS);
    await page.goto('/');
    await page.locator('.mode-life').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    await expect(page.locator('.choice-trail')).not.toBeVisible();

    await skipTypewriter(page);
    await page.locator('.choice-btn').first().click();
    await page.locator('.btn-primary').click();
    await expect(page.locator('.game-screen')).toBeVisible({ timeout: 10000 });

    await expect(page.locator('.trail-badge')).toHaveCount(1);
  });

  test('restart from debrief returns to mode select', async ({ page }) => {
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

    await page.locator('text=RUN SIMULATION AGAIN').click();
    await expect(page.locator('.mode-screen')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.glitch-title')).toContainText('LIFE.EXE');
  });
});
