import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, CheckCheck, ChevronRight, Clock3, FilePenLine, Inbox, LogOut, Search, ShieldCheck, Users, X, Newspaper, ImagePlus, Plus, Trash2, Save, Building2, Disc3 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { updateCorrection, deleteCorrection, setCorrections, type Correction, type CorrectionStatus } from '../features/corrections/correctionsSlice';
import { updateIdol } from '../features/idols/idolsSlice';
import type { Idol } from '../data/mockData';
import { fetchGroups, fetchNews } from '../utils/contentStorage';
import type { MusicGroup } from '../data/groups';
import type { NewsItem } from '../data/mockData';
import type { Album, CreditRole } from '../domain/catalog';
import { addIdol, removeIdol } from '../features/idols/idolsSlice';
import { getPhotoCropStyle } from '../utils/photoCrop';

type Section = 'inbox' | 'catalog' | 'groups' | 'news' | 'agencies' | 'albums';
type AdminAgency = { id: string; name: string; country?: string; website?: string; description?: string; deletedAt?: string | null };
type AdminAlbum = Album & { groupIds: string[]; idolIds: string[]; idolCreditRoles?: Record<string, CreditRole> };
type MembershipDraft = { groupId: string; role: string; startDate: string; endDate: string };
type IdolAgencyDraft = { agencyId: string; relationshipType: string; context: string; startDate: string; endDate: string };
const statusLabels: Record<CorrectionStatus,string> = { new:'Новое', in_progress:'В работе', resolved:'Решено' };
const monthNumbers: Record<string,string> = { января:'01', февраля:'02', марта:'03', апреля:'04', мая:'05', июня:'06', июля:'07', августа:'08', сентября:'09', октября:'10', ноября:'11', декабря:'12' };

function toDateField(value?: string) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const match=value.trim().toLocaleLowerCase('ru-RU').match(/^(\d{1,2})\s+([а-яё]+)\s+(\d{4})$/u);
  return match && monthNumbers[match[2]] ? `${match[3]}-${monthNumbers[match[2]]}-${match[1].padStart(2,'0')}` : '';
}

async function persistAdminItem(entity: 'groups' | 'news', item?: MusicGroup | NewsItem, deletedId?: string) {
  const id = deletedId || item?.id;
  if (!id) throw new Error('Не найдена запись для сохранения');
  const response = await fetch(`/api/admin/${entity}/${encodeURIComponent(id)}`, {
    method: deletedId ? 'DELETE' : 'PUT',
    ...(item ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) } : {}),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || 'Не удалось сохранить запись');
  }
}

async function persistReferenceItem(entity: 'agencies' | 'albums', item?: AdminAgency | AdminAlbum, deletedId?: string) {
  const id = deletedId || item?.id;
  if (!id) throw new Error('Не найдена запись для сохранения');
  const response = await fetch(`/api/admin/${entity}/${encodeURIComponent(id)}`, {
    method: deletedId ? 'DELETE' : 'PUT',
    ...(item ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) } : {}),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || 'Не удалось сохранить запись');
  }
}

