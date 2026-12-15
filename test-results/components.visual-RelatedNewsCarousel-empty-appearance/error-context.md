# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: components.visual.spec.ts >> RelatedNewsCarousel empty appearance
- Location: visual-tests\components.visual.spec.ts:13:1

# Error details

```
Error: page.goto: net::ERR_CONNECTION_TIMED_OUT at http://127.0.0.1:6006/?path=/story/components-relatednewscarousel--empty
Call log:
  - navigating to "http://127.0.0.1:6006/?path=/story/components-relatednewscarousel--empty", waiting until "load"

```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test';
  2  | 
  3  | test('SectionTitle default appearance', async ({ page }) => {
  4  |   await page.goto('/?path=/story/components-sectiontitle--default');
  5  |   await expect(page.frameLocator('#storybook-preview-iframe').locator('#storybook-root')).toHaveScreenshot('section-title.png');
  6  | });
  7  | 
  8  | test('IdolCard default appearance', async ({ page }) => {
  9  |   await page.goto('/?path=/story/components-idolcard--default');
  10 |   await expect(page.frameLocator('#storybook-preview-iframe').locator('#storybook-root')).toHaveScreenshot('idol-card.png');
  11 | });
  12 | 
  13 | test('RelatedNewsCarousel empty appearance', async ({ page }) => {
> 14 |   await page.goto('/?path=/story/components-relatednewscarousel--empty');
     |              ^ Error: page.goto: net::ERR_CONNECTION_TIMED_OUT at http://127.0.0.1:6006/?path=/story/components-relatednewscarousel--empty
  15 |   await expect(page.frameLocator('#storybook-preview-iframe').locator('#storybook-root')).toHaveScreenshot('related-news-empty.png');
  16 | });
  17 | 
```