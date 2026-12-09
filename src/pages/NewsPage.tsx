import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ArrowUpRight, Newspaper, ExternalLink, Search, ArrowRight } from 'lucide-react';
import { useAppSelector } from '../app/hooks';
import { fetchGroups, fetchNews } from '../utils/contentStorage';
import { SectionTitle } from '../components/SectionTitle';
import { useLocation } from 'react-router-dom';
import type { MusicGroup } from '../data/groups';
import type { NewsItem } from '../data/mockData';
import { useLanguage } from '../i18n';

const directions = ['Все', 'K-POP', 'C-POP', 'J-POP'] as const;

export function NewsPage() {
  const { language, t } = useLanguage(); const en = language !== 'ru';
  const location = useLocation();
  const idols = useAppSelector((state) => state.idols.items);
  const [query, setQuery] = useState('');
  const [news, setNews] = useState<NewsItem[]>([]);
  const [groups, setGroups] = useState<MusicGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [direction, setDirection] = useState<(typeof directions)[number]>('Все');
  const filteredNews = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return news.filter((item) => {
      const text = `${item.title} ${item.summary} ${item.category}`.toLocaleLowerCase();
      const relatedGroupIds = item.groupIds ?? [];
      const relatedIdols = idols.filter((idol) => item.idolIds?.includes(idol.id));
      const relatedGroups = groups.filter((group) => relatedGroupIds.includes(group.id));
      const directionsForItem = [...relatedIdols.map((idol) => idol.direction), ...relatedGroups.map((group) => group.direction)];
      const matchesDirection = direction === 'Все' || directionsForItem.includes(direction) || (!relatedGroupIds.length && !item.idolIds?.length);
      return matchesDirection && (!normalized || text.includes(normalized));
    });
  }, [news, groups, idols, query, direction]);
  const resetFilters = () => { setQuery(''); setDirection('Все'); };

  useEffect(() => {
    let active = true;
    void fetchNews()
      .then((items) => { if (active) setNews(items); })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    void fetchGroups()
      .then((items) => { if (active) setGroups(items); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const targetId = location.hash.slice(1);
    if (!targetId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  return <div className="page">
    <SectionTitle title={t('newsTitle')} />
    <div className="catalog-toolbar">
      <label className="search-field">
        <Search size={19}/>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('searchNews')} aria-label={en ? 'Search news' : 'Поиск новостей'}/>
        <kbd>⌕</kbd>
      </label>
      <div className="filter-row">{directions.map((item) => <button key={item} type="button" className={direction === item ? 'filter-chip active' : 'filter-chip'} onClick={() => setDirection(item)}>{item==='Все'?t('all'):item}</button>)}</div>
      <button className="reset-button" type="button" onClick={resetFilters}>{t('reset')} <ArrowRight size={15}/></button>
    </div>
    <div className="results-line"><span>{filteredNews.length} {filteredNews.length === 1 ? 'новость' : 'новостей'}</span></div>
    {loading ? <div className="state-panel" role="status">{t('loading')}</div> : loadError ? <div className="state-panel error-state" role="alert"><p>{en ? 'Could not load news. Check that the API is running, then refresh the page.' : 'Не удалось загрузить новости. Проверьте, что API запущен, и обновите страницу.'}</p></div> : filteredNews.length ? <div className="news-grid">
      {filteredNews.map((item, index) => <article className="news-card" id={`news-${item.id}`} key={item.id}>
        <div className={`news-art ${item.image ? 'has-news-image' : ''}`}>
          {item.image ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} src={item.image} style={{objectPosition:`${item.imagePositionX ?? 50}% ${item.imagePositionY ?? 50}%`,transform:`scale(${item.imageScale ?? 1})`}} alt={item.title} loading="lazy" decoding="async" /> : <><Newspaper size={34}/><span>NEWS / 0{index + 1}</span></>}
        </div>
        <div className="news-body">
          <div className="news-meta"><span className="tag">{item.category}</span><span><CalendarDays size={14}/>{item.date}</span></div>
          <h2>{item.title}</h2><p>{item.summary}</p>
          {item.sourceUrl ? <a className="news-more" href={item.sourceUrl} target="_blank" rel="noreferrer">Источник <ExternalLink size={15}/></a> : <span className="news-more">Демо-материал <ArrowUpRight size={16}/></span>}
        </div>
      </article>)}
    </div> : <div className="state-panel empty-state"><span>✦</span><h3>Ничего не найдено</h3><p>Попробуй изменить запрос или выбрать другое направление.</p><button className="button secondary" onClick={resetFilters}>Сбросить фильтры</button></div>}
  </div>;
}
