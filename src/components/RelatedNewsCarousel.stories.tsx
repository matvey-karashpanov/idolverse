import type { Meta, StoryObj } from '@storybook/react';

import { mockNews } from '../data/mockData';
import { RelatedNewsCarousel } from './RelatedNewsCarousel';

const meta = {
  title: 'Components/RelatedNewsCarousel',
  component: RelatedNewsCarousel,
  args: { items: mockNews.slice(0, 3) },
} satisfies Meta<typeof RelatedNewsCarousel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithNews: Story = {};
export const Empty: Story = { args: { items: [], emptyText: 'Связанных новостей пока нет.' } };
