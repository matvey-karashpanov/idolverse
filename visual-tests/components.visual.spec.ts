import { expect, test } from '@playwright/test';

test('SectionTitle default appearance', async ({ page }) => {
  await page.goto('/?path=/story/components-sectiontitle--default');
  await expect(page.frameLocator('#storybook-preview-iframe').locator('#storybook-root')).toHaveScreenshot('section-title.png');
});

test('IdolCard default appearance', async ({ page }) => {
  await page.goto('/?path=/story/components-idolcard--default');
  await expect(page.frameLocator('#storybook-preview-iframe').locator('#storybook-root')).toHaveScreenshot('idol-card.png');
});

test('RelatedNewsCarousel empty appearance', async ({ page }) => {
  await page.goto('/?path=/story/components-relatednewscarousel--empty');
  await expect(page.frameLocator('#storybook-preview-iframe').locator('#storybook-root')).toHaveScreenshot('related-news-empty.png');
});