async function optimizeUploadedImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDimension = 1400;
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Не удалось обработать изображение');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function AdminPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const corrections = useAppSelector(state => state.corrections.items);
  const idols = useAppSelector(state => state.idols.items);
  const [authorized, setAuthorized] = useState(false);
  const [section,setSection] = useState<Section>('inbox');
  const [activeId,setActiveId] = useState<string|null>(null);
  const [filter,setFilter] = useState<'all'|CorrectionStatus>('all');
  const [query,setQuery] = useState('');
  const [idolQuery,setIdolQuery] = useState('');
  const [editingIdol,setEditingIdol] = useState<Idol|null>(null);
  const [idolMemberships,setIdolMemberships] = useState<MembershipDraft[]>([]);
  const [idolAgencyRelations,setIdolAgencyRelations] = useState<IdolAgencyDraft[]>([]);
  const [notice,setNotice] = useState('');
  const [groups, setGroups] = useState<MusicGroup[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [agencies, setAgencies] = useState<AdminAgency[]>([]);
  const [albums, setAlbums] = useState<AdminAlbum[]>([]);
  const [newIdol, setNewIdol] = useState(false);
  useEffect(() => {
    let active = true;
    void fetch('/api/auth/me')
      .then(async (response) => {
        const user = response.ok ? await response.json() : null;
        if (active) setAuthorized(user?.role === 'admin');
        if (user?.role === 'admin') void fetch('/api/admin/submissions').then((r)=>r.ok?r.json():[]).then((rows)=>{if(active)dispatch(setCorrections(rows));}).catch(()=>undefined);
      })
      .catch(() => {
        if (active) setAuthorized(false);
      });
    return () => { active = false; };
  }, [dispatch]);
  useEffect(() => {
    if (!authorized) return;
    void fetchGroups().then(setGroups).catch(() => undefined);
    void fetchNews().then(setNews).catch(() => setNotice('Не удалось загрузить новости из базы данных.'));
    void fetch('/api/admin/agencies').then((r) => r.ok ? r.json() : []).then(setAgencies).catch(() => undefined);
    void fetch('/api/albums').then((r) => r.ok ? r.json() : []).then(setAlbums).catch(() => undefined);
  }, [authorized]);
  const selected = corrections.find(item => item.id === activeId) ?? null;
  const newCount = corrections.filter(item => (item.status ?? 'new') === 'new').length;
  const progressCount = corrections.filter(item => item.status === 'in_progress').length;
  const filteredCorrections = useMemo(() => corrections.filter(item => {
    const status = item.status ?? 'new';
    const matchesStatus = filter === 'all' || status === filter;
    const haystack = `${item.name} ${item.email} ${item.target} ${item.message}`.toLowerCase();
    return matchesStatus && haystack.includes(query.toLowerCase());
  }),[corrections,filter,query]);
  const filteredIdols = idols.filter(item => `${item.name} ${item.group}`.toLowerCase().includes(idolQuery.toLowerCase()));

  const selectSection = (next:Section) => { setSection(next); setActiveId(null); setNotice(''); setEditingIdol(null); setNewIdol(false); };
  const saveIdol = async (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingIdol) return;
    const activeGroupNames=idolMemberships.filter(item=>!item.endDate).map(item=>groups.find(group=>group.id===item.groupId)?.name).filter((value):value is string=>Boolean(value));
    const activeAgencyNames=idolAgencyRelations.filter(item=>!item.endDate).map(item=>agencies.find(agency=>agency.id===item.agencyId)?.name).filter((value):value is string=>Boolean(value));
    const savedIdol = { ...editingIdol, birthday: toDateField(editingIdol.birthday), group: activeGroupNames.join(', ') || 'Сольный проект', agency: activeAgencyNames.join(', '), role: idolMemberships.find(item=>!item.endDate)?.role ?? '', memberships: idolMemberships, agencyRelationships: idolAgencyRelations };
    try {
      const response = await fetch(`/api/admin/idols/${encodeURIComponent(editingIdol.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(savedIdol),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'Не удалось сохранить артиста');
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Не удалось сохранить артиста');
      return;
    }
    if(newIdol) dispatch(addIdol(savedIdol)); else dispatch(updateIdol(savedIdol));
    setEditingIdol(null);
    setNewIdol(false);
    setNotice('Изменения артиста сохранены в базе данных.');
  };
  const deleteIdol = async (item: Idol) => {
    if (!window.confirm(`Удалить профиль ${item.name}?`)) return;
    try {
      const response = await fetch(`/api/admin/idols/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Не удалось удалить артиста');
      dispatch(removeIdol(item.id));
      setNotice('Артист архивирован в базе данных.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Не удалось удалить артиста');
    }
  };
  const updateStatus = async (item:Correction,status:CorrectionStatus) => {
    try { const response=await fetch(`/api/admin/submissions/${encodeURIComponent(item.id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});if(!response.ok)throw new Error('Не удалось изменить статус');dispatch(updateCorrection({id:item.id,status})); }
    catch(error) { setNotice(error instanceof Error?error.message:'Не удалось изменить статус'); }
  };
  const saveCorrectionNote = async (item:Correction,adminReply:string) => {
    try { const response=await fetch(`/api/admin/submissions/${encodeURIComponent(item.id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({adminReply})});if(!response.ok)throw new Error('Не удалось сохранить заметку');dispatch(updateCorrection({id:item.id,adminReply})); }
    catch(error) { setNotice(error instanceof Error?error.message:'Не удалось сохранить заметку'); }
  };
  const removeCorrection = async (item:Correction) => {
    try { const response=await fetch(`/api/admin/submissions/${encodeURIComponent(item.id)}`,{method:'DELETE'});if(!response.ok)throw new Error('Не удалось удалить обращение');dispatch(deleteCorrection(item.id));setActiveId(null); }
    catch(error) { setNotice(error instanceof Error?error.message:'Не удалось удалить обращение'); }
  };
  const dateLabel = (value:string) => new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(value));

  if (!authorized) return <div className="admin-gate page"><div className="admin-gate-card"><div className="admin-gate-icon"><ShieldCheck size={30}/></div><span className="admin-eyebrow">IDOLVERSE · CONTROL ROOM</span><h1>Требуется вход администратора</h1><p>Войдите через иконку пользователя на сайте с учётной записью администратора. Обычные пользовательские аккаунты не имеют доступа к этой странице.</p><Link to="/" className="button primary">Вернуться на сайт и войти <ChevronRight size={17}/></Link><a href="/" className="admin-back-link">Вернуться на сайт</a></div></div>;

  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <a href="/" className="admin-brand"><span className="admin-brand-mark iv-logo-mark">IV</span><span>IDOLVERSE<small>ADMIN SPACE</small></span></a>
      <div className="admin-side-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
      <button className={section==='inbox'?'admin-nav-item active':'admin-nav-item'} onClick={()=>selectSection('inbox')}><Inbox size={18}/>Обращения{newCount>0&&<b>{newCount}</b>}</button>
      <button className={section==='catalog'?'admin-nav-item active':'admin-nav-item'} onClick={()=>selectSection('catalog')}><Users size={18}/>Артисты</button>
      <button className={section==='groups'?'admin-nav-item active':'admin-nav-item'} onClick={()=>selectSection('groups')}><Users size={18}/>Группы</button>
      <button className={section==='news'?'admin-nav-item active':'admin-nav-item'} onClick={()=>selectSection('news')}><Newspaper size={18}/>Новости</button>
      <button className={section==='agencies'?'admin-nav-item active':'admin-nav-item'} onClick={()=>selectSection('agencies')}><Building2 size={18}/>Компании</button>
      <button className={section==='albums'?'admin-nav-item active':'admin-nav-item'} onClick={()=>selectSection('albums')}><Disc3 size={18}/>Альбомы</button>
      <div className="admin-sidebar-bottom"><button className="admin-logout" onClick={()=>{void fetch('/api/auth/logout',{method:'POST'}).finally(()=>navigate('/'));}}><LogOut size={16}/>Выйти</button></div>
    </aside>
    <main className="admin-main">
      <header className="admin-topbar"><div><strong>{{inbox:'Обращения пользователей',catalog:'Управление артистами',groups:'Управление группами',news:'Управление новостями',agencies:'Управление компаниями',albums:'Управление альбомами'}[section]}</strong></div></header>
      <div className="admin-content">
        {notice && <div className="admin-notice"><CheckCircle2Icon/> {notice}<button onClick={()=>setNotice('')} aria-label="Закрыть"><X size={15}/></button></div>}
        {section==='inbox' && <section><div className="admin-page-heading"><div><h1>Обращения</h1></div><div className="admin-heading-count"><strong>{corrections.length}</strong><span>сообщений</span></div></div>
          <div className="admin-inbox-stats"><div><span>Всего обращений</span><strong>{corrections.length}</strong></div><div><span>Новые</span><strong>{newCount}</strong></div><div><span>В работе</span><strong>{progressCount}</strong></div></div>
          <div className="admin-inbox-toolbar"><div className="admin-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск по имени, email или сообщению"/></div><div className="admin-filter-tabs">{(['all','new','in_progress','resolved'] as const).map(key=><button key={key} className={filter===key?'selected':''} onClick={()=>setFilter(key)}>{key==='all'?'Все':statusLabels[key]}</button>)}</div></div>
          <div className="admin-inbox-layout"><div className="admin-message-list">{filteredCorrections.length ? filteredCorrections.map(item=><button key={item.id} className={`admin-message-card ${activeId===item.id?'selected':''}`} onClick={()=>setActiveId(item.id)}><div className="admin-message-top"><span className="admin-message-avatar">{(item.name || 'Г').trim().charAt(0).toUpperCase()}</span><span className="admin-message-person"><strong>{item.name}</strong><small>{item.email}</small></span><time>{dateLabel(item.createdAt)}</time></div><span className="admin-message-target">{item.target||'Общее предложение'}</span><p>{item.message}</p><span className={`admin-status-pill ${item.status??'new'}`}>{statusLabels[item.status??'new']}</span></button>) : <div className="admin-empty"><Inbox size={28}/><strong>Ничего не найдено</strong><span>Попробуй изменить фильтр или поисковый запрос.</span></div>}</div>
            <div className="admin-message-detail">{selected ? <MessageDetail key={selected.id} item={selected} onStatus={status=>void updateStatus(selected,status)} onReply={reply=>void saveCorrectionNote(selected,reply)} onDelete={()=>void removeCorrection(selected)}/> : <div className="admin-detail-placeholder"><div><Inbox size={30}/></div><strong>Выбери обращение</strong><span>Подробности сообщения и действия появятся здесь.</span></div>}</div>
          </div>
        </section>}
        {section==='catalog' && <section><div className="admin-page-heading"><div><h1>Каталог артистов</h1></div><div className="admin-heading-count"><strong>{idols.length}</strong><span>артистов</span></div></div>
          <div className="admin-manager-toolbar"><div className="admin-search catalog-search"><Search size={17}/><input value={idolQuery} onChange={e=>setIdolQuery(e.target.value)} placeholder="Найти артиста или группу"/></div><button className="button primary" onClick={()=>{setEditingIdol({id:`idol-${Date.now()}`,name:'',nativeName:'',direction:'K-POP',group:'Сольный проект',role:'',birthday:'',country:'',agency:'',bio:'',debut:'',status:'Активен'});setIdolMemberships([]);setIdolAgencyRelations([]);setNewIdol(true);}}><Plus size={16}/>Добавить артиста</button></div>
          {editingIdol ? <form className="admin-edit-form" onSubmit={saveIdol}><div className="admin-panel-heading"><div><h2>Редактирование профиля</h2><p>{editingIdol.name} · {editingIdol.group}</p></div><button type="button" className="admin-icon-button" onClick={()=>setEditingIdol(null)}><X size={18}/></button></div><div className="admin-form-grid">
      <label>Имя артиста<input required value={editingIdol.name} onChange={e=>setEditingIdol({...editingIdol,name:e.target.value})}/></label><label>Имя на родном языке<input value={editingIdol.nativeName} onChange={e=>setEditingIdol({...editingIdol,nativeName:e.target.value})}/></label><label>Направление<select value={editingIdol.direction} onChange={e=>setEditingIdol({...editingIdol,direction:e.target.value as Idol['direction']})}><option>K-POP</option><option>C-POP</option><option>J-POP</option></select></label>
      <label>Дата рождения<input type="date" max={new Date().toISOString().slice(0,10)} value={toDateField(editingIdol.birthday)} onChange={e=>setEditingIdol({...editingIdol,birthday:e.target.value})}/></label><label>Страна<input value={editingIdol.country} onChange={e=>setEditingIdol({...editingIdol,country:e.target.value})}/></label>
      <div className="wide admin-panel-heading"><div><h3>Официальное членство в группах</h3><p>Выбирайте записи каталога. Укажите даты участия; пустая дата окончания означает, что членство продолжается.</p></div><button type="button" className="button secondary" onClick={()=>setIdolMemberships([...idolMemberships,{groupId:'',role:'',startDate:'',endDate:''}])}><Plus size={15}/>Добавить членство</button></div>
      {idolMemberships.map((membership,index)=><div className="wide admin-form-grid" key={`${membership.groupId}-${index}`}><label>Группа<select required value={membership.groupId} onChange={e=>setIdolMemberships(idolMemberships.map((item,itemIndex)=>itemIndex===index?{...item,groupId:e.target.value}:item))}><option value="">Выберите группу</option>{groups.map(group=><option key={group.id} value={group.id}>{group.name}</option>)}</select></label><label>Роль в группе<input value={membership.role} onChange={e=>setIdolMemberships(idolMemberships.map((item,itemIndex)=>itemIndex===index?{...item,role:e.target.value}:item))}/></label><label>С даты<input type="date" value={membership.startDate} onChange={e=>setIdolMemberships(idolMemberships.map((item,itemIndex)=>itemIndex===index?{...item,startDate:e.target.value}:item))}/></label><label>По дату<input type="date" value={membership.endDate} onChange={e=>setIdolMemberships(idolMemberships.map((item,itemIndex)=>itemIndex===index?{...item,endDate:e.target.value}:item))}/></label><button type="button" className="admin-delete-action" onClick={()=>setIdolMemberships(idolMemberships.filter((_,itemIndex)=>itemIndex!==index))}>Удалить период</button></div>)}
      <div className="wide admin-panel-heading"><div><h3>История отношений с компаниями</h3><p>Компания выбирается из каталога; прошлая связь сохраняется с датами и контекстом.</p></div><button type="button" className="button secondary" onClick={()=>setIdolAgencyRelations([...idolAgencyRelations,{agencyId:'',relationshipType:'management',context:'',startDate:'',endDate:''}])}><Plus size={15}/>Добавить связь</button></div>
      {idolAgencyRelations.map((relation,index)=><div className="wide admin-form-grid" key={`${relation.agencyId}-${index}`}><label>Компания<select required value={relation.agencyId} onChange={e=>setIdolAgencyRelations(idolAgencyRelations.map((item,itemIndex)=>itemIndex===index?{...item,agencyId:e.target.value}:item))}><option value="">Выберите компанию</option>{agencies.map(agency=><option key={agency.id} value={agency.id}>{agency.name}{agency.deletedAt?' (архив)':''}</option>)}</select></label><label>Тип связи<select value={relation.relationshipType} onChange={e=>setIdolAgencyRelations(idolAgencyRelations.map((item,itemIndex)=>itemIndex===index?{...item,relationshipType:e.target.value}:item))}><option value="management">Менеджмент</option><option value="label">Лейбл</option><option value="distribution">Дистрибуция</option><option value="group_activity">Деятельность в группе</option><option value="other">Другое</option></select></label><label>Контекст<input value={relation.context} placeholder="Например: групповые активности BLACKPINK" onChange={e=>setIdolAgencyRelations(idolAgencyRelations.map((item,itemIndex)=>itemIndex===index?{...item,context:e.target.value}:item))}/></label><label>С даты<input type="date" value={relation.startDate} onChange={e=>setIdolAgencyRelations(idolAgencyRelations.map((item,itemIndex)=>itemIndex===index?{...item,startDate:e.target.value}:item))}/></label><label>По дату<input type="date" value={relation.endDate} onChange={e=>setIdolAgencyRelations(idolAgencyRelations.map((item,itemIndex)=>itemIndex===index?{...item,endDate:e.target.value}:item))}/></label><button type="button" className="admin-delete-action" onClick={()=>setIdolAgencyRelations(idolAgencyRelations.filter((_,itemIndex)=>itemIndex!==index))}>Удалить связь</button></div>)}
      <label>Год дебюта<input type="number" min="1900" max={new Date().getFullYear()+1} value={editingIdol.debut} onChange={e=>setEditingIdol({...editingIdol,debut:e.target.value})}/></label><label>Статус<select value={editingIdol.status} onChange={e=>setEditingIdol({...editingIdol,status:e.target.value as Idol['status']})}><option>Активен</option><option>Сольный артист</option></select></label>
      <div className="wide admin-panel-heading"><div><h3>Официальные страницы</h3><p>Добавь ссылки на аккаунты артиста. Они появятся в профиле как кнопки.</p></div></div>
      <label>YouTube<input type="url" placeholder="https://youtube.com/@..." value={editingIdol.youtubeUrl??''} onChange={e=>setEditingIdol({...editingIdol,youtubeUrl:e.target.value})}/></label><label>Instagram<input type="url" placeholder="https://instagram.com/..." value={editingIdol.instagramUrl??''} onChange={e=>setEditingIdol({...editingIdol,instagramUrl:e.target.value})}/></label><label>TikTok<input type="url" placeholder="https://tiktok.com/@..." value={editingIdol.tiktokUrl??''} onChange={e=>setEditingIdol({...editingIdol,tiktokUrl:e.target.value})}/></label>
      <div className="wide admin-panel-heading"><div><h3>Главная фотография личной страницы</h3><p>Основной портрет в профиле артиста. Здесь можно настроить кадрирование независимо от каталога.</p></div></div>
            <label className="wide">Фотография личной страницы<input type="file" accept="image/*" onChange={async e=>{const file=e.target.files?.[0];if(file){try{const photo=await optimizeUploadedImage(file);setEditingIdol({...editingIdol,photo});}catch{setNotice('Не удалось загрузить изображение. Попробуй другой файл.');}}}}/><small>Это изображение используется в профиле артиста.</small></label>
            <label>Положение по горизонтали<input type="range" min="0" max="100" value={Number(editingIdol.photoPositionX??50)} onChange={e=>setEditingIdol({...editingIdol,photoPositionX:Number(e.target.value)})}/></label>
            <label>Положение по вертикали<input type="range" min="0" max="100" value={Number(editingIdol.photoPositionY??35)} onChange={e=>setEditingIdol({...editingIdol,photoPositionY:Number(e.target.value)})}/></label>
            <label className="wide">Масштаб фото личной страницы <strong>{Math.round(Number(editingIdol.photoScale??1.25)*100)}%</strong><input type="range" min="125" max="300" step="5" value={Math.max(125,Math.min(300,Math.round(Number(editingIdol.photoScale??1.25)*100)))} onChange={e=>setEditingIdol({...editingIdol,photoScale:Number(e.target.value)/100})}/><small>Минимальный масштаб 125% оставляет запас для перемещения фото по обеим осям. Настройка влияет только на большую фотографию в профиле артиста.</small></label>
            <div className="admin-photo-preview idol-admin-preview"><img src={editingIdol.photo || ''} alt="Предпросмотр фотографии личной страницы" style={{...getPhotoCropStyle(editingIdol.photoPositionX??50,editingIdol.photoPositionY??35,editingIdol.photoScale??1.25),objectFit:'cover'}}/></div>
            <div className="wide admin-panel-heading"><div><h3>Фото для карточки в каталоге «Айдолы»</h3><p>Отдельная фотография и кадрирование карточки. Можно загрузить другое фото или использовать портрет личной страницы.</p></div></div>
            <label className="wide">Фотография карточки<input type="file" accept="image/*" onChange={async e=>{const file=e.target.files?.[0];if(file){try{const catalogPhoto=await optimizeUploadedImage(file);setEditingIdol({...editingIdol,catalogPhoto});}catch{setNotice('Не удалось загрузить изображение. Попробуй другой файл.');}}}}/><small>Если отдельное фото не загружено, используется фотография личной страницы.</small></label>
            <label>Положение по горизонтали<input type="range" min="0" max="100" value={Number(editingIdol.catalogPhotoPositionX??50)} onChange={e=>setEditingIdol({...editingIdol,catalogPhotoPositionX:Number(e.target.value)})}/></label>
            <label>Положение по вертикали<input type="range" min="0" max="100" value={Number(editingIdol.catalogPhotoPositionY??35)} onChange={e=>setEditingIdol({...editingIdol,catalogPhotoPositionY:Number(e.target.value)})}/></label>
            <label className="wide">Масштаб фото карточки <strong>{Math.round(Number(editingIdol.catalogPhotoScale??1.25)*100)}%</strong><input type="range" min="125" max="300" step="5" value={Math.max(125,Math.min(300,Math.round(Number(editingIdol.catalogPhotoScale??1.25)*100)))} onChange={e=>setEditingIdol({...editingIdol,catalogPhotoScale:Number(e.target.value)/100})}/><small>Минимальный масштаб 125% позволяет перемещать фото даже при заполнении всей ширины или высоты. Настройка влияет только на карточку в каталоге «Айдолы».</small></label>
            <div className="admin-photo-preview idol-admin-preview"><img src={editingIdol.catalogPhoto || editingIdol.photo || ''} alt="Предпросмотр фотографии карточки каталога" style={{...getPhotoCropStyle(editingIdol.catalogPhotoPositionX??editingIdol.photoPositionX??50,editingIdol.catalogPhotoPositionY??editingIdol.photoPositionY??35,editingIdol.catalogPhotoScale??1.25),objectFit:'cover'}}/></div>
            <label className="wide">Биография<textarea rows={5} value={editingIdol.bio} onChange={e=>setEditingIdol({...editingIdol,bio:e.target.value})}/></label></div><div className="admin-form-actions"><button type="button" className="button secondary" onClick={()=>{setEditingIdol(null);setNewIdol(false);}}>Отмена</button><button className="button primary" type="submit"><Check size={16}/>{newIdol?'Добавить артиста':'Сохранить изменения'}</button></div></form> : <div className="admin-artist-grid">{filteredIdols.map(item=><article className="admin-artist-card" key={item.id}><div className="admin-artist-photo">{item.photo?<img onLoad={(event) => event.currentTarget.classList.add("is-loaded")} onError={(event) => event.currentTarget.classList.add("is-error")} loading="lazy" decoding="async" src={item.photo} alt=""/>:<Users size={22}/>}</div><div className="admin-artist-copy"><strong>{item.name}</strong><span>{item.group} · {item.direction}</span></div><button className="admin-edit-button" onClick={()=>{setEditingIdol({...item,birthday:toDateField(item.birthday)});setIdolMemberships(item.memberships?.map(entry=>({groupId:entry.groupId,role:entry.role??'',startDate:entry.startDate??'',endDate:entry.endDate??''}))??[]);setIdolAgencyRelations(item.agencyRelationships?.map(entry=>({agencyId:entry.agencyId,relationshipType:entry.relationshipType,context:entry.context??'',startDate:entry.startDate??'',endDate:entry.endDate??''}))??[]);setNewIdol(false);setNotice('');}}><FilePenLine size={15}/>Изменить</button><button className="admin-delete-action" onClick={()=>void deleteIdol(item)} aria-label={`Удалить ${item.name}`}><Trash2 size={15}/></button></article>)}</div>}
        </section>}
        {section==='groups' && <ContentManager title="Группы" items={groups} agencies={agencies} idols={idols.map(({id,name})=>({id,name}))} groups={groups.map(({id,name})=>({id,name}))} onAddAgency={async agency=>{await persistReferenceItem('agencies',agency);setAgencies(current=>[...current,agency]);}} onSave={async(items,changed,deletedId)=>{try{await persistAdminItem('groups',changed,deletedId);setGroups(items);setNotice('Изменения группы сохранены в базе данных.');}catch(error){setNotice(error instanceof Error?error.message:'Не удалось сохранить группу');throw error;}}} kind="groups" />}
        {section==='news' && <ContentManager title="Новости" items={news} agencies={agencies} idols={idols.map(({id,name})=>({id,name}))} groups={groups.map(({id,name})=>({id,name}))} onSave={async(items,changed,deletedId)=>{try{await persistAdminItem('news',changed,deletedId);setNews(items);setNotice('Изменения новости сохранены в базе данных.');}catch(error){setNotice(error instanceof Error?error.message:'Не удалось сохранить новость');throw error;}}} kind="news" />}
        {section==='agencies' && <ReferenceManager entity="agencies" title="Компании" items={agencies} onSave={async(items,changed,deletedId)=>{try{await persistReferenceItem('agencies',changed,deletedId);setAgencies(items as AdminAgency[]);setNotice('Изменения компании сохранены в базе данных.');}catch(error){setNotice(error instanceof Error?error.message:'Не удалось сохранить компанию');throw error;}}} />}
        {section==='albums' && <ReferenceManager entity="albums" title="Альбомы" items={albums} groups={groups.map(({id,name})=>({id,name}))} idols={idols.map(({id,name})=>({id,name}))} onSave={async(items,changed,deletedId)=>{try{await persistReferenceItem('albums',changed,deletedId);setAlbums(items as AdminAlbum[]);setNotice('Изменения альбома сохранены в базе данных.');}catch(error){setNotice(error instanceof Error?error.message:'Не удалось сохранить альбом');throw error;}}} />}
      </div>
    </main>
  </div>;
}

