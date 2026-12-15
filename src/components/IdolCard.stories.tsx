import type { Meta, StoryObj } from '@storybook/react';
import { MemoryRouter } from 'react-router-dom';

import { mockIdols } from '../data/mockData';
import { IdolCard } from './IdolCard';

const meta = {
  title: 'Components/IdolCard',
  component: IdolCard,
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
  args: { idol: mockIdols[0] },
} satisfies Meta<typeof IdolCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithoutPhoto: Story = { args: { idol: { ...mockIdols[0], photo: '', catalogPhoto: '' } } };
