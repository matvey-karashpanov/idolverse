import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Globe2, Building2, Users, Music2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAppSelector } from '../app/hooks';
import { fetchGroups, fetchNews } from '../utils/contentStorage';

import { RelatedNewsCarousel } from '../components/RelatedNewsCarousel';
import { ImageLightbox } from '../components/ImageLightbox';
import { assetUrl } from '../utils/assetUrl';
import { getPhotoCropStyle } from '../utils/photoCrop';
import { FavoriteToggle } from '../components/FavoriteToggle';
import { IdolAgencyLinks } from '../components/AgencyNameLinks';
import { OfficialLinks } from '../components/OfficialLinks';
import { formatDisplayDate } from '../utils/formatDisplayDate';

type IdolAlbum = { year: string; title: string; releaseDate?: string; image?: string; description?: string; tracks?: string[]; memberIds?: string[]; sourceUrl?: string };
type CatalogAlbum = { id: string; title: string; year?: string; releaseDate?: string; coverImage?: string; description?: string; groupIds?: string[]; idolIds?: string[]; tracks?: string[]; sourceUrl?: string };

export function IdolDetailPage() {
  const { id } = useParams();
  const [news, setNews] = useState<Awaited<ReturnType<typeof fetchNews>>>([]);
  const [groups, setGroups] = useState<Awaited<ReturnType<typeof fetchGroups>>>([]);
  const idol = useAppSelector((state) => state.idols.items.find((item) => item.id === id));

  const [selectedAlbum, setSelectedAlbum] = useState<IdolAlbum|null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<{ src: string; alt: string } | null>(null);
  const [catalogAlbums, setCatalogAlbums] = useState<CatalogAlbum[]>([]);
  useEffect(() => {
    let active = true;
    void fetchNews().then((items) => { if (active) setNews(items); }).catch(() => undefined);
    void fetchGroups().then((items) => { if (active) setGroups(items); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  useEffect(() => { void fetch('/api/albums').then(response => response.ok ? response.json() : []).then(setCatalogAlbums).catch(() => undefined); }, []);
  const artistGroups = groups.filter(group => (idol?.group ?? '').split(',').some(name => name.trim().toLowerCase() === group.name.toLowerCase()));
  const groupAlbumItems: IdolAlbum[] = artistGroups.flatMap(group => group.discography
    .filter(album => !album.memberIds?.length || album.memberIds.includes(idol?.id ?? '')));
  const catalogAlbumItems: IdolAlbum[] = catalogAlbums
    .filter(album => album.idolIds?.includes(idol?.id ?? '') ||
      (Boolean(album.groupIds?.some(groupId => artistGroups.some(group => group.id === groupId))) && !(album.idolIds?.length)))
    .map(album => ({title:album.title,year:album.year||album.releaseDate?.slice(0,4)||'',releaseDate:album.releaseDate,image:album.coverImage,description:album.description,tracks:album.tracks,sourceUrl:album.sourceUrl}));
  const albumItems: IdolAlbum[] = [...new Map([...groupAlbumItems,...catalogAlbumItems].map(album=>[album.title.toLocaleLowerCase(),album])).values()]
    .sort((a,b) => (b.releaseDate ?? b.year).replace(/\./g,'-').localeCompare((a.releaseDate ?? a.year).replace(/\./g,'-')));
  const relatedGroupIds = new Set(artistGroups.filter(group =>
    (idol?.memberships ?? []).some(membership => membership.groupId === group.id) ||
    group.members.some(member => member.toLocaleLowerCase() === idol?.name.toLocaleLowerCase()),
  ).map(group => group.id));
  const relatedNews = news.filter(item => item.idolIds?.includes(idol?.id ?? '') ||
    item.groupIds?.some(groupId => relatedGroupIds.has(groupId)));

  if (!idol) {
    return <div className="page"><div className="state-panel"><h2>Артист не найден</h2><p>Возможно, профиль был удалён или ссылка устарела.</p><Link className="button primary" to="/idols">Вернуться в каталог</Link></div></div>;
  }

  return (
    <div className="page idol-profile-page">
      <Link className="back-link" to="/idols"><ArrowLeft size={16}/> Назад к каталогу</Link>

      <section className="profile-hero">
        <div className="idol-profile-visual">
          <div className={`profile-photo ${idol.photo ? 'has-artist-photo' : 'photo-placeholder'} ${['wangyibo', 'mingyu', 'scoups', 'dino'].includes(idol.id) ? `zoom-portrait ${idol.id}-portrait` : ['joshua', 'wonwoo', 'jun', 'hoshi', 'woozi'].includes(idol.id) ? 'subtle-zoom-portrait' : ''}`}>{idol.photo ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={idol.photo} style={getPhotoCropStyle(idol.photoPositionX ?? 50, idol.photoPositionY ?? 35, idol.photoScale ?? 1.25)} alt={`${idol.name} — фотография артиста`} /> : <><Music2 size={38}/><span>ФОТО АРТИСТА</span></>}</div>
        </div>
        <div className="profile-heading">
          <h1>{idol.name}</h1>
          <FavoriteToggle type="idol" id={idol.id} label={idol.name} />
          <p className="native-name">{idol.nativeName}</p>
          <OfficialLinks youtube={idol.youtubeUrl} instagram={idol.instagramUrl} tiktok={idol.tiktokUrl}/>
        </div>
        <div className="profile-facts">
          <div><CalendarDays/><span>Дата рождения</span><strong>{idol.birthday}</strong></div>
          <div><Globe2/><span>Место рождения</span><strong>{idol.country}</strong></div>
          <div><Building2/><span>Агентство</span><strong><IdolAgencyLinks name={idol.agency} relationships={idol.agencyRelationships} groupName={idol.group}/></strong></div>
          <div><Users/><span>Группа</span><strong>{artistGroups.length ? artistGroups.map(group=><Link key={group.id} to={`/groups/${group.id}`}>{group.name}</Link>) : 'Сольный проект'}</strong></div>
          <div><Music2/><span>Позиция</span><strong>{idol.role}</strong></div>
        </div>
      </section>

      <section className="profile-section profile-biography">
        <div className="profile-section-heading"><h2>Биография</h2></div>
        <p>{idol.bio}</p>
      </section>

      <RelatedNewsCarousel items={relatedNews} />
      <ProfileCarousel title="Дискография" items={albumItems} onAlbumClick={setSelectedAlbum} />
      {selectedAlbum && <IdolAlbumModal album={selectedAlbum} onClose={() => setSelectedAlbum(null)} />}

      <section className="profile-section">
        <div className="profile-section-heading"><h2>Фотографии</h2></div>
        <div className="profile-carousel">
          <div className="profile-photo-grid" id="photo-gallery">
            {idol.photo && <button type="button" className="profile-gallery-image gallery-image-button" onClick={() => setSelectedPhoto({ src: idol.photo!, alt: `${idol.name} — портрет` })}><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} src={idol.photo} alt={`${idol.name} — портрет`} loading="lazy" decoding="async" /></button>}
            {idol.id === 'joshua' && <button type="button" className="profile-gallery-image gallery-image-button" onClick={() => setSelectedPhoto({ src: assetUrl('/images/joshua-jeonghan-album.jpg'), alt: "Joshua и Jeonghan — совместная фотография" })}><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} src={assetUrl('/images/joshua-jeonghan-album.jpg')} alt="Joshua и Jeonghan — совместная фотография" loading="lazy" decoding="async" /></button>}
            {idol.id === 'jeonghan' && <button type="button" className="profile-gallery-image gallery-image-button" onClick={() => setSelectedPhoto({ src: assetUrl('/images/joshua-jeonghan-album.jpg'), alt: "Jeonghan и Joshua — совместная фотография" })}><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} src={assetUrl('/images/joshua-jeonghan-album.jpg')} alt="Jeonghan и Joshua — совместная фотография" loading="lazy" decoding="async" /></button>}
            {(idol.id === 'vernon' || idol.id === 'the8') && <button type="button" className="profile-gallery-image gallery-image-button" onClick={() => setSelectedPhoto({ src: assetUrl('/images/vernon-the8-album.jpg'), alt: "Vernon и The8 — совместная фотография" })}><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} src={assetUrl('/images/vernon-the8-album.jpg')} alt="Vernon и The8 — совместная фотография" loading="lazy" decoding="async" /></button>}
            {idol.id === 'dino' && <button type="button" className="profile-gallery-image gallery-image-button" onClick={() => setSelectedPhoto({ src: assetUrl('/images/dino-album.jpg'), alt: "Материал к альбому Dino" })}><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} src={assetUrl('/images/dino-album.jpg')} alt="Материал к альбому Dino" loading="lazy" decoding="async" /></button>}
            {(idol.id === 'mingyu' || idol.id === 'scoups') && <button type="button" className="profile-gallery-image gallery-image-button" onClick={() => setSelectedPhoto({ src: assetUrl('/images/cxm-hype-vibes.jpg'), alt: "S.Coups и Mingyu — промофото юнита CxM" })}><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} src={assetUrl('/images/cxm-hype-vibes.jpg')} alt="S.Coups и Mingyu — промофото юнита CxM" loading="lazy" decoding="async" /></button>}
            {[1, 2, 3].map((item) => <div className="profile-gallery-placeholder" key={item}><Music2 size={24}/><span>ФОТО {item}</span></div>)}
          </div>
          <button className="profile-carousel-arrow" type="button" aria-label="Следующие фотографии" onClick={() => document.getElementById('photo-gallery')?.scrollBy({ left: 360, behavior: 'smooth' })}><ArrowRight/></button>
        </div>
      </section>
      {selectedPhoto && <ImageLightbox src={selectedPhoto.src} alt={selectedPhoto.alt} onClose={() => setSelectedPhoto(null)} />}
    </div>
  );
}