type ManagedDraft = {
  id: string;
  name?: string;
  title?: string;
  direction?: string;
  country?: string;
  debut?: string;
  agency?: string;
  status?: string;
  memberCount?: number;
  members?: string[];
  discography?: MusicGroup['discography'];
  milestones?: MusicGroup['milestones'];
  groupPhoto?: string;
  groupPhotoPositionX?: number;
  groupPhotoPositionY?: number;
  groupPhotoScale?: number;
  groupCardPhoto?: string;
  groupCardPhotoPositionX?: number;
  groupCardPhotoPositionY?: number;
  groupCardPhotoScale?: number;
  youtubeUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  category?: string;
  date?: string;
  summary?: string;
  image?: string;
  imagePositionX?: number;
  imagePositionY?: number;
  imageScale?: number;
  sourceUrl?: string;
  groupIds?: string[];
  idolIds?: string[];
  agencyIds?: string[];
};

type ManagedItem = MusicGroup | NewsItem;

function ContentManager<T extends ManagedItem>({title,items,onSave,onAddAgency,kind,agencies=[],idols=[],groups=[]}:{title:string;items:T[];onSave:(items:T[],changed?:T,deletedId?:string)=>Promise<void>;onAddAgency?:(agency:AdminAgency)=>Promise<void>;kind:'groups'|'news';agencies?:AdminAgency[];idols?:{id:string;name:string}[];groups?:{id:string;name:string}[]}) {
  const [editing,setEditing]=useState<ManagedDraft|null>(null);
  const [search,setSearch]=useState('');
  const [addingAgency,setAddingAgency]=useState(false);
  const [agencyName,setAgencyName]=useState('');
  const [agencyCountry,setAgencyCountry]=useState('');
  const isGroup=kind==='groups';
  const filtered=items.filter(item=>{const record=item as ManagedDraft;return `${record.name??record.title??''} ${record.agency??record.category??''}`.toLowerCase().includes(search.toLowerCase());});
  const update=(key:keyof ManagedDraft,value:ManagedDraft[keyof ManagedDraft])=>setEditing(current=>current?({...current,[key]:value}):current);
  const upload=async(file:File|undefined,field:keyof ManagedDraft)=>{if(!file)return;try{update(field,await optimizeUploadedImage(file));}catch{window.alert('Не удалось обработать изображение. Попробуй другой файл.');}};
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if (!editing) return;
    const saved = (isGroup?editing:{...editing,groupIds:(editing.groupIds||[]).filter(Boolean),idolIds:(editing.idolIds||[]).filter(Boolean),agencyIds:(editing.agencyIds||[]).filter(Boolean)}) as T;
    const existingIndex = items.findIndex(item => item.id === saved.id);
    const next = existingIndex >= 0
      ? items.map((item, index) => index === existingIndex ? saved : item)
      : [saved, ...items];
    try {
      await onSave(next, saved);
      setEditing(null);
    } catch {
      // The parent displays the API error and the form stays open for correction.
    }
  };
  const remove=async(item:T)=>{
    try {
      await onSave(items.filter(entry=>entry.id!==item.id), undefined, item.id);
    } catch {
      // The parent displays the API error.
    }
  };
  const getCardData = (item:T) => {
    if (isGroup) {
      const group = item as MusicGroup;
      return {
        image: group.groupCardPhoto || group.groupPhoto,
        title: group.name,
        subtitle: `${group.direction} · ${group.agency}`,
        draft: {
          ...group,
          groupCardPhoto: group.groupCardPhoto || group.groupPhoto,
          groupCardPhotoPositionX: group.groupCardPhotoPositionX ?? group.groupPhotoPositionX ?? 50,
          groupCardPhotoPositionY: group.groupCardPhotoPositionY ?? group.groupPhotoPositionY ?? 50,
          groupCardPhotoScale: group.groupCardPhotoScale ?? group.groupPhotoScale ?? 1,
        } as ManagedDraft,
      };
    }
    const article = item as NewsItem;
    return { image: article.image, title: article.title, subtitle: article.category, draft: { ...article } as ManagedDraft };
  };
  const create=()=>setEditing(isGroup?{id:`group-${Date.now()}`,name:'',direction:'K-POP',country:'',debut:'',agency:'',status:'Активна',memberCount:0,members:[],discography:[],milestones:[],groupPhoto:'',groupPhotoPositionX:50,groupPhotoPositionY:50,groupPhotoScale:1,groupCardPhoto:'',groupCardPhotoPositionX:50,groupCardPhotoPositionY:50,groupCardPhotoScale:1}:{id:`news-${Date.now()}`,title:'',category:'Новости айдолов',date:new Date().toLocaleDateString('ru-RU'),summary:'',image:'',imagePositionX:50,imagePositionY:50,imageScale:1,sourceUrl:''});
  return <section><div className="admin-page-heading"><div><h1>{title}</h1></div><div className="admin-heading-count"><strong>{items.length}</strong><span>записей</span></div></div>
    <div className="admin-manager-toolbar"><div className="admin-search catalog-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={`Поиск: ${title.toLowerCase()}`}/></div><button className="button primary" onClick={create}><Plus size={16}/>Добавить {isGroup?'группу':'новость'}</button></div>
    {editing ? <form className="admin-edit-form" onSubmit={submit}><div className="admin-panel-heading"><div><h2>{isGroup?'Карточка группы':'Материал новости'}</h2><p>Заполни основные поля и добавь изображение.</p></div><button type="button" className="admin-icon-button" onClick={()=>setEditing(null)}><X size={18}/></button></div><div className="admin-form-grid">
      <label>{isGroup?'Название группы':'Заголовок'}<input required value={isGroup?editing.name:editing.title} onChange={e=>update(isGroup?'name':'title',e.target.value)}/></label>
      <label>Направление / категория{isGroup?<select value={editing.direction} onChange={e=>update('direction',e.target.value)}><option>K-POP</option><option>C-POP</option><option>J-POP</option></select>:<input value={editing.category} onChange={e=>update('category',e.target.value)}/>}</label>
      <label>Страна / дата{isGroup?<input value={editing.country} onChange={e=>update('country',e.target.value)}/>:<input value={editing.date} onChange={e=>update('date',e.target.value)}/>}</label>
      <label>Дебют / агентство{isGroup?<input type="date" value={toDateField(editing.debut)} onChange={e=>update('debut',e.target.value)}/>:<input value={editing.sourceUrl} onChange={e=>update('sourceUrl',e.target.value)} placeholder="Ссылка на источник"/>}</label>
      {isGroup&&<><div className="wide"><div className="member-picker-heading"><strong>Компании</strong><button type="button" className="button secondary" onClick={()=>setAddingAgency(value=>!value)}><Plus size={16}/>Добавить компанию</button></div><select multiple size={5} aria-label="Компании" value={(editing.agency||'').split(/\s*(?:\/|,)\s*/).filter(Boolean)} onChange={e=>update('agency',Array.from(e.target.selectedOptions).map(option=>option.value).join(' / '))}>{agencies.map(agency=><option key={agency.id} value={agency.name}>{agency.name}</option>)}</select><small>Можно выбрать несколько связанных компаний: удерживай Ctrl (Windows) или Command (Mac).</small>{addingAgency&&<div className="admin-form-grid"><label>Название компании<input autoFocus required value={agencyName} onChange={e=>setAgencyName(e.target.value)}/></label><label>Страна<input value={agencyCountry} onChange={e=>setAgencyCountry(e.target.value)}/></label><div className="admin-form-actions"><button type="button" className="button secondary" onClick={()=>setAddingAgency(false)}>Отмена</button><button type="button" className="button primary" disabled={!agencyName.trim()} onClick={async()=>{const agency={id:`agency-${crypto.randomUUID()}`,name:agencyName.trim(),country:agencyCountry.trim()};try{if(!onAddAgency)throw new Error('Добавление компаний недоступно.');await onAddAgency(agency);update('agency',[...(editing.agency||'').split(/\s*(?:\/|,)\s*/).filter(Boolean),agency.name].join(' / '));setAgencyName('');setAgencyCountry('');setAddingAgency(false);}catch(error){window.alert(error instanceof Error?error.message:'Не удалось сохранить компанию.');}}}><Save size={16}/>Сохранить компанию</button></div></div>}</div><label>Статус<input value={editing.status} onChange={e=>update('status',e.target.value)}/></label><div className="wide member-picker"><div className="member-picker-heading"><div><strong>Участники группы</strong><p>Добавьте артистов из каталога, чтобы связать их профили с группой.</p></div><button type="button" className="button secondary" onClick={()=>update('members',[...(editing.members||[]),''])}><Plus size={16}/>Добавить участника</button></div>{(editing.members||[]).map((member,index)=><div className="member-picker-row" key={`${member}-${index}`}><span className="member-picker-number">{index+1}</span><select aria-label={`Участник ${index+1}`} value={member} onChange={e=>{const members=[...(editing.members||[])];members[index]=e.target.value;update('members',members);update('memberCount',members.filter(Boolean).length);}}><option value="">Выберите артиста</option>{member&&!idols.some(idol=>idol.name===member)&&<option value={member}>{member} · без профиля</option>}{idols.filter(idol=>idol.name===member||!(editing.members||[]).includes(idol.name)).map(idol=><option key={idol.id} value={idol.name}>{idol.name}</option>)}</select><button type="button" className="admin-delete-action" aria-label={`Удалить участника ${member||index+1}`} onClick={()=>{const members=(editing.members||[]).filter((_,memberIndex)=>memberIndex!==index);update('members',members);update('memberCount',members.filter(Boolean).length);}}><X size={17}/></button></div>)}{!(editing.members||[]).length&&<p className="member-picker-empty">Участники пока не добавлены.</p>}</div></>}
      {!isGroup&&<><label className="wide">Краткое содержание<textarea rows={5} value={editing.summary} onChange={e=>update('summary',e.target.value)}/></label><RelationRows title="Связанные группы" addLabel="Добавить группу" selectedIds={editing.groupIds||[]} options={groups} onChange={value=>update('groupIds',value)}/><RelationRows title="Связанные артисты" addLabel="Добавить артиста" selectedIds={editing.idolIds||[]} options={idols} onChange={value=>update('idolIds',value)}/><RelationRows title="Связанные компании" addLabel="Добавить компанию" selectedIds={editing.agencyIds||[]} options={agencies.map(({id,name})=>({id,name}))} onChange={value=>update('agencyIds',value)}/></>}
      {isGroup ? <>
        <div className="wide admin-panel-heading"><div><h3>Официальные страницы группы</h3><p>Добавь ссылки на официальные аккаунты. Они появятся в профиле группы как кнопки.</p></div></div>
        <label>YouTube<input type="url" placeholder="https://youtube.com/@..." value={editing.youtubeUrl??''} onChange={e=>update('youtubeUrl',e.target.value)}/></label><label>Instagram<input type="url" placeholder="https://instagram.com/..." value={editing.instagramUrl??''} onChange={e=>update('instagramUrl',e.target.value)}/></label><label>TikTok<input type="url" placeholder="https://tiktok.com/@..." value={editing.tiktokUrl??''} onChange={e=>update('tiktokUrl',e.target.value)}/></label>
        <div className="wide admin-panel-heading"><div><h3>Фото для карточки в каталоге «Группы»</h3><p>Отдельное изображение и кадрирование для каталога. Можно приблизить фотографию независимо от страницы группы.</p></div></div>
        <label className="wide">Фотография карточки<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0],'groupCardPhoto')}/><small>Если не загрузить отдельное фото, будет использоваться фотография страницы группы.</small></label>
        <label>Положение по горизонтали<input type="range" min="0" max="100" value={Number(editing.groupCardPhotoPositionX??50)} onChange={e=>update('groupCardPhotoPositionX',Number(e.target.value))}/></label>
        <label>Положение по вертикали<input type="range" min="0" max="100" value={Number(editing.groupCardPhotoPositionY??50)} onChange={e=>update('groupCardPhotoPositionY',Number(e.target.value))}/></label>
        <label className="wide">Масштаб фото карточки <strong>{Math.round(Number(editing.groupCardPhotoScale??1.25)*100)}%</strong><input type="range" min="125" max="300" step="5" value={Math.max(125,Math.min(300,Math.round(Number(editing.groupCardPhotoScale??1.25)*100)))} onChange={e=>update('groupCardPhotoScale',Number(e.target.value)/100)}/><small>Минимальный масштаб 125% позволяет перемещать изображение по горизонтали и вертикали.</small></label>
        <div className="admin-photo-preview"><img src={editing.groupCardPhoto||editing.groupPhoto} alt="Предпросмотр фотографии карточки" style={{...getPhotoCropStyle(editing.groupCardPhotoPositionX??50,editing.groupCardPhotoPositionY??50,editing.groupCardPhotoScale??1.25),objectFit:'cover'}}/></div>
        <div className="wide admin-panel-heading"><div><h3>Главная фотография страницы группы</h3><p>Это большое изображение в профиле группы. Оно показывается целиком, без обрезания участников.</p></div></div>
        <label className="wide">Фотография страницы группы<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0],'groupPhoto')}/><small>Изменение этого изображения не затронет фото карточки, если для неё загружено отдельное фото.</small></label>
        <label>Положение по горизонтали<input type="range" min="0" max="100" value={Number(editing.groupPhotoPositionX??50)} onChange={e=>update('groupPhotoPositionX',Number(e.target.value))}/></label>
        <label>Положение по вертикали<input type="range" min="0" max="100" value={Number(editing.groupPhotoPositionY??50)} onChange={e=>update('groupPhotoPositionY',Number(e.target.value))}/></label>
        <label className="wide">Масштаб фото страницы <strong>{Math.round(Number(editing.groupPhotoScale??1.25)*100)}%</strong><input type="range" min="125" max="300" step="5" value={Math.max(125,Math.min(300,Math.round(Number(editing.groupPhotoScale??1.25)*100)))} onChange={e=>update('groupPhotoScale',Number(e.target.value)/100)}/><small>Масштаб создаёт запас для перемещения фотографии по горизонтали и вертикали.</small></label>
        <div className="admin-photo-preview"><img src={editing.groupPhoto} alt="Предпросмотр фотографии страницы группы" style={{...getPhotoCropStyle(editing.groupPhotoPositionX??50,editing.groupPhotoPositionY??50,editing.groupPhotoScale??1.25),objectFit:'contain',maxWidth:'100%'}}/></div>
      </> : <>
        <label className="wide">Фотография<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0],'image')}/><small>Изображение сохранится локально в этом браузере.</small></label>
        <label>Положение по горизонтали<input type="range" min="0" max="100" value={Number(editing.imagePositionX??50)} onChange={e=>update('imagePositionX',Number(e.target.value))}/></label>
        <label>Положение по вертикали<input type="range" min="0" max="100" value={Number(editing.imagePositionY??50)} onChange={e=>update('imagePositionY',Number(e.target.value))}/></label>
        <label className="wide">Масштаб фотографии <strong>{Math.round(Number(editing.imageScale??1)*100)}%</strong><input type="range" min="100" max="200" step="5" value={Math.max(100,Math.min(200,Math.round(Number(editing.imageScale??1)*100)))} onChange={e=>update('imageScale',Number(e.target.value)/100)}/></label>
        <div className="admin-photo-preview">{editing.image&&<img src={editing.image} alt="Предпросмотр" style={{objectPosition:`${editing.imagePositionX??50}% ${editing.imagePositionY??50}%`,objectFit:'cover',transform:`scale(${editing.imageScale??1})`}}/>}</div>
      </>}
    </div><div className="admin-form-actions"><button type="button" className="button secondary" onClick={()=>setEditing(null)}>Отмена</button><button className="button primary" type="submit"><Save size={16}/>Сохранить</button></div></form> : <div className="admin-artist-grid">{filtered.map(item=>{const card=getCardData(item);return <article className="admin-artist-card" key={item.id}><div className="admin-artist-photo">{card.image?<img src={card.image} alt=""/>:<ImagePlus size={22}/>}</div><div className="admin-artist-copy"><strong>{card.title}</strong><span>{card.subtitle}</span></div><button className="admin-edit-button" onClick={()=>setEditing(isGroup?({...card.draft,debut:toDateField(card.draft.debut)} as ManagedDraft):card.draft)}><FilePenLine size={15}/>Изменить</button><button className="admin-delete-action" onClick={()=>void remove(item)} aria-label="Удалить"><Trash2 size={15}/></button></article>})}</div>}
  </section>;
}

