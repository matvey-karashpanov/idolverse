import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

type SiteNotification = {
  id: string;
  eventType: 'created' | 'updated' | 'news_published';
  targetType: 'album' | 'news';
  title: string;
  createdAt: string;
  readAt: string | null;
  href: string;
};

export function NotificationsBell() {
  const [items,setItems]=useState<SiteNotification[]>([]);
  const [signedIn,setSignedIn]=useState(false);
  const [open,setOpen]=useState(false);
  const [error,setError]=useState('');
  const refresh=useCallback(async()=>{
    try {
      const sessionResponse=await fetch('/api/auth/me');
      if(!sessionResponse.ok){setSignedIn(false);setItems([]);return;}
      const session=await sessionResponse.json();
      if(session.role!=='user'){setSignedIn(false);setItems([]);return;}
      setSignedIn(true);
      const response=await fetch('/api/notifications');
      if(!response.ok)throw new Error('Не удалось загрузить уведомления. Перезапустите API и обновите страницу.');
      setItems(await response.json());setSignedIn(true);setError('');
    } catch { setError('Не удалось загрузить уведомления. Проверьте, что API запущен.'); }
  },[]);
  useEffect(()=>{
    void refresh();
    const timer=window.setInterval(()=>void refresh(),45000);
    const onAuthChange=()=>void refresh();
    window.addEventListener('idolverse-auth-changed',onAuthChange);
    return ()=>{window.clearInterval(timer);window.removeEventListener('idolverse-auth-changed',onAuthChange);};
  },[refresh]);
  const unread=items.filter(item=>!item.readAt).length;
  const markRead=async(id:string)=>{
    setItems(current=>current.map(item=>item.id===id?{...item,readAt:new Date().toISOString()}:item));
    await fetch(`/api/notifications/${encodeURIComponent(id)}`,{method:'PATCH'}).catch(()=>undefined);
  };
  const markAllRead=async()=>{
    await fetch('/api/notifications/read-all',{method:'PATCH'}).catch(()=>undefined);
    setItems(current=>current.map(item=>({...item,readAt:item.readAt||new Date().toISOString()})));
  };
  if(!signedIn)return null;
  return <div className="notifications-wrap">
    <button className="header-account-button notifications-button" type="button" aria-label={`Уведомления: ${unread} непрочитанных`} aria-expanded={open} onClick={()=>{setOpen(value=>!value);if(!open)void refresh();}}>
      <Bell size={19}/>{unread>0&&<span className="notifications-count">{unread>99?'99+':unread}</span>}
    </button>
    {open&&<section className="notifications-panel" aria-label="Уведомления">
      <div className="notifications-panel-heading"><div><strong>Уведомления</strong><span>{unread?`${unread} непрочитанных`:'Всё прочитано'}</span></div>{unread>0&&<button type="button" onClick={()=>void markAllRead()} aria-label="Отметить все прочитанными"><CheckCheck size={17}/></button>}</div>
      {error&&<p className="notifications-empty" role="alert">{error}</p>}
      {!items.length&&!error&&<p className="notifications-empty">Пока новых обновлений нет. Добавьте артистов или группы в избранное.</p>}
      {items.length>0&&<div className="notifications-list">{items.map(item=><Link className={`notification-item ${item.readAt?'is-read':''}`} key={item.id} to={item.href} onClick={()=>{void markRead(item.id);setOpen(false);}}><span className="notification-type">{item.targetType==='news'?(item.eventType==='updated'?'Новость обновлена':'Новая новость'):(item.eventType==='updated'?'Альбом обновлён':'Новый альбом')}</span><strong>{item.title}</strong><time dateTime={item.createdAt}>{new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(item.createdAt))}</time></Link>)}</div>}
    </section>}
  </div>;
}
