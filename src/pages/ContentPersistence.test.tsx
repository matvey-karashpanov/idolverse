import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { AdminPage } from './AdminPage';
import { GroupsPage } from './GroupsPage';
import { NewsPage } from './NewsPage';
import idolsReducer from '../features/idols/idolsSlice';
import correctionsReducer from '../features/corrections/correctionsSlice';
import catalogReducer from '../features/catalog/catalogSlice';
import type { MusicGroup } from '../data/groups';
import type { NewsItem } from '../data/mockData';

function jsonResponse<T>(body: T): Response {
  return { ok: true, json: async () => body } as Response;
}

function createApi() {
  let groups: MusicGroup[] = [{
    id: 'test-group',
    name: 'Исходная группа',
    direction: 'K-POP',
    country: 'Южная Корея',
    debut: '2020-01-01',
    agency: 'Тестовое агентство',
    status: 'Активна',
    memberCount: 0,
    members: [],
    discography: [],
    milestones: [],
    groupGallery: [],
  }];
  let news: NewsItem[] = [{
    id: 'test-news',
    title: 'Исходная новость',
    category: 'Новости',
    date: '2026-01-01',
    summary: 'Исходное описание',
  }];

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url === '/api/auth/me') return jsonResponse({ role: 'admin' });
    if (url === '/api/admin/submissions') return jsonResponse([]);
    if (url === '/api/admin/agencies') return jsonResponse([]);
    if (url === '/api/albums') return jsonResponse([]);
    if (url === '/api/groups') return jsonResponse(groups);
    if (url === '/api/news') return jsonResponse(news);

    if (method === 'PUT' && url.startsWith('/api/admin/groups/')) {
      const saved = JSON.parse(String(init?.body)) as MusicGroup;
      groups = groups.map((group) => group.id === saved.id ? saved : group);
      return jsonResponse({ ok: true });
    }

    if (method === 'PUT' && url.startsWith('/api/admin/news/')) {
      const saved = JSON.parse(String(init?.body)) as NewsItem;
      news = news.map((item) => item.id === saved.id ? saved : item);
      return jsonResponse({ ok: true });
    }

    return { ok: false, json: async () => ({ error: 'Unexpected request' }) } as Response;
  });

  return {
    fetchMock,
    getGroup: () => groups[0],
    getNews: () => news[0],
  };
}

function renderAdmin() {
  const store = configureStore({
    reducer: { idols: idolsReducer, corrections: correctionsReducer },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    </Provider>,
  );
}

function renderGroups() {
  const store = configureStore({
    reducer: { idols: idolsReducer, corrections: correctionsReducer, catalog: catalogReducer },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter><GroupsPage /></MemoryRouter>
    </Provider>,
  );
}

function renderNews() {
  const store = configureStore({
    reducer: { idols: idolsReducer, corrections: correctionsReducer },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <NewsPage />
      </MemoryRouter>
    </Provider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('content persistence', () => {
  it('shows an edited group after loading the catalog again', async () => {
    const user = userEvent.setup();
    const api = createApi();
    vi.stubGlobal('fetch', api.fetchMock);
    const admin = renderAdmin();

    await user.click(await screen.findByRole('button', { name: 'Группы' }));
    await screen.findByText('Исходная группа');
    await user.click(screen.getByRole('button', { name: 'Изменить' }));
    const nameInput = screen.getByLabelText('Название группы');
    await user.clear(nameInput);
    await user.type(nameInput, 'Обновлённая группа');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => expect(api.getGroup()?.name).toBe('Обновлённая группа'));
    expect(api.fetchMock).toHaveBeenCalledWith('/api/admin/groups/test-group', expect.objectContaining({ method: 'PUT' }));

    admin.unmount();
    renderGroups();

    expect(await screen.findByRole('heading', { name: 'Обновлённая группа' })).toBeInTheDocument();
  });

  it('shows an edited news item after loading the news page again', async () => {
    const user = userEvent.setup();
    const api = createApi();
    vi.stubGlobal('fetch', api.fetchMock);
    const admin = renderAdmin();

    await user.click(await screen.findByRole('button', { name: 'Новости' }));
    await screen.findByText('Исходная новость');
    await user.click(screen.getByRole('button', { name: 'Изменить' }));
    const titleInput = screen.getByLabelText('Заголовок');
    await user.clear(titleInput);
    await user.type(titleInput, 'Обновлённая новость');
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => expect(api.getNews()?.title).toBe('Обновлённая новость'));
    expect(api.fetchMock).toHaveBeenCalledWith('/api/admin/news/test-news', expect.objectContaining({ method: 'PUT' }));

    admin.unmount();
    renderNews();

    expect(await screen.findByRole('heading', { name: 'Обновлённая новость' })).toBeInTheDocument();
  });
});
