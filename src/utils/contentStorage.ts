import { musicGroups, type MusicGroup } from '../data/groups';
import { mockNews, type NewsItem } from '../data/mockData';
import { readStorage, writeStorage } from './storage';

export const GROUPS_STORAGE_KEY = 'idolverse-groups';
export const NEWS_STORAGE_KEY = 'idolverse-news';

export function getGroups(): MusicGroup[] {
  return readStorage<MusicGroup[]>(GROUPS_STORAGE_KEY, musicGroups);
}
export function saveGroups(items: MusicGroup[]): void {
  writeStorage(GROUPS_STORAGE_KEY, items);
}
export function getNews(): NewsItem[] {
  return readStorage<NewsItem[]>(NEWS_STORAGE_KEY, mockNews);
}
export function saveNews(items: NewsItem[]): void {
  writeStorage(NEWS_STORAGE_KEY, items);
}

export async function fetchGroups(): Promise<MusicGroup[]> {
  const response = await fetch('/api/groups');
  if (!response.ok) throw new Error('Group API request failed');
  const remoteGroups = (await response.json()) as Partial<MusicGroup>[];
  const localGroups = getGroups();

  return remoteGroups.map((remote) => {
    const local = localGroups.find((group) => group.id === remote.id);
    return {
      ...local,
      ...remote,
      // Keep the richer MVP roster until every member has a catalog profile and
      // membership row; include DB-only releases as they are added later.
      members: local?.members?.length ? local.members : (remote.members ?? []),
      memberCount: local?.memberCount || remote.memberCount || remote.members?.length || 0,
      discography: local?.discography?.length
        ? [...local.discography, ...(remote.discography ?? []).filter((release) =>
            !local.discography.some((item) => item.title === release.title),
          )]
        : (remote.discography ?? []),
      milestones: local?.milestones ?? [],
      groupGallery: local?.groupGallery ?? [],
    } as MusicGroup;
  });
}

export async function fetchNews(): Promise<NewsItem[]> {
  const response = await fetch('/api/news');
  if (!response.ok) throw new Error('News API request failed');
  const remoteNews = (await response.json()) as Partial<NewsItem>[];
  const localNews = getNews();

  return remoteNews.map((remote) => ({
    ...localNews.find((item) => item.id === remote.id),
    ...remote,
  }) as NewsItem);
}
