import { useEffect, useLayoutEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from './app/hooks';
import { Layout } from './components/Layout';
import { loadIdols } from './features/idols/idolsSlice';
import { AdminPage } from './pages/AdminPage';
import { CorrectionsPage } from './pages/CorrectionsPage';
import { GroupDetailPage } from './pages/GroupDetailPage';
import { GroupsPage } from './pages/GroupsPage';
import { HomePage } from './pages/HomePage';
import { IdolDetailPage } from './pages/IdolDetailPage';
import { IdolsPage } from './pages/IdolsPage';
import { NewsPage } from './pages/NewsPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { AgenciesPage, AgencyDetailPage } from './pages/AgenciesPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { fetchGroups } from './utils/contentStorage';

const siteName = 'IDOLVERSE';
const defaultDescription = 'Каталог K-pop, C-pop и J-pop артистов и групп: профили, участники, альбомы и новости.';

function setMeta(name: string, content: string, attribute: 'name' | 'property' = 'name') {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, name);
    document.head.append(element);
  }
  element.content = content;
}

function SearchMetadata() {
  const { pathname } = useLocation();

  useEffect(() => {
    let active = true;
    const path = pathname.replace(/\/$/, '') || '/';
    const details = {
      '/': ['Каталог K-pop, C-pop и J-pop артистов', defaultDescription],
      '/idols': ['Каталог K-pop, C-pop и J-pop артистов', 'Профили K-pop, C-pop и J-pop артистов: группы, агентства, страны и биографии.'],
      '/groups': ['Каталог K-pop, C-pop и J-pop групп', 'Ищи азиатские музыкальные группы по названию, участникам, агентству и стране.'],
      '/agencies': ['Агентства K-pop, C-pop и J-pop артистов', 'Каталог музыкальных агентств и связанных с ними азиатских артистов и групп.'],
      '/news': ['Новости азиатской поп-музыки', 'Новости и материалы о K-pop, C-pop и J-pop артистах и группах.'],
    } as Record<string, [string, string]>;
    let [title, description] = details[path] ?? ['Каталог азиатской поп-музыки', defaultDescription];
    const isPrivate = ['/admin', '/favorites', '/corrections', '/verify-email'].includes(path);

    const update = () => {
      if (!active) return;
      document.title = `${title} — ${siteName}`;
      setMeta('description', description);
      setMeta('robots', isPrivate ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
      setMeta('og:title', document.title, 'property');
      setMeta('og:description', description, 'property');
      setMeta('og:url', window.location.href, 'property');
      let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.append(canonical);
      }
      canonical.href = `${window.location.origin}${path}`;
    };

    const match = path.match(/^\/(groups|idols|agencies)\/([^/]+)$/);
    if (match) {
      const [, type, id] = match;
      const load = type === 'groups'
        ? fetchGroups()
        : fetch(`/api/${type}`).then((response) => response.ok ? response.json() : []);
      void load.then((items: any[]) => {
        const item = items.find((entry) => entry.id === id);
        if (item) {
          const label = type === 'groups' ? 'группа' : type === 'idols' ? 'артист' : 'агентство';
          title = `${item.name} — ${label}`;
          description = item.bio || item.description || `${item.name}: профиль, участники, релизы и информация на IDOLVERSE.`;
          update();
        }
      }).catch(() => undefined);
    }
    update();
    return () => { active = false; };
  }, [pathname]);

  return null;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    // Let React Router, rather than the browser, decide where a new page starts.
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  useLayoutEffect(() => {
    if (hash) {
      // Hash navigation is intentional (for example, opening a specific news item).
      const frame = window.requestAnimationFrame(() => {
        const target = document.getElementById(decodeURIComponent(hash.slice(1)));
        if (target) {
          target.scrollIntoView({ block: 'start', behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }

    // Use an instant reset: the global CSS smooth scrolling must not animate
    // from the previous page's position and leave the new page halfway down.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, hash]);

  return null;
}

function AppRoutes() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((state) => state.idols.status);

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(loadIdols());
    }
  }, [dispatch, status]);

  return (
    <Routes>
      <Route path="/admin" element={<AdminPage />} />
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="/idols" element={<IdolsPage />} />
        <Route path="/groups" element={<GroupsPage />} />
        <Route path="/groups/:id" element={<GroupDetailPage />} />
        <Route path="/agencies" element={<AgenciesPage />} />
        <Route path="/agencies/:id" element={<AgencyDetailPage />} />
        <Route path="/idols/:id" element={<IdolDetailPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/corrections" element={<CorrectionsPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route
          path="*"
          element={
            <div className="page state-panel">
              <h1>Страница не найдена</h1>
              <p>Такой страницы пока нет в IDOLVERSE.</p>
            </div>
          }
        />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ScrollToTop />
      <SearchMetadata />
      <AppRoutes />
    </BrowserRouter>
  );
}
