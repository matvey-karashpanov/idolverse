import type { MusicGroup, RankedMusicGroup } from '../data/groups';
import type { NewsItem } from '../data/mockData';
import type { Idol } from '../data/mockData';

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

export type YoutubeRankingResponse = {
  status: 'ready' | 'not_configured' | 'missing_channels' | 'unavailable';
  items: RankedMusicGroup[];
  updatedAt?: string;
};

export async function fetchYoutubeRanking(): Promise<YoutubeRankingResponse> {
  const response = await fetch('/api/rankings/youtube?v=2', { cache: 'no-store' });
  if (!response.ok) throw new Error('YouTube ranking API request failed');
  return (await response.json()) as YoutubeRankingResponse;
}

export type RankedIdol = Pick<Idol, 'id' | 'name' | 'direction' | 'photo'> & { votes: number };
export type IdolRankingResponse = { status: 'ready' | 'empty' | 'unavailable'; items: RankedIdol[] };

export async function fetchIdolRanking(): Promise<IdolRankingResponse> {
  const response = await fetch('/api/rankings/idols', { cache: 'no-store' });
  if (!response.ok) throw new Error('Idol ranking API request failed');
  return (await response.json()) as IdolRankingResponse;
}