function ReferenceManager<T extends AdminAgency | AdminAlbum>({entity,title,items,groups=[],idols=[],onSave}:{entity:'agencies'|'albums';title:string;items:T[];groups?:{id:string;name:string}[];idols?:{id:string;name:string}[];onSave:(items:T[],changed?:T,deletedId?:string)=>Promise<void>}) {
  const [editing,setEditing]=useState<T|null>(null);
  const [search,setSearch]=useState('');
  const isAlbum=entity==='albums';
  const agencyDraft=editing as AdminAgency|null;
  const albumDraft=editing as AdminAlbum|null;
  const filtered=items.filter((item)=>{
    const label=isAlbum?(item as AdminAlbum).title:(item as AdminAgency).name;
    return label.toLocaleLowerCase().includes(search.toLocaleLowerCase());
  });
  const create=()=>setEditing((isAlbum
    ? {id:`album-${crypto.randomUUID()}`,title:'',type:'unknown',groupIds:[],idolIds:[]}
    : {id:`agency-${crypto.randomUUID()}`,name:''}) as T);
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(!editing)return;
    const saved=(isAlbum?{...albumDraft,groupIds:(albumDraft?.groupIds||[]).filter(Boolean),idolIds:(albumDraft?.idolIds||[]).filter(Boolean),idolCreditRoles:Object.fromEntries((albumDraft?.idolIds||[]).filter(Boolean).map(id=>[id,albumDraft?.idolCreditRoles?.[id]||'performer']))}:editing) as T;
    const exists=items.some(item=>item.id===saved.id);
    const next=exists?items.map(item=>item.id===saved.id?saved:item):[saved,...items];
    try { await onSave(next,saved); setEditing(null); }
    catch { /* Parent displays the API error. */ }
  };
  const remove=async(item:T)=>{
    const label=isAlbum?(item as AdminAlbum).title:(item as AdminAgency).name;
    if(!window.confirm(`Архивировать «${label}»?`))return;
    try { await onSave(items.filter(entry=>entry.id!==item.id),undefined,item.id); }
    catch { /* Parent displays the API error. */ }
  };
  const setAgency=(key:keyof AdminAgency,value:string)=>{
    if(agencyDraft)setEditing({...agencyDraft,[key]:value} as T);
  };
  const setAlbum=(key:keyof AdminAlbum,value:unknown)=>{
    setEditing(current=>current?({...current,[key]:value} as T):current);
  };
  return <section>
    <div className="admin-page-heading"><div><h1>{title}</h1></div><div className="admin-heading-count"><strong>{items.length}</strong><span>записей</span></div></div>
    <div className="admin-manager-toolbar"><div className="admin-search catalog-search"><Search size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder={`Поиск: ${title.toLowerCase()}`}/></div><button className="button primary" onClick={create}><Plus size={16}/>Добавить {isAlbum?'альбом':'компанию'}</button></div>
    {editing ? <form className="admin-edit-form" onSubmit={submit}>
      <div className="admin-panel-heading"><div><h2>{isAlbum?'Карточка альбома':'Карточка компании'}</h2></div><button type="button" className="admin-icon-button" onClick={()=>setEditing(null)}><X size={18}/></button></div>
      <div className="admin-form-grid">
        {isAlbum ? <>
          <label>Название альбома<input required value={albumDraft?.title??''} onChange={event=>setAlbum('title',event.target.value)}/></label>
          <label>Тип релиза<select value={albumDraft?.type??'unknown'} onChange={event=>setAlbum('type',event.target.value as AdminAlbum['type'])}><option value="studio">Студийный</option><option value="mini">Мини-альбом</option><option value="single">Сингл</option><option value="ep">EP</option><option value="compilation">Сборник</option><option value="ost">Саундтрек</option><option value="project">Проект</option><option value="unknown">Не указан</option></select></label>
          <label>Дата релиза<input type="date" value={albumDraft?.releaseDate??''} onChange={event=>setAlbum('releaseDate',event.target.value)}/></label>
      <label>Год релиза<input type="number" min="1900" max={new Date().getFullYear()+1} value={albumDraft?.year??''} onChange={event=>setAlbum('year',event.target.value)}/></label>
          <label className="wide">Описание<textarea rows={4} value={albumDraft?.description??''} onChange={event=>setAlbum('description',event.target.value)}/></label>
          <RelationRows title="Группы-исполнители" addLabel="Добавить группу" selectedIds={albumDraft?.groupIds??[]} options={groups} onChange={value=>setAlbum('groupIds',value)}/>
          <AlbumCreditRows selectedIds={albumDraft?.idolIds??[]} roles={albumDraft?.idolCreditRoles??{}} options={idols} onChangeIds={value=>setAlbum('idolIds',value)} onChangeRoles={value=>setAlbum('idolCreditRoles',value)}/>
          <label className="wide">Источник<input value={albumDraft?.sourceUrl??''} onChange={event=>setAlbum('sourceUrl',event.target.value)}/></label>
          <label className="wide">Обложка<input type="file" accept="image/*" onChange={async event=>{const file=event.target.files?.[0];if(file){try{setAlbum('coverImage',await optimizeUploadedImage(file));}catch{window.alert('Не удалось обработать изображение.');}}}}/></label>
          {albumDraft?.coverImage&&<div className="admin-photo-preview"><img src={albumDraft.coverImage} alt="Предпросмотр обложки"/></div>}
        </> : <>
          <label>Название компании<input required value={agencyDraft?.name??''} onChange={event=>setAgency('name',event.target.value)}/></label>
          <label>Страна<input value={agencyDraft?.country??''} onChange={event=>setAgency('country',event.target.value)}/></label>
          <label className="wide">Сайт<input type="url" value={agencyDraft?.website??''} onChange={event=>setAgency('website',event.target.value)}/></label>
          <label className="wide">Описание<textarea rows={4} value={agencyDraft?.description??''} onChange={event=>setAgency('description',event.target.value)}/></label>
        </>}
      </div>
      <div className="admin-form-actions"><button type="button" className="button secondary" onClick={()=>setEditing(null)}>Отмена</button><button className="button primary" type="submit"><Save size={16}/>Сохранить</button></div>
    </form> : <div className="admin-artist-grid">{filtered.map(item=>{const label=isAlbum?(item as AdminAlbum).title:(item as AdminAgency).name;const sub=isAlbum?`${(item as AdminAlbum).year??''} · ${(item as AdminAlbum).type}`:(item as AdminAgency).country??'Компания';const image=isAlbum?(item as AdminAlbum).coverImage:undefined;return <article className="admin-artist-card" key={item.id}><div className="admin-artist-photo">{image?<img src={image} alt=""/>:isAlbum?<Disc3 size={22}/>:<Building2 size={22}/>}</div><div className="admin-artist-copy"><strong>{label}</strong><span>{sub}</span></div><button className="admin-edit-button" onClick={()=>setEditing(item)}><FilePenLine size={15}/>Изменить</button><button className="admin-delete-action" onClick={()=>void remove(item)} aria-label="Архивировать"><Trash2 size={15}/></button></article>})}</div>}
  </section>;
}

