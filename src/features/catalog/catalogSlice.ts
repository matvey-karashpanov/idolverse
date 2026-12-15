import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { MusicGroup } from '../../data/groups';
import type { NewsItem } from '../../data/mockData';

type ResourceState<T> = { items: T[]; status: 'idle' | 'loading' | 'succeeded' | 'failed'; error: string | null };
type CatalogState = { groups: ResourceState<MusicGroup>; news: ResourceState<NewsItem> };
const empty = <T,>(): ResourceState<T> => ({ items: [], status: 'idle', error: null });
const load = async <T,>(url: string, reject: (message: string) => unknown): Promise<T[]> => {
  try { const response = await fetch(url); if (!response.ok) throw new Error(); return await response.json() as T[]; }
  catch { return reject(`Не удалось загрузить данные: ${url}`) as never; }
};
export const loadGroups = createAsyncThunk('catalog/loadGroups', async (_, { rejectWithValue }) => load<MusicGroup>('/api/groups', rejectWithValue));
export const loadNews = createAsyncThunk('catalog/loadNews', async (_, { rejectWithValue }) => load<NewsItem>('/api/news', rejectWithValue));
const initialState: CatalogState = { groups: empty(), news: empty() };
const catalogSlice = createSlice({ name: 'catalog', initialState, reducers: {}, extraReducers: (builder) => {
  for (const [thunk, key] of [[loadGroups, 'groups'], [loadNews, 'news']] as const) {
    builder.addCase(thunk.pending, (state) => { state[key].status = 'loading'; state[key].error = null; })
      .addCase(thunk.fulfilled, (state, action) => { state[key].status = 'succeeded'; state[key].items = action.payload as never; })
      .addCase(thunk.rejected, (state, action) => { state[key].status = 'failed'; state[key].error = String(action.payload || action.error.message || 'Ошибка загрузки'); });
  }
} });
export default catalogSlice.reducer;
