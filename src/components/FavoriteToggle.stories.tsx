import type { Meta, StoryObj } from '@storybook/react';

import { FavoriteToggle } from './FavoriteToggle';

const meta = {
  title: 'Components/FavoriteToggle',
  component: FavoriteToggle,
  args: { type: 'idol', id: 'storybook-idol', label: 'S.Coups' },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof FavoriteToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SignedOut: Story = {
  beforeEach: () => {
    const originalFetch = window.fetch;
    window.fetch = async () => new Response('{}', { status: 401 });
    return () => { window.fetch = originalFetch; };
  },
};