function ProfileCarousel({ title, items, onAlbumClick }: { title: string; items: IdolAlbum[]; onAlbumClick?: (album:IdolAlbum)=>void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  return <section className="profile-section">
    <div className="profile-section-heading"><h2>{title}</h2></div>
    {items.length ? <div className="profile-carousel">
      <div className="profile-card-grid" ref={trackRef}>
        {items.map(item => <article className="profile-timeline-card album-clickable" key={`${item.releaseDate ?? item.year}-${item.title}`}>
          <button className="album-card-button" type="button" onClick={()=>onAlbumClick?.(item)} aria-label={`Открыть альбом ${item.title}`}>
            <div className={`profile-card-art ${item.image ? 'has-album-cover' : ''}`}>{item.image ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" className="album-cover-foreground" src={item.image} alt={`Обложка ${item.title}`}/> : <><Music2 size={25}/><span>ОБЛОЖКА АЛЬБОМА</span></>}</div>
            <div className="profile-card-caption"><strong>{formatDisplayDate(item.releaseDate ?? item.year)}</strong><span>{item.title}</span></div>
          </button>
        </article>)}
      </div>
      <button className="profile-carousel-arrow" type="button" aria-label={`Следующие элементы: ${title}`} onClick={() => trackRef.current?.scrollBy({ left: 380, behavior: 'smooth' })}><ArrowRight/></button>
    </div> : <p className="related-news-empty">Дискография пока не добавлена.</p>}
  </section>;
}

function IdolAlbumModal({album,onClose}:{album:IdolAlbum;onClose:()=>void}) {
  useEffect(() => {
    const onKeyDown=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();};
    document.addEventListener('keydown',onKeyDown); document.body.style.overflow='hidden';
    return ()=>{document.removeEventListener('keydown',onKeyDown);document.body.style.overflow='';};
  },[onClose]);
  return <div className="album-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
    <section className="album-modal idol-album-modal" role="dialog" aria-modal="true" aria-labelledby="idol-album-title">
      <button className="album-modal-close" type="button" onClick={onClose} aria-label="Закрыть">×</button>
      <div className="album-modal-cover">{album.image ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={album.image} alt={`Обложка альбома ${album.title}`}/> : <div className="album-modal-cover-placeholder"><Music2 size={42}/><span>ALBUM ART</span></div>}</div>
      <div className="album-modal-content">
        <span className="album-modal-eyebrow">{idolGroupLabel(album)} · ДИСКОГРАФИЯ</span>
        <h2 id="idol-album-title">{album.title}</h2>
        <div className="album-modal-meta"><span>Дата релиза</span><strong>{formatDisplayDate(album.releaseDate ?? album.year)}</strong></div>
        <h3>Описание альбома</h3><p>{album.description ?? 'Подробная информация об этом релизе будет добавлена позже.'}</p>
        {album.tracks && <><h3>Трек-лист</h3><ol className="album-tracklist">{album.tracks.map((track,index)=><li key={`${track}-${index}`}><span>{String(index+1).padStart(2,'0')}</span>{track}</li>)}</ol></>}
        {album.sourceUrl && <a className="album-source-link" href={album.sourceUrl} target="_blank" rel="noreferrer">Официальный источник ↗</a>}
      </div>
    </section>
  </div>;
}

function idolGroupLabel(album: IdolAlbum) { return album.memberIds ? 'ПРОЕКТ УЧАСТНИКОВ' : 'ДИСКОГРАФИЯ ГРУППЫ'; }
