import type { MusicGroup } from '../data/groups';
import type { NewsItem } from '../data/mockData';

export async function fetchGroups(): Promise<MusicGroup[]> {
  const response = await fetch('/api/groups');
  if (!response.ok) throw new Error('Group API request failed');
  return (await response.json()) as MusicGroup[];
}

export async function fetchNews(): Promise<NewsItem[]> {
  const response = await fetch('/api/news');
  if (!response.ok) throw new Error('News API request failed');
  return (await response.json()) as NewsItem[];
}
