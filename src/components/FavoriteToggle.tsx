import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';

export function FavoriteToggle({ type, id, label }: { type: 'idol' | 'group' | 'agency'; id: string; label: string }) {
  const [favorite, setFavorite] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    void fetch('/api/favorites').then(async (response) => {
      if (!active) return;
      if (response.status === 401) return;
      if (!response.ok) return;
      const rows = await response.json();
      setSignedIn(true);
      setFavorite(rows.some((item: { type: string; id: string }) => item.type === type && item.id === id));
    }).catch(() => undefined);
    return () => { active = false; };
  }, [type, id]);

  const toggle = async () => {
    if (!signedIn) { setMessage('Войдите в аккаунт через значок профиля, чтобы сохранять избранное.'); return; }
    setBusy(true); setMessage('');
    try {
      const response = await fetch(favorite ? `/api/favorites/${type}/${encodeURIComponent(id)}` : '/api/favorites', {
        method: favorite ? 'DELETE' : 'POST',
        ...(favorite ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, id }) }),
      });
      if (!response.ok) { setMessage('Не удалось обновить избранное.'); return; }
      setFavorite(!favorite);
    } catch { setMessage('Не удалось связаться с сервером.'); }
    finally { setBusy(false); }
  };

  return <div className="favorite-control"><button type="button" className={`button secondary favorite-button ${favorite ? 'is-favorite' : ''}`} onClick={() => void toggle()} disabled={busy} aria-label={`${favorite ? 'Убрать из избранного' : 'Добавить в избранное'}: ${label}`} aria-pressed={favorite}><Heart size={17} fill={favorite ? 'currentColor' : 'none'}/>{favorite ? 'В избранном' : 'В избранное'}</button>{message && <small role="status">{message}</small>}</div>;
}