function RelationRows({title,addLabel,selectedIds,options,onChange}:{title:string;addLabel:string;selectedIds:string[];options:{id:string;name:string}[];onChange:(ids:string[])=>void}) {
  const setAt=(index:number,value:string)=>{const next=[...selectedIds];next[index]=value;onChange(next);};
  const removeAt=(index:number)=>onChange(selectedIds.filter((_,itemIndex)=>itemIndex!==index));
  return <div className="wide member-picker relation-picker"><div className="member-picker-heading"><div><strong>{title}</strong><p>Связывайте материал только с записями из каталога.</p></div><button type="button" className="button secondary" onClick={()=>onChange([...selectedIds,''])}><Plus size={16}/>{addLabel}</button></div>{selectedIds.map((id,index)=><div className="member-picker-row" key={`${id}-${index}`}><span className="member-picker-number">{index+1}</span><select aria-label={`${title}: запись ${index+1}`} value={id} onChange={event=>setAt(index,event.target.value)}><option value="">Выберите запись</option>{id&&!options.some(option=>option.id===id)&&<option value={id}>Запись недоступна</option>}{options.filter(option=>option.id===id||!selectedIds.includes(option.id)).map(option=><option key={option.id} value={option.id}>{option.name}</option>)}</select><button type="button" className="admin-delete-action" aria-label={`Удалить связь ${index+1}`} onClick={()=>removeAt(index)}><X size={17}/></button></div>)}{selectedIds.length===0&&<p className="member-picker-empty">Связи пока не добавлены.</p>}</div>;
}

