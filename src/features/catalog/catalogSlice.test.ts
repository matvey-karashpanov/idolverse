import { describe, expect, it } from 'vitest';

import reducer, { loadGroups, loadNews } from './catalogSlice';

describe('catalog reducer', () => {
  it('tracks group loading, success, and empty results', () => {
    let state = reducer(undefined, loadGroups.pending('request-1', undefined));
    expect(state.groups).toMatchObject({ status: 'loading', error: null, items: [] });

    state = reducer(state, loadGroups.fulfilled([], 'request-1', undefined));
    expect(state.groups).toMatchObject({ status: 'succeeded', items: [], error: null });
  });

  it('keeps API errors visible for news and clears them on retry', () => {
    let state = reducer(undefined, loadNews.rejected(
      new Error('request failed'),
      'request-1',
      undefined,
      'Не удалось загрузить данные: /api/news',
    ));
    expect(state.news).toMatchObject({ status: 'failed', error: 'Не удалось загрузить данные: /api/news' });

    state = reducer(state, loadNews.pending('request-2', undefined));
    expect(state.news).toMatchObject({ status: 'loading', error: null });
  });

  it('stores the results returned by an asynchronous catalog request', () => {
    const news = [{ id: 'release-1', title: 'Release', category: 'Music', date: '2026-01-01', summary: 'New release' }];
    const state = reducer(undefined, loadNews.fulfilled(news, 'request-1', undefined));
    expect(state.news).toMatchObject({ status: 'succeeded', items: news, error: null });
  });
});
