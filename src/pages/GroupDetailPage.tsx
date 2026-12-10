import { getPhotoCropStyle } from '../utils/photoCrop';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Globe2, CalendarDays, Building2, Users, Music2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { fetchGroups, fetchNews } from '../utils/contentStorage';
import { useAppSelector } from '../app/hooks';
import { RelatedNewsCarousel } from '../components/RelatedNewsCarousel';
import { ImageLightbox } from '../components/ImageLightbox';
import { FavoriteToggle } from '../components/FavoriteToggle';
import { AgencyNameLinks } from '../components/AgencyNameLinks';
import { OfficialLinks } from '../components/OfficialLinks';
import { useLanguage } from '../i18n';
import { resolveAlbumDescription } from '../data/albumTranslations';
import { formatDisplayDate } from '../utils/formatDisplayDate';

export function GroupDetailPage() {
  const { id } = useParams();
  const idols = useAppSelector((state) => state.idols.items);
  const [groups, setGroups] = useState<Awaited<ReturnType<typeof fetchGroups>>>([]);
  const [news, setNews] = useState<Awaited<ReturnType<typeof fetchNews>>>([]);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [groupsError, setGroupsError] = useState(false);
  const group = groups.find(item => item.id === id);
  const gallery = useRef<HTMLDivElement>(null);
  const groupPhotoRef = useRef<HTMLImageElement>(null);
  const groupVisualRef = useRef<HTMLDivElement>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<{year:string;title:string;releaseDate?:string;image?:string;description?:string;tracks?:string[];sourceUrl?:string}|null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    let active = true;
    void fetchGroups()
      .then((items) => { if (active) setGroups(items); })
      .catch(() => { if (active) setGroupsError(true); })
      .finally(() => { if (active) setGroupsLoading(false); });
    void fetchNews()
      .then((items) => { if (active) setNews(items); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  // Compute the displayed image dimensions from its intrinsic aspect ratio.
  // The decorative rail lives in the same flex row and therefore always has
  // exactly the rendered photo height, including after admin scale changes.
  const updateGroupPhotoLayout = () => {
    if (!group) return;
    const image = groupPhotoRef.current;
    const visual = groupVisualRef.current;
    const art = image?.parentElement as HTMLElement | null;
    if (!image || !visual || !art || !image.naturalWidth || !image.naturalHeight) return;

    const railWidth = window.innerWidth <= 600 ? 48 : window.innerWidth <= 1000 ? 58 : Math.min(92, Math.max(58, window.innerWidth * 0.07));
    const maxPhotoWidth = Math.max(180, window.innerWidth <= 700 ? Math.min(window.innerWidth * 0.84, 560) : window.innerWidth * 0.52 - railWidth);
    const maxPhotoHeight = Math.max(180, Math.min(window.innerHeight * 0.76, 760));
    const fit = Math.min(1, maxPhotoWidth / image.naturalWidth, maxPhotoHeight / image.naturalHeight);
    const adminScale = Math.max(0.5, Math.min(1, Number(group.groupPhotoScale ?? 1)));
    const width = Math.round(image.naturalWidth * fit * adminScale);
    const height = Math.round(image.naturalHeight * fit * adminScale);

    image.style.setProperty('--computed-photo-width', `${width}px`);
    image.style.setProperty('--computed-photo-height', `${height}px`);
    art.style.setProperty('--computed-photo-width', `${width}px`);
    art.style.setProperty('--computed-photo-height', `${height}px`);
    visual.style.setProperty('--computed-visual-width', `${width + railWidth}px`);
    visual.style.setProperty('--computed-visual-height', `${height}px`);
  };

  useEffect(() => {
    updateGroupPhotoLayout();
    window.addEventListener('resize', updateGroupPhotoLayout);
    return () => window.removeEventListener('resize', updateGroupPhotoLayout);
  }, [group?.groupPhoto, group?.groupPhotoScale]);

  if (groupsLoading) return <div className="page"><div className="state-panel" role="status">Загружаем профиль группы...</div></div>;
  if (groupsError) return <div className="page"><div className="state-panel error-state" role="alert"><h2>Не удалось загрузить группу</h2><p>Проверьте, что API запущен, и обновите страницу.</p><Link className="button primary" to="/groups">Вернуться к каталогу групп</Link></div></div>;
  if (!group) return <div className="page"><div className="state-panel"><h2>Группа не найдена</h2><p>Возможно, ссылка устарела.</p><Link className="button primary" to="/groups">Вернуться к каталогу групп</Link></div></div>;

  const memberProfiles = idols.filter(idol => idol.group.toLowerCase() === group.name.toLowerCase() || (group.id === 'txt' && idol.group === 'TXT'));
  const members = group.members.map(name => ({ name, idol: memberProfiles.find(idol => idol.name.toLowerCase() === name.toLowerCase()) }));
  const relatedNews = news.filter(item => item.groupIds?.includes(group.id));

  return <div className="page group-profile-page">
    <section className="group-profile-hero">
      <div className="group-profile-visual" ref={groupVisualRef}>
        <div className={`group-profile-art ${group.groupPhoto ? 'has-group-photo' : ''}`}>{group.groupPhoto ? <img ref={groupPhotoRef} onLoad={(event) => { event.currentTarget.classList.add("is-loaded"); updateGroupPhotoLayout(); }} onError={(event) => event.currentTarget.classList.add("is-error")} loading="eager" decoding="async" src={group.groupPhoto} style={getPhotoCropStyle(group.groupPhotoPositionX ?? 50, group.groupPhotoPositionY ?? 50, group.groupPhotoScale ?? 1.25)} alt={`${group.name} — групповая фотография`} /> : <><Users size={42}/><span>ФОТО ГРУППЫ</span></>}</div>
        <div className="group-logo-rail" aria-label={`${group.name} — логотип группы`}>{Array.from({length:8},(_,index)=><span key={index}>{group.name}</span>)}</div>
      </div>
      <div className="group-profile-info">
        <div className="group-profile-heading"><span className="tag">{group.direction}</span><h1>{group.name}</h1><FavoriteToggle type="group" id={group.id} label={group.name} /><p>Музыкальная группа</p>
          <OfficialLinks youtube={group.youtubeUrl} instagram={group.instagramUrl} tiktok={group.tiktokUrl}/>
        </div>
        <div className="group-profile-facts">
        <div><Globe2/><span>Страна</span><strong>{group.country}</strong></div>
        <div><CalendarDays/><span>Дата дебюта</span><strong>{formatDisplayDate(group.debut)}</strong></div>
        <div><Building2/><span>Агентство</span><strong><AgencyNameLinks name={group.agency}/></strong></div>
        <div><Users/><span>Участники</span><strong>{group.memberCount}</strong></div>
        <div><Music2/><span>Статус</span><strong>{group.status}</strong></div>
        </div>
      </div>
    </section>

    {group.description && <section className="profile-section profile-biography">
      <div className="profile-section-heading"><h2>О группе</h2></div>
      <p>{group.description}</p>
    </section>}

    <section className="profile-section group-members-section">
      <div className="group-member-carousel">
        <div className="group-member-track" ref={gallery}>
          {members.map((member, index) => <article className="group-member-card" key={member.name}>
            <div className="group-member-name">{member.name}</div>
            {member.idol ? (
              <Link className="group-member-photo has-member-photo" to={`/idols/${member.idol.id}`} aria-label={`Открыть профиль ${member.name}`}>
                {member.idol.photo ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={member.idol.photo} alt={`${member.name} — фотография участника SEVENTEEN`} /> : <><Music2 size={28}/><span>ФОТО УЧАСТНИКА</span></>}
              </Link>
            ) : <div className="group-member-photo"><Music2 size={28}/><span>ФОТО УЧАСТНИКА</span></div>}
            <div className="group-member-role">{member.idol?.role ?? (index === 0 ? 'Участник группы' : 'Участник')}</div>
            {member.idol ? <Link className="card-link" to={`/idols/${member.idol.id}`}>Открыть профиль <ArrowRight size={14}/></Link> : <span className="group-member-pending">Профиль скоро появится</span>}
          </article>)}
        </div>
        <button className="profile-carousel-arrow" type="button" aria-label="Следующие участники" onClick={() => gallery.current?.scrollBy({left: 360,behavior:'smooth'})}><ArrowRight/></button>
      </div>
    </section>

    <RelatedNewsCarousel items={relatedNews}/>
    <GroupStrip title="Дискография" items={group.discography} onAlbumClick={setSelectedAlbum}/>
    {selectedAlbum && <AlbumModal album={selectedAlbum} groupName={group.name} agencyName={group.agency} onClose={() => setSelectedAlbum(null)}/>}

    <section className="profile-section">
      <div className="profile-section-heading"><h2>Фотографии</h2></div>
      <div className="group-gallery-grid">
        {group.groupGallery?.length ? group.groupGallery.map((photo, index) => <button type="button" className="group-gallery-image gallery-image-button" key={photo} onClick={() => setSelectedPhoto({ src: photo, alt: `${group.name} — фотография ${index + 1}` })}><img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} src={photo} alt={`${group.name} — фотография ${index + 1}`} loading="lazy" decoding="async" /></button>) : [1,2,3,4].map(item => <div className="group-gallery-placeholder" key={item}><Music2 size={27}/><span>ФОТО ГРУППЫ {item}</span></div>)}
      </div>
    </section>
    {selectedPhoto && <ImageLightbox src={selectedPhoto.src} alt={selectedPhoto.alt} onClose={() => setSelectedPhoto(null)} />}
  </div>;
}

type AlbumItem = { year: string; title: string; releaseDate?: string; image?: string; description?: string; tracks?: string[]; sourceUrl?: string };

function releaseOrder(item: AlbumItem) {
  const value = item.releaseDate || item.year || '';
  const date = value.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (date) return Date.UTC(Number(date[1]), Number(date[2]) - 1, Number(date[3]));
  const year = value.match(/\d{4}/)?.[0];
  return year ? Date.UTC(Number(year), 0, 1) : 0;
}

function GroupStrip({title,items,onAlbumClick}:{title:string;items:AlbumItem[];onAlbumClick?:(album:AlbumItem)=>void}) {
  const track = useRef<HTMLDivElement>(null);
  const sortedItems = [...items].sort((a,b) => releaseOrder(b)-releaseOrder(a));
  const isDiscography = title === 'Дискография';
  useLayoutEffect(() => {
    if (!isDiscography) return;
    const frame = window.requestAnimationFrame(() => {
      track.current?.scrollTo({ left: 0, behavior: 'instant' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [items, isDiscography]);
  return <section className="profile-section">
    <div className="profile-section-heading"><h2>{title}</h2></div>
    <div className="profile-carousel">
      <div className="profile-card-grid" ref={track}>
        {sortedItems.map(item => <article className={`profile-timeline-card ${isDiscography ? 'album-clickable' : ''}`} key={`${item.year}-${item.title}`}>
          {isDiscography ? <button className="album-card-button" type="button" onClick={() => onAlbumClick?.(item)} aria-label={`Открыть альбом ${item.title}`}>
            <div className={`profile-card-art ${item.image ? 'has-album-cover' : ''}`}>{item.image ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" className="album-cover-foreground" src={item.image} alt={`Обложка ${item.title}`}/> : <><Music2 size={25}/><span>ОБЛОЖКА АЛЬБОМА</span></>}</div>
            <div className="profile-card-caption"><strong>{formatDisplayDate(item.releaseDate ?? item.year)}</strong><span>{item.title}</span></div>
          </button> : <><div className="profile-card-art"><Music2 size={25}/><span>ИЗОБРАЖЕНИЕ</span></div><div className="profile-card-caption"><strong>{item.year}</strong><span>{item.title}</span></div></>}
        </article>)}
      </div>
      <button className="profile-carousel-arrow" type="button" aria-label={`Следующие элементы: ${title}`} onClick={() => track.current?.scrollBy({left:360,behavior:'smooth'})}><ArrowRight/></button>
    </div>
  </section>;
}

function AlbumModal({album,groupName,agencyName,onClose}:{album:AlbumItem;groupName:string;agencyName:string;onClose:()=>void}) {
  const { language } = useLanguage();
  const description = resolveAlbumDescription(album.releaseDate, album.description, language);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown',onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown',onKeyDown); document.body.style.overflow = ''; };
  },[onClose]);
  return <div className="album-modal-backdrop" role="presentation" onMouseDown={event => { if(event.target === event.currentTarget) onClose(); }}>
    <section className="album-modal" role="dialog" aria-modal="true" aria-labelledby="album-modal-title">
      <button className="album-modal-close" type="button" onClick={onClose} aria-label={language==='ru'?'Закрыть':language==='en'?'Close':language==='ko'?'닫기':language==='zh'?'关闭':'閉じる'}>×</button>
      <div className="album-modal-cover">{album.image ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={album.image} alt={`Обложка альбома ${album.title}`}/> : <div className="album-modal-cover-placeholder"><Music2 size={42}/><span>{groupName}</span></div>}</div>
      <div className="album-modal-content">
        <span className="album-modal-eyebrow">{groupName} · {language==='ru'?'ДИСКОГРАФИЯ':language==='en'?'DISCOGRAPHY':language==='ko'?'음반 목록':language==='zh'?'作品目录':'ディスコグラフィー'}</span>
        <h2 id="album-modal-title">{album.title}</h2>
        <div className="album-modal-meta"><span>{language==='ru'?'Артист':language==='en'?'Artist':language==='ko'?'아티스트':language==='zh'?'艺人':'アーティスト'}</span><strong>{groupName}</strong><span>{language==='ru'?'Релиз':language==='en'?'Release':language==='ko'?'발매':language==='zh'?'发行日期':'リリース'}</span><strong>{formatDisplayDate(album.releaseDate ?? album.year)}</strong></div>
        <h3>{language==='ru'?'Описание альбома':language==='en'?'Album description':language==='ko'?'앨범 소개':language==='zh'?'专辑介绍':'アルバム紹介'}</h3>
        {description.language !== language && <small className="album-original-note">{language==='ru'?'Показан оригинал на корейском языке':language==='en'?'Showing the Korean original':language==='zh'?'当前显示韩文原文':'韓国語の原文を表示中'}</small>}
        <p className="album-description-copy">{description.text || (language==='ru'?'Описание альбома будет добавлено позже.':'Album description will be added later.')}</p>
        {album.tracks && <><h3>{language==='ru'?'Трек-лист':language==='en'?'Tracklist':language==='ko'?'트랙리스트':language==='zh'?'曲目列表':'トラックリスト'}</h3><ol className="album-tracklist">{album.tracks.map((track,index)=><li key={`${track}-${index}`}><span>{String(index+1).padStart(2,'0')}</span>{track}</li>)}</ol></>}
        {album.sourceUrl && <a className="album-source-link" href={album.sourceUrl} target="_blank" rel="noreferrer">{language==='ru'?'Официальный источник':language==='en'?'Official source':language==='ko'?'공식 출처':language==='zh'?'官方来源':'公式情報'}: {agencyName} ↗</a>}
      </div>
    </section>
  </div>;
}
