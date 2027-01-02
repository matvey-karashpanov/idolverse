import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { fetchIdolRanking, fetchYoutubeRanking, fetchNews, type RankedIdol } from '../utils/contentStorage';
import type { RankedMusicGroup } from '../data/groups';
import type { NewsItem } from '../data/mockData';

import { assetUrl } from '../utils/assetUrl';
import { useLanguage } from '../i18n';

const groupLogos: Record<string, string> = {
  bts: assetUrl('/images/bts-logo.jpg'),
  seventeen: assetUrl('/images/seventeen-logo.jpg'),
  blackpink: assetUrl('/images/blackpink-logo.jpg'),
  aespa: assetUrl('/images/aespa-logo.jpg'),
  'stray-kids': assetUrl('/images/stray-kids-logo.jpg'),
  cortis: assetUrl('/images/cortis-logo.jpg'),
  twice: assetUrl('/images/twice-logo.jpg'),
  txt: assetUrl('/images/txt-logo.jpg'),
  enhypen: assetUrl('/images/enhypen-logo.jpg'),
  ive: assetUrl('/images/ive-logo.jpg'),
};
const heroSlides = [
  {
    image: assetUrl('/images/home-carousel-1.jpg'),
    desktopImage: assetUrl('/images/hero-straykids-wide.webp'),
    alt: 'TOMORROW X TOGETHER',
    groupId: 'txt',
    groupName: 'TXT',
    gradient: 'soft',
  },
  { image: assetUrl('/images/home-carousel-2.jpg'), desktopImage: assetUrl('/images/hero-blackpink-wide.webp'), alt: 'BLACKPINK', groupId: 'blackpink', groupName: 'BLACKPINK', gradient: 'soft' },
  {
    image: assetUrl('/images/newjeans-carousel.webp'),
    desktopImage: assetUrl('/images/hero-newjeans-wide.webp'),
    alt: 'NewJeans',
    groupId: 'newjeans',
    groupName: 'NEWJEANS',
    gradient: 'soft',
  },
];

