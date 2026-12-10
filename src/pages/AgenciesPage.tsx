import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Building2, Search } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { FavoriteToggle } from '../components/FavoriteToggle';
import { SectionTitle } from '../components/SectionTitle';
import { OfficialLinks } from '../components/OfficialLinks';
import { useLanguage } from '../i18n';

type Related = { id: string; name: string; relationshipType?: string; context?: string; startDate?: string; endDate?: string };
type Agency = { id: string; name: string; country?: string; website?: string; description?: string; idols: Related[]; groups: Related[] };

function agencyRelationLabel(type: string | undefined, english: boolean) {
  const labels: Record<string, [string, string]> = {
    management: ['Менеджмент', 'Management'],
    label: ['Лейбл', 'Label'],
    distribution: ['Дистрибуция', 'Distribution'],
    exclusive: ['Эксклюзивный контракт', 'Exclusive contract'],
    solo: ['Сольная деятельность', 'Solo activities'],
    group_activity: ['Деятельность в группе', 'Group activities'],
    other: ['Другое', 'Other'],
  };
  return type && labels[type] ? labels[type][english ? 1 : 0] : english ? 'Agency relationship' : 'Связь с компанией';
}

export function AgenciesPage() {
  const { language, t } = useLanguage(); const en = language !== 'ru';
  const [agencies,setAgencies]=useState<Agency[]>([]);
  const [error,setError]=useState('');
  const [query,setQuery]=useState('');
  const [country,setCountry]=useState('Все');
  useEffect(()=>{void fetch('/api/agencies').then(async response=>{if(!response.ok)throw new Error('Не удалось загрузить компании');setAgencies(await response.json());}).catch(e=>setError(e instanceof Error?e.message:'Ошибка загрузки'));},[]);
  const countries=useMemo(()=>['Все',...new Set(agencies.map(agency=>agency.country?.trim()).filter((value):value is string=>Boolean(value)))].sort((a,b)=>a==='Все'?-1:b==='Все'?1:a.localeCompare(b,'ru',{sensitivity:'base'})),[agencies]);
  const filteredAgencies=useMemo(()=>{
    const normalized=query.trim().toLocaleLowerCase();
    return agencies.filter(agency=>(country==='Все'||agency.country?.trim()===country)&&(!normalized||`${agency.name} ${agency.country||''}`.toLocaleLowerCase().includes(normalized)))
      .sort((a,b)=>a.name.localeCompare(b.name,'ru',{sensitivity:'base'}));
  },[agencies,country,query]);
  const resetFilters=()=>{setQuery('');setCountry('Все');};
  return <div className="page agencies-page"><SectionTitle title={t('companiesTitle')}/>{error&&<p role="alert">{error}</p>}
    <div className="catalog-toolbar"><label className="search-field"><Search size={19}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder={t('searchCompanies')} aria-label={en?'Search agencies':'Поиск компаний'}/><kbd>⌕</kbd></label>
      <div className="filter-row" aria-label="Фильтр по стране">{countries.map(item=><button key={item} type="button" className={country===item?'filter-chip active':'filter-chip'} onClick={()=>setCountry(item)}>{item}</button>)}</div>
      <button className="reset-button" type="button" onClick={resetFilters}>{t('reset')} <ArrowRight size={15}/></button>
    </div>
    <div className="results-line"><span>{filteredAgencies.length} компаний</span></div>
    {filteredAgencies.length?<div className="agency-grid">{filteredAgencies.map(agency=><article className="agency-card" key={agency.id}><Building2/><h2>{agency.name}</h2><p>{agency.country|| (en?'Country not specified':'Страна не указана')}</p><span>{agency.idols.length} {en?'idols':'артистов'} · {agency.groups.length} {en?'groups':'групп'}</span><Link className="button secondary" to={`/agencies/${encodeURIComponent(agency.id)}`}>{en?'Open':'Открыть'} <ArrowRight size={15}/></Link></article>)}</div>:<div className="state-panel empty-state"><span>✦</span><h3>{en?'No agencies found':'Компании не найдены'}</h3><p>{en?'Try changing your search or selecting another country.':'Попробуй изменить запрос или выбрать другую страну.'}</p><button className="button secondary" onClick={resetFilters}>{en?'Reset filters':'Сбросить фильтры'}</button></div>}
  </div>;
}

export function AgencyDetailPage() {
  const { language } = useLanguage();
  const en = language !== 'ru';
  const {id}=useParams();
  const [agency,setAgency]=useState<Agency|null>(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;void fetch('/api/agencies').then(async response=>response.ok?response.json():[]).then((rows:Agency[])=>{if(active)setAgency(rows.find(row=>row.id===id)||null);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[id]);
  if(loading)return <div className="page"><div className="state-panel">Загружаем компанию…</div></div>;
  if(!agency)return <div className="page"><div className="state-panel"><h1>Компания не найдена</h1><Link to="/agencies">Вернуться к компаниям</Link></div></div>;
  const sortedIdols=[...agency.idols].sort((a,b)=>a.name.localeCompare(b.name,'ru',{sensitivity:'base'}));
  const sortedGroups=[...agency.groups].sort((a,b)=>a.name.localeCompare(b.name,'ru',{sensitivity:'base'}));
  return <div className="page agency-detail-page"><Link className="back-link" to="/agencies">← Все компании</Link><section className="agency-hero"><Building2 size={32}/><div><h1>{agency.name}</h1><p>{agency.country||'Страна не указана'}</p></div><OfficialLinks socials={false} website={agency.website}/><FavoriteToggle type="agency" id={agency.id} label={agency.name}/></section>{agency.description&&<p className="agency-description">{agency.description}</p>}<section className="profile-section"><div className="profile-section-heading"><h2>Артисты</h2><span>{sortedIdols.length}</span></div>{sortedIdols.length?<div className="agency-related-list">{sortedIdols.map(item=><Link key={item.id} to={`/idols/${encodeURIComponent(item.id)}`}><span>{item.name}</span><small>{item.context||agencyRelationLabel(item.relationshipType,en)}</small><ArrowRight size={16}/></Link>)}</div>:<p className="related-news-empty">Связанные артисты пока не добавлены.</p>}</section><section className="profile-section"><div className="profile-section-heading"><h2>Группы</h2><span>{sortedGroups.length}</span></div>{sortedGroups.length?<div className="agency-related-list">{sortedGroups.map(item=><Link key={item.id} to={`/groups/${encodeURIComponent(item.id)}`}><span>{item.name}</span><small>{item.context||agencyRelationLabel(item.relationshipType,en)}</small><ArrowRight size={16}/></Link>)}</div>:<p className="related-news-empty">Связанные группы пока не добавлены.</p>}</section></div>;
}
