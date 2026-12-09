import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../app/hooks';
import { fetchGroups, fetchNews } from '../utils/contentStorage';
import type { MusicGroup } from '../data/groups';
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
  const idols = useAppSelector((state) => state.idols.items);
  const popularIdols = idols.slice(0, 10);
  const [topGroups, setTopGroups] = useState<MusicGroup[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [groupsError, setGroupsError] = useState(false);
  const [newsError, setNewsError] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  useEffect(() => {
    let active = true;
    void fetchGroups()
      .then((groups) => { if (active) setTopGroups(groups.slice(0, 10)); })
      .catch(() => { if (active) setGroupsError(true); });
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
        <div className="dashboard-hero-copy">
          <h1>{t('homeHeadline')}</h1>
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
          <div className="dashboard-column-heading"><h2>{t('topGroups')}</h2><Link to="/groups">{t('allGroups')}</Link></div>
          <div className="dashboard-ranking">
            {groupsError && <p role="status">{en ? 'Could not load groups.' : 'Не удалось загрузить группы.'}</p>}
            {topGroups.map((group) => (
              <Link to={`/groups/${group.id}`} className="dashboard-rank" key={group.id}>
                <span className="rank-logo"><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={groupLogos[group.id]} alt="" /></span>
                <strong>{group.name}</strong>
              </Link>
            ))}
          </div>
        </div>

        <div className="dashboard-column">
          <div className="dashboard-column-heading"><h2>{t('popularIdols')}</h2><Link to="/idols">{t('allIdols')}</Link></div>
          <div className="dashboard-popular-list">
            {popularIdols.map((idol) => (
              <Link to={`/idols/${idol.id}`} className="dashboard-popular-item" key={idol.id}>
                <span className="popular-avatar">{idol.photo ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={idol.photo} alt="" /> : idol.name.slice(0, 1)}</span>
                <strong>{idol.name}</strong>
                <span className="popular-direction">{idol.direction}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
