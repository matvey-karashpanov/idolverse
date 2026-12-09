import { getPhotoCropStyle } from '../utils/photoCrop';
import { useEffect, useMemo, useState } from 'react';
import { Search, Users, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionTitle } from '../components/SectionTitle';
import { fetchGroups } from '../utils/contentStorage';
import { useLanguage } from '../i18n';

const directions = ['Все', 'K-POP', 'C-POP', 'J-POP'] as const;

export function GroupsPage() {
  const { language, t } = useLanguage(); const en = language !== 'ru';
  const [query, setQuery] = useState('');
  const [groups, setGroups] = useState<Awaited<ReturnType<typeof fetchGroups>>>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [direction, setDirection] = useState<(typeof directions)[number]>('Все');
  const filteredGroups = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return groups.filter((group) => {
      const matchesDirection = direction === 'Все' || group.direction === direction;
      const searchable = [group.name, group.agency, group.country, ...group.members].join(' ').toLocaleLowerCase();
      return matchesDirection && (!normalized || searchable.includes(normalized));
    });
  }, [groups, query, direction]);

  useEffect(() => {
    let active = true;
    void fetchGroups()
      .then((items) => { if (active) setGroups(items); })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const resetFilters = () => { setQuery(''); setDirection('Все'); };

  return <div className="page">
    <SectionTitle title={t('groupsCatalog')} />
    <div className="catalog-toolbar">
      <label className="search-field">
        <Search size={19}/>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={en ? 'Name, agency, country or member...' : 'Название, агентство, страна или участник...'} aria-label={en ? 'Search groups' : 'Поиск групп'}/>
        <kbd>⌕</kbd>
      </label>
      <div className="filter-row">{directions.map((item) => <button key={item} className={direction === item ? 'filter-chip active' : 'filter-chip'} onClick={() => setDirection(item)}>{item==='Все'?t('all'):item}</button>)}</div>
      <button className="reset-button" onClick={resetFilters}>{t('reset')} <ArrowRight size={15}/></button>
    </div>
    <div className="results-line"><span>{filteredGroups.length} {filteredGroups.length === 1 ? 'группа' : 'групп'}</span></div>
    {loading ? <div className="state-panel" role="status">{t('loading')}</div> : loadError ? <div className="state-panel error-state" role="alert"><p>{en ? 'Could not load groups. Check that the API is running, then refresh the page.' : 'Не удалось загрузить список групп. Проверьте, что API запущен, и обновите страницу.'}</p></div> : filteredGroups.length ? <div className="groups-grid">
      {filteredGroups.map(group => <Link to={`/groups/${group.id}`} className="group-card" key={group.id}>
        <div className={`group-card-art ${(group.groupCardPhoto || group.groupPhoto) ? 'has-group-photo' : ''}`}>{(group.groupCardPhoto || group.groupPhoto) ? <img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={group.groupCardPhoto || group.groupPhoto} style={getPhotoCropStyle(group.groupCardPhotoPositionX ?? group.groupPhotoPositionX ?? 50, group.groupCardPhotoPositionY ?? group.groupPhotoPositionY ?? 50, group.groupCardPhotoScale ?? group.groupPhotoScale ?? 1.25)} alt={`${group.name} — групповая фотография`} /> : <><Users size={34}/><span>ФОТО ГРУППЫ</span></>}</div>
        <div className="group-card-content"><span className="tag">{group.direction}</span><h2>{group.name}</h2><p>{group.agency}</p>
          <div className="group-card-meta"><span>Дебют: {group.debut}</span><span>{group.memberCount} участников</span></div>
        </div>
      </Link>)}
    </div> : <div className="state-panel empty-state"><span>✦</span><h3>Ничего не найдено</h3><p>Попробуй изменить запрос или выбрать другое направление.</p><button className="button secondary" onClick={resetFilters}>Сбросить фильтры</button></div>}
  </div>;
}
