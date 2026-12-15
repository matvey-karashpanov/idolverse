import type { Meta, StoryObj } from '@storybook/react';

import { SectionTitle } from './SectionTitle';

const meta = {
  title: 'Components/SectionTitle',
  component: SectionTitle,
  args: { title: 'Каталог артистов' },
} satisfies Meta<typeof SectionTitle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithDescription: Story = {
  args: { eyebrow: 'IDOLVERSE', title: 'Новости', description: 'Последние события из мира музыки.' },
};
