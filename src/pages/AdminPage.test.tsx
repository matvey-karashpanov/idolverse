import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { AdminPage } from './AdminPage';
import idolsReducer from '../features/idols/idolsSlice';
import correctionsReducer from '../features/corrections/correctionsSlice';

function jsonResponse<T>(body: T): Response {
  return { ok: true, json: async () => body } as Response;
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

describe('AdminPage access', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => String(input) === '/api/auth/me'
      ? jsonResponse({ role: 'user' })
      : jsonResponse([])));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('does not show the admin workspace to an unauthenticated visitor', () => {
    renderAdmin();

    expect(screen.getByRole('heading', { name: /требуется вход администратора/i })).toBeInTheDocument();
    expect(screen.queryByText(/рабочее пространство/i)).not.toBeInTheDocument();
  });

  it('shows the admin workspace for an administrator session', async () => {
    vi.mocked(fetch).mockImplementation(async (input: RequestInfo | URL) => String(input) === '/api/auth/me'
      ? jsonResponse({ role: 'admin' })
      : jsonResponse([]));
    renderAdmin();

    expect(await screen.findByRole('heading', { name: /обращения/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^артисты$/i })).toBeInTheDocument();
  });
});
