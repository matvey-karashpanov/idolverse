import { useLayoutEffect, useRef } from 'react';
import { ArrowRight, Music2 } from 'lucide-react';
import type { NewsItem } from '../data/mockData';

function parseEventDate(value: string): number | null {
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const numeric = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (numeric) return Date.UTC(Number(numeric[3]), Number(numeric[2]) - 1, Number(numeric[1]));
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function RelatedNewsCarousel({ items, emptyText = 'Связанных новостей пока нет.' }: { items: NewsItem[]; emptyText?: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const orderedItems = items.map((item, index) => ({ item, index, timestamp: parseEventDate(item.date) }))
    .sort((a, b) => {
      if (a.timestamp === null && b.timestamp === null) return a.index - b.index;
      if (a.timestamp === null) return 1;
      if (b.timestamp === null) return -1;
      return b.timestamp - a.timestamp;
    }).map(entry => entry.item);
  const itemKey = orderedItems.map(item => item.id).join('|');

  useLayoutEffect(() => {
    if (trackRef.current) trackRef.current.scrollLeft = 0;
  }, [itemKey]);

  if (!orderedItems.length) return <section className="profile-section">
    <div className="profile-section-heading"><h2>Карьера и события</h2></div>
    <p className="related-news-empty">{emptyText}</p>
  </section>;

  return <section className="profile-section">
    <div className="profile-section-heading"><h2>Карьера и события</h2></div>
    <div className="profile-carousel">
      <div className="profile-card-grid related-news-track" ref={trackRef}>
        {orderedItems.map(item => <article className="profile-timeline-card related-news-card" key={item.id}>
          <div className={`profile-card-art related-news-art ${item.image ? 'has-related-news-image' : ''}`}>
            {item.image ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={item.image} style={{objectPosition:`${item.imagePositionX ?? 50}% ${item.imagePositionY ?? 50}%`,transform:`scale(${item.imageScale ?? 1})`}} alt={item.title}/> : <><Music2 size={25}/><span>НОВОСТИ</span></>}
          </div>
          <div className="profile-card-caption">
            <strong>{item.date}</strong>
            <span>{item.title}</span>
            {item.sourceUrl && <a className="related-news-source" href={item.sourceUrl} target="_blank" rel="noreferrer">Источник <ArrowRight size={12}/></a>}
          </div>
        </article>)}
      </div>
      <button className="profile-carousel-arrow" type="button" aria-label="Следующие события" onClick={() => trackRef.current?.scrollBy({ left: 380, behavior: 'smooth' })}>
        <ArrowRight/>
      </button>
    </div>
  </section>;
}
