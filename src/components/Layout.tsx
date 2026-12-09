import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Menu, UserRound, X } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { NotificationsBell } from './NotificationsBell';
import { languages, translateTree, useLanguage, type Language } from '../i18n';

export function Layout() {
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [registerMode, setRegisterMode] = useState(false);
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    void fetch('/api/auth/me')
      .then(async (response) => { if (!response.ok) return; const user=await response.json(); if (user.role==='admin') navigate('/admin', { replace: true }); })
      .catch(() => undefined);
  }, [navigate]);

  const closeMenu = () => setMenuOpen(false);

  const openAdminLogin = () => {
    setAuthOpen(true);
    setAuthError('');
    setEmail('');
    setPassword('');
    setRegisterMode(false);
  };

  const submitAdminLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError('');
    let destinationRole = '';
    try {
      const response = await fetch(registerMode ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName }),
      });
      if (!response.ok) {
        const result=await response.json().catch(()=>({})); setAuthError(result.error || 'Не удалось войти. Проверьте данные.');
        return;
      }
      const user=await response.json(); destinationRole=user.role;
    } catch {
      setAuthError('Не удалось связаться с сервером. Проверьте, что API запущен.');
      return;
    }

    setAuthOpen(false);
    setEmail('');
    setPassword('');
    window.dispatchEvent(new Event('idolverse-auth-changed'));
    navigate(destinationRole==='admin' ? '/admin' : '/favorites', { replace: true });
  };

  return (
    <>
      <header className="header">
        <Link className="brand" to="/" onClick={closeMenu}>
          <span className="iv-logo-mark" aria-hidden="true">IV</span>
          <span>IDOLVERSE</span>
        </Link>

        <button
          className="menu-toggle"
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
          aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
          type="button"
        >
          {menuOpen ? <X /> : <Menu />}
        </button>

        <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
          <NavLink to="/" end onClick={closeMenu}>{t('home')}</NavLink>
          <NavLink to="/idols" onClick={closeMenu}>{t('idols')}</NavLink>
          <NavLink to="/groups" onClick={closeMenu}>{t('groups')}</NavLink>
          <NavLink to="/agencies" onClick={closeMenu}>{t('agencies')}</NavLink>
          <NavLink to="/news" onClick={closeMenu}>{t('news')}</NavLink>
          <NavLink to="/corrections" onClick={closeMenu}>{t('feedback')}</NavLink>
          <NavLink to="/favorites" onClick={closeMenu}>{t('favorites')}</NavLink>
        </nav>

        <div className="header-account">
          <select className="language-toggle" aria-label="Language" value={language} onChange={(event) => setLanguage(event.target.value as Language)}>{languages.map((code) => <option key={code} value={code}>{code.toUpperCase()}</option>)}</select>
          <NotificationsBell />
          <button
            className="header-account-button"
            onClick={openAdminLogin}
            aria-label="Вход или регистрация"
            title="Вход или регистрация"
            type="button"
          >
            <UserRound size={19} />
          </button>
        </div>
      </header>

      <main className="app-main">
        {translateTree(<Outlet />, language)}
      </main>

      <footer className="footer">
        <span>© 2025 IDOLVERSE. {language === 'ru' ? 'Все права защищены' : language === 'en' ? 'All rights reserved' : language === 'ko' ? 'All rights reserved' : language === 'zh' ? '版权所有' : '無断転載を禁じます'}</span>
      </footer>

      {authOpen && (
        <div
          className="auth-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setAuthOpen(false);
            }
          }}
        >
          <section
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
          >
            <button
              className="auth-close"
              onClick={() => setAuthOpen(false)}
              aria-label="Закрыть"
              type="button"
            >
              <X size={20} />
            </button>

            <div className="auth-icon">
              <UserRound size={23} />
            </div>
            <span className="auth-eyebrow">WELCOME TO IDOLVERSE</span>
            <h2 id="auth-title">{registerMode ? (language === 'ru' ? 'Создать аккаунт' : language === 'en' ? 'Create account' : language === 'ko' ? '계정 만들기' : language === 'zh' ? '创建账户' : 'アカウントを作成') : (language === 'ru' ? 'Войти в IDOLVERSE' : language === 'en' ? 'Sign in to IDOLVERSE' : language === 'ko' ? 'IDOLVERSE 로그인' : language === 'zh' ? '登录 IDOLVERSE' : 'IDOLVERSE にログイン')}</h2>

            <form className="auth-form" onSubmit={submitAdminLogin}>
              {registerMode && <label>Имя<input value={displayName} onChange={(event)=>setDisplayName(event.target.value)} required maxLength={80} autoComplete="name"/></label>}
              <label>
                Электронная почта
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  required
                  autoComplete="username"
                />
              </label>

              <label>
                Пароль
                <div className="auth-password">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Введите пароль"
                    required
                    minLength={registerMode ? 12 : 1}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>

              {authError && <p className="auth-message" role="alert">{authError}</p>}

              <button className="auth-submit" type="submit">
                {registerMode ? 'Создать аккаунт' : 'Войти'}
              </button>
            </form>
            <p className="auth-switch">{registerMode ? 'Уже есть аккаунт?' : 'Впервые на сайте?'} <button type="button" onClick={()=>{setRegisterMode(!registerMode);setAuthError('');}}> {registerMode ? 'Войти' : 'Создать аккаунт'}</button></p>

          </section>
        </div>
      )}
    </>
  );
}