const albumCreditRoleLabels:Record<CreditRole,string>={performer:'Исполнитель',collaborator:'Совместный исполнитель',featured:'Приглашённый артист',author:'Автор',composer:'Композитор',producer:'Продюсер',arranger:'Аранжировщик',other:'Другая роль'};

function AlbumCreditRows({selectedIds,roles,options,onChangeIds,onChangeRoles}:{selectedIds:string[];roles:Record<string,CreditRole>;options:{id:string;name:string}[];onChangeIds:(ids:string[])=>void;onChangeRoles:(roles:Record<string,CreditRole>)=>void}) {
  const add=()=>onChangeIds([...selectedIds,'']);
  const changeId=(index:number,id:string)=>{
    const previous=selectedIds[index];const next=[...selectedIds];next[index]=id;onChangeIds(next);
    const nextRoles={...roles};if(previous)delete nextRoles[previous];if(id&&!nextRoles[id])nextRoles[id]='performer';onChangeRoles(nextRoles);
  };
  const remove=(index:number)=>{const removed=selectedIds[index];onChangeIds(selectedIds.filter((_,itemIndex)=>itemIndex!==index));if(removed){const next={...roles};delete next[removed];onChangeRoles(next);}};
  return <div className="wide member-picker relation-picker"><div className="member-picker-heading"><div><strong>Артисты альбома</strong><p>Укажите роль каждого артиста. Для приглашённых и сольных исполнителей выберите соответствующую роль.</p></div><button type="button" className="button secondary" onClick={add}><Plus size={16}/>Добавить артиста</button></div>{selectedIds.map((id,index)=><div className="member-picker-row album-credit-row" key={`${id}-${index}`}><span className="member-picker-number">{index+1}</span><select aria-label={`Артист альбома ${index+1}`} value={id} onChange={event=>changeId(index,event.target.value)}><option value="">Выберите артиста</option>{id&&!options.some(option=>option.id===id)&&<option value={id}>Артист недоступен</option>}{options.filter(option=>option.id===id||!selectedIds.includes(option.id)).map(option=><option key={option.id} value={option.id}>{option.name}</option>)}</select><select aria-label={`Роль артиста ${index+1}`} value={id?(roles[id]||'performer'):'performer'} disabled={!id} onChange={event=>id&&onChangeRoles({...roles,[id]:event.target.value as CreditRole})}>{Object.entries(albumCreditRoleLabels).map(([role,label])=><option key={role} value={role}>{label}</option>)}</select><button type="button" className="admin-delete-action" aria-label={`Удалить артиста ${index+1}`} onClick={()=>remove(index)}><X size={17}/></button></div>)}{!selectedIds.length&&<p className="member-picker-empty">Артисты не добавлены. Если релиз исполняет вся группа, выберите группу выше.</p>}</div>;
}

