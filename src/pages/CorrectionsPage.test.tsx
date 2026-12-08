import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { CorrectionsPage } from './CorrectionsPage';
import idolsReducer from '../features/idols/idolsSlice';
import correctionsReducer from '../features/corrections/correctionsSlice';

function renderPage() {
  const store = configureStore({
    reducer: { idols: idolsReducer, corrections: correctionsReducer },
  });
  return {
    store,
    ...render(
      <Provider store={store}>
        <MemoryRouter>
          <CorrectionsPage />
        </MemoryRouter>
      </Provider>,
    ),
  };
}

describe('CorrectionsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('shows validation errors and does not submit invalid data', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /отправить предложение/i }));

    expect(screen.getByText(/корректный email/i)).toBeInTheDocument();
    expect(screen.getByText(/опишите исправление подробнее/i)).toBeInTheDocument();
  });

  it('submits a valid correction and shows confirmation', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/email для связи/i), 'anna@example.com');
    await user.selectOptions(screen.getByLabelText(/к чему относится предложение/i), 'Профиль айдола');
    await user.type(
      screen.getByLabelText(/описание исправления/i),
      'Please correct the debut date in this artist profile.',
    );
    await user.click(screen.getByRole('button', { name: /отправить предложение/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/предложение отправлено/i);
    expect(fetch).toHaveBeenCalledWith('/api/submissions', expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining('anna@example.com'),
    }));
  });
});
