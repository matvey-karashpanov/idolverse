import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RelatedNewsCarousel } from './RelatedNewsCarousel';
import type { NewsItem } from '../data/mockData';

const newsItem: NewsItem = {
  id: 'news-1',
  title: 'Группа анонсировала новый релиз',
  category: 'Новости',
  date: '2026-01-01',
  summary: 'Краткое описание новости',
};

describe('RelatedNewsCarousel', () => {
  it('keeps the same hooks when news loads after an empty state', () => {
    const { rerender } = render(<RelatedNewsCarousel items={[]} />);

    expect(screen.getByText('Связанных новостей пока нет.')).toBeInTheDocument();

    rerender(<RelatedNewsCarousel items={[newsItem]} />);

    expect(screen.getByText(newsItem.title)).toBeInTheDocument();

    rerender(<RelatedNewsCarousel items={[]} />);

    expect(screen.getByText('Связанных новостей пока нет.')).toBeInTheDocument();
  });
});
