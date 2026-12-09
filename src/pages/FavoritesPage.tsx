import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, LogOut, UserRound } from 'lucide-react';
import { useTranslate } from '../i18n';

type Favorite = { type: 'idol' | 'group' | 'agency'; id: string; name: string; createdAt: string };
type Session = { name: string; email: string; role: string };

export function FavoritesPage() {
  const tr = useTranslate();
  const [session, setSession] = useState<Session | null>(null);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notificationsEnabled,setNotificationsEnabled]=useState(true);
  const [preferenceBusy,setPreferenceBusy]=useState(false);
  const load = async () => {
    setLoading(true);
    try {
      const me = await fetch('/api/auth/me');
      if (!me.ok) { setSession(null); setFavorites([]); return; }
      const user = await me.json(); setSession(user);
      const prefs=await fetch('/api/notifications/preferences');
      if(prefs.ok)setNotificationsEnabled((await prefs.json()).inSiteEnabled);
      const response = await fetch('/api/favorites');
      if (!response.ok) throw new Error('Не удалось загрузить избранное');
      setFavorites(await response.json());
    } catch (e) { setError(e instanceof Error ? e.message : 'Ошибка загрузки'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST' }); setSession(null); setFavorites([]); window.dispatchEvent(new Event('idolverse-auth-changed')); };
  const toggleNotifications=async()=>{setPreferenceBusy(true);setError('');try{const response=await fetch('/api/notifications/preferences',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({inSiteEnabled:!notificationsEnabled})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||(response.status===404?'Перезапусти API, чтобы применить настройки уведомлений.':'Не удалось сохранить настройку'));setNotificationsEnabled(result.inSiteEnabled);}catch(e){setError(e instanceof Error?e.message:'Ошибка сохранения');}finally{setPreferenceBusy(false);}};

  return <div className="page favorites-page">
    <div className="page-heading"><h1>{tr('Избранное')}</h1><p>{tr('Артисты и группы, за обновлениями которых вы следите.')}</p></div>
    {loading ? <div className="state-panel">{tr('Загружаем аккаунт…')}</div> : !session ? <div className="state-panel"><UserRound size={28}/><h2>{tr('Войдите или создайте аккаунт')}</h2><p>{tr('После входа здесь появятся сохранённые артисты и группы.')}</p><p>{tr('Чтобы войти, нажмите на значок профиля в правом верхнем углу.')}</p></div> : <>
      <div className="favorites-account"><span>{session.name} · {session.email}</span><button className="button secondary" onClick={() => void logout()}><LogOut size={16}/>{tr('Выйти')}</button></div>
      <section className="notification-preference"><div><strong>Уведомления на сайте</strong><p>Получать новости и релизы об объектах из избранного.</p></div><label><input type="checkbox" checked={notificationsEnabled} disabled={preferenceBusy} onChange={()=>void toggleNotifications()}/><span>{notificationsEnabled?'Включены':'Выключены'}</span></label></section>
      {error && <p role="alert">{error}</p>}
      {favorites.length ? <div className="favorites-list">{favorites.map(item => <article className="favorite-row" key={`${item.type}-${item.id}`}><Heart size={18}/><div><strong>{item.name}</strong><span>{item.type === 'idol' ? 'Артист' : item.type === 'group' ? 'Группа' : 'Компания'}</span></div><Link className="button secondary" to={`/${item.type === 'idol' ? 'idols' : item.type === 'group' ? 'groups' : 'agencies'}/${encodeURIComponent(item.id)}`}>Открыть</Link></article>)}</div> : <div className="state-panel"><h2>Пока ничего нет</h2><p>Добавьте артистов, группы или компании в избранное.</p></div>}
    </>}
  </div>;
}
