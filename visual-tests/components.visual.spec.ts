import { expect, test, type Page } from '@playwright/test';

async function openStory(page: Page, storyId: string) {
  await page.goto(`/?path=/story/${storyId}`);
  const frame = page.frameLocator('#storybook-preview-iframe');
  const root = frame.locator('#storybook-root');
  await expect(root).toBeVisible();
  await expect(root).not.toBeEmpty();
  await root.evaluate(async (element) => {
    await document.fonts.ready;
    await Promise.all(Array.from(element.querySelectorAll('img')).map((image) => image.decode().catch(() => undefined)));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  return root;
}

test('SectionTitle default appearance', async ({ page }) => {
  await expect(await openStory(page, 'components-sectiontitle--default')).toHaveScreenshot('section-title.png');
});

test('IdolCard default appearance', async ({ page }) => {
  await expect(await openStory(page, 'components-idolcard--default')).toHaveScreenshot('idol-card.png');
});

test('RelatedNewsCarousel empty appearance', async ({ page }) => {
  await expect(await openStory(page, 'components-relatednewscarousel--empty')).toHaveScreenshot('related-news-empty.png');
});