export function HomePage() {
  const { language, t } = useLanguage(); const en = language !== 'ru';
  const [popularIdols, setPopularIdols] = useState<RankedIdol[]>([]);
  const [idolRankingStatus, setIdolRankingStatus] = useState<'loading' | 'ready' | 'empty' | 'unavailable'>('loading');
  const [topGroups, setTopGroups] = useState<RankedMusicGroup[]>([]);
  const [rankingStatus, setRankingStatus] = useState<'loading' | 'ready' | 'not_configured' | 'missing_channels' | 'unavailable'>('loading');
  const [news, setNews] = useState<NewsItem[]>([]);
  const [groupsError, setGroupsError] = useState(false);
  const [newsError, setNewsError] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  useEffect(() => {
    let active = true;
    void fetchIdolRanking()
      .then((result) => {
        if (!active) return;
        setPopularIdols(result.items);
        setIdolRankingStatus(result.status);
      })
      .catch(() => { if (active) setIdolRankingStatus('unavailable'); });
    void fetchYoutubeRanking()
      .then((result) => {
        if (!active) return;
        setTopGroups(result.items.slice(0, 10));
        setRankingStatus(result.status);
      })
      .catch(() => { if (active) { setGroupsError(true); setRankingStatus('unavailable'); } });
    void fetchNews()
      .then((items) => {
        // Hide the first three homepage headlines; keep the remaining seven visible.
        if (active) setNews(items.slice(3, 10));
      })
      .catch(() => { if (active) setNewsError(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setHeroSlide((current) => (current + 1) % heroSlides.length);
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="home-dashboard">
      <section className="home-search-intro">
        <div className="home-search-copy">
          <h1>{en ? 'K-pop, C-pop and J-pop artists' : 'K-pop, C-pop и J-pop — в одном месте'}</h1>
          <p>{en ? 'Explore artist and group profiles, members, albums and news.' : 'Профили артистов и групп, участники, альбомы и новости.'}</p>
        </div>
        <nav className="home-search-links" aria-label={en ? 'Browse catalogs' : 'Каталоги артистов и групп'}>
          <Link to="/idols" className="home-search-link"><span>{en ? 'ARTISTS' : 'АРТИСТЫ'}</span><strong>{en ? 'Find an idol' : 'Найти артиста'}</strong><ArrowRight size={18} /></Link>
          <Link to="/groups" className="home-search-link"><span>{en ? 'GROUPS' : 'ГРУППЫ'}</span><strong>{en ? 'Explore groups' : 'Смотреть группы'}</strong><ArrowRight size={18} /></Link>
        </nav>
      </section>
      <section className="dashboard-hero">
        <div className={`dashboard-hero-carousel hero-slide-${heroSlide} hero-gradient-${heroSlides[heroSlide].gradient}`} aria-label={en ? 'Group photo gallery' : 'Фотогалерея групп'}>
          <Link className="dashboard-hero-slide-link" to={heroSlides[heroSlide].groupId === 'newjeans' ? '/groups' : `/groups/${heroSlides[heroSlide].groupId}`} aria-label={`Открыть ${heroSlides[heroSlide].groupName}`}>
            <picture className="dashboard-hero-picture">
              {heroSlides[heroSlide].desktopImage && (
                <source media="(min-width: 1001px)" srcSet={heroSlides[heroSlide].desktopImage} />
              )}
              <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" className="dashboard-hero-slide" src={heroSlides[heroSlide].image} alt={heroSlides[heroSlide].alt} />
            </picture>
            <span className="hero-slide-caption">{heroSlides[heroSlide].groupName}</span>
          </Link>
          <div className="hero-carousel-dots" aria-label="Слайды карусели">
            {heroSlides.map((slide, index) => <button key={slide.groupId} type="button" aria-label={`Показать ${slide.groupName}`} className={heroSlide === index ? 'active' : ''} onClick={() => setHeroSlide(index)} />)}
          </div>
        </div>
      </section>

      <section className="dashboard-columns">
        <div className="dashboard-column">
          <div className="dashboard-column-heading"><h2>{t('latestNews')}</h2><Link to="/news">{t('allNews')}</Link></div>
          <div className="dashboard-news-list">
            {newsError && <p role="status">{en ? 'Could not load news.' : 'Не удалось загрузить новости.'}</p>}
            {news.map((item, index) => (
              <Link className="dashboard-news-item" to={`/news#news-${item.id}`} key={item.id}>
                <span className="dashboard-thumb" aria-hidden="true">{item.image ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={item.image} style={{objectPosition:`${item.imagePositionX ?? 50}% ${item.imagePositionY ?? 50}%`,transform:`scale(${item.imageScale ?? 1})`}} alt="" /> : ['✦', '♪', '★', '♫', '✧'][index]}</span>
                <span>{item.title}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="dashboard-column">
          <div className="dashboard-column-heading"><h2>{en ? 'YouTube ranking' : 'Рейтинг YouTube'}</h2><Link to="/groups">{t('allGroups')}</Link></div>
          <div className="dashboard-ranking">
            {rankingStatus === 'not_configured' && <p role="status">{en ? 'Add YOUTUBE_API_KEY to the server environment to enable live stats.' : 'Добавьте YOUTUBE_API_KEY в настройки сервера, чтобы включить рейтинг.'}</p>}
            {rankingStatus === 'missing_channels' && <p role="status">{en ? 'Add official YouTube channel links to group profiles in the admin panel.' : 'Добавьте ссылки на официальные YouTube-каналы в профили групп через админ-панель.'}</p>}
            {(groupsError || rankingStatus === 'unavailable') && <p role="status">{en ? 'YouTube ranking is temporarily unavailable.' : 'Рейтинг YouTube временно недоступен.'}</p>}
            {rankingStatus === 'loading' && <p role="status">{en ? 'Loading ranking…' : 'Загружаем рейтинг…'}</p>}
            {topGroups.map((group, index) => (
              <Link to={`/groups/${group.id}`} className="dashboard-rank" key={group.id} title={group.channelTitle}>
                <span className="rank-position">{index + 1}</span>
                <span className="rank-logo"><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={groupLogos[group.id]} alt="" /></span>
                <strong>{group.name}</strong>
                <span className="rank-subscribers">{group.subscribers == null ? '—' : new Intl.NumberFormat(en ? 'en' : 'ru').format(group.subscribers)} {en ? 'subs' : 'подп.'}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="dashboard-column">
          <div className="dashboard-column-heading"><h2>{en ? 'IDOLVERSE Idol Ranking' : 'Рейтинг айдолов IDOLVERSE'}</h2><Link to="/idols">{t('allIdols')}</Link></div>
          <div className="dashboard-popular-list">
            <p className="idol-ranking-note">{en ? 'One account adds one vote per idol by adding them to Favorites.' : 'Голос — добавление айдола в избранное. Один аккаунт учитывается один раз на айдола.'}</p>
            {idolRankingStatus === 'loading' && <p role="status">{en ? 'Loading ranking…' : 'Загружаем рейтинг…'}</p>}
            {idolRankingStatus === 'empty' && <p role="status">{en ? 'No votes yet. Add an idol to Favorites to support them.' : 'Пока нет голосов. Добавьте любимого айдола в избранное, чтобы поддержать его.'}</p>}
            {idolRankingStatus === 'unavailable' && <p role="status">{en ? 'Idol ranking is temporarily unavailable.' : 'Рейтинг айдолов временно недоступен.'}</p>}
            {popularIdols.map((idol, index) => (
              <Link to={`/idols/${idol.id}`} className="dashboard-popular-item" key={idol.id}>
                <span className="rank-position">{index + 1}</span>
                <span className="popular-avatar">{idol.photo ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={idol.photo} alt="" /> : idol.name.slice(0, 1)}</span>
                <strong>{idol.name}</strong>
                <span className="popular-votes">{new Intl.NumberFormat(en ? 'en' : 'ru').format(idol.votes)} {en ? 'votes' : 'голосов'}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