function MessageDetail({item,onStatus,onReply,onDelete}:{item:Correction;onStatus:(status:CorrectionStatus)=>void;onReply:(reply:string)=>void;onDelete:()=>void}) {
  const [reply,setReply] = useState(item.adminReply??'');
  const [saved,setSaved] = useState(false);
  const saveReply = () => { onReply(reply); setSaved(true); };
  return <div className="admin-detail-inner"><div className="admin-detail-header"><div><span className="admin-eyebrow">ВХОДЯЩЕЕ ОБРАЩЕНИЕ</span><h2>{item.target||'Общее предложение'}</h2></div><span className={`admin-status-pill ${item.status??'new'}`}>{statusLabels[item.status??'new']}</span></div><div className="admin-sender"><div className="admin-message-avatar large">{(item.name || 'Г').trim().charAt(0).toUpperCase()}</div><div><strong>{item.name?.trim() || 'Без имени'}</strong><a href={`mailto:${item.email}`}>{item.email}</a></div></div><div className="admin-detail-date"><Clock3 size={14}/>{new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeStyle:'short'}).format(new Date(item.createdAt))}</div><div className="admin-user-message"><span>СООБЩЕНИЕ ПОЛЬЗОВАТЕЛЯ</span><p>{item.message}</p></div><div className="admin-detail-section"><label htmlFor="admin-reply">Внутренняя заметка администратора</label><textarea id="admin-reply" rows={4} value={reply} onChange={e=>{setReply(e.target.value);setSaved(false);}} placeholder="Например: проверить дату релиза по официальному источнику..."/><button className="button secondary" onClick={saveReply}>Сохранить заметку</button>{saved&&<small className="admin-saved-note">Заметка сохранена</small>}</div><div className="admin-detail-section"><span className="admin-detail-label">СТАТУС ОБРАЩЕНИЯ</span><div className="admin-status-actions"><button className={(item.status??'new')==='new'?'current':''} onClick={()=>onStatus('new')}>Новое</button><button className={item.status==='in_progress'?'current':''} onClick={()=>onStatus('in_progress')}><Clock3 size={14}/>В работе</button><button className={item.status==='resolved'?'current':''} onClick={()=>onStatus('resolved')}><CheckCheck size={14}/>Решено</button></div></div><div className="admin-detail-footer"><button className="admin-delete-action" onClick={onDelete}>Удалить обращение</button><a href={`mailto:${item.email}?subject=${encodeURIComponent('Ответ по обращению в IDOLVERSE')}`} className="button primary">Ответить по email ↗</a></div></div>;
}

function CheckCircle2Icon(){ return <CheckCheck size={17}/>; }
