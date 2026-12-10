import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Menu, UserRound, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { NotificationsBell } from './NotificationsBell';
import { languages, translateTree, useLanguage, type Language } from '../i18n';

export function Layout() {
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [registerMode, setRegisterMode] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState('');
  const [emailSent, setEmailSent] = useState<boolean | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    void fetch('/api/auth/me')
      .then(async (response) => { if (!response.ok) return; const user=await response.json(); if (user.role==='admin') navigate('/admin', { replace: true }); })
      .catch(() => undefined);
  }, [navigate]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const errorCode = params.get('authError');
    const shouldOpenLogin = params.get('auth') === 'login';
    if (!errorCode && !shouldOpenLogin) return;
    const messages: Record<string, string> = {
      google_not_configured: 'Вход через Google пока не настроен. Можно войти по email и паролю.',
      google_email_unverified: 'Google не подтвердил этот адрес. Используйте подтверждённый аккаунт Gmail или Google Workspace.',
      google_login_failed: 'Не удалось войти через Google. Попробуйте ещё раз или войдите по email.',
    };
    setAuthOpen(true);
    setRegisterMode(false);
    setAuthError(errorCode ? (messages[errorCode] || 'Не удалось войти через Google. Попробуйте ещё раз.') : '');
    setVerificationPending(false);
    window.history.replaceState(window.history.state, '', `${location.pathname}${location.hash}`);
  }, [location.hash, location.pathname, location.search]);

  const closeMenu = () => setMenuOpen(false);

  const openAdminLogin = () => {
    setAuthOpen(true);
    setAuthError('');
    setEmail('');
    setPassword('');
    setRegisterMode(false);
    setVerificationPending(false);
    setVerificationNotice('');
    setEmailSent(null);
    setLocalPreviewUrl('');
  };

  const submitAdminLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError('');
    setVerificationNotice('');
    setAuthBusy(true);
    try {
      const response = await fetch(registerMode ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (result.code === 'EMAIL_NOT_VERIFIED') {
          setVerificationPending(true);
          setEmailSent(null);
          setLocalPreviewUrl('');
        } else {
          setAuthError(result.error || 'Не удалось войти. Проверьте данные.');
        }
        return;
      }
      if (result.needsEmailVerification) {
        setVerificationPending(true);
        setEmailSent(Boolean(result.emailSent));
        setLocalPreviewUrl(result.localPreviewUrl || '');
        setPassword('');
        return;
      }

      setAuthOpen(false);
      setEmail('');
      setPassword('');
      window.dispatchEvent(new Event('idolverse-auth-changed'));
      navigate(result.role === 'admin' ? '/admin' : '/favorites', { replace: true });
    } catch {
      setAuthError('Не удалось связаться с сервером. Проверьте, что API запущен.');
    } finally {
      setAuthBusy(false);
    }
  };

  const resendVerification = async () => {
    setAuthBusy(true);
    setAuthError('');
    setVerificationNotice('');
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAuthError(result.error || 'Не удалось отправить письмо. Попробуйте позже.');
        return;
      }
      setVerificationNotice('Если аккаунт ожидает подтверждения, письмо отправлено. В локальной разработке ссылка появляется в терминале API.');
    } catch {
      setAuthError('Не удалось связаться с сервером. Попробуйте позже.');
    } finally {
      setAuthBusy(false);
    }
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
            <h2 id="auth-title">{verificationPending ? 'Подтвердите email' : registerMode ? (language === 'ru' ? 'Создать аккаунт' : language === 'en' ? 'Create account' : language === 'ko' ? '계정 만들기' : language === 'zh' ? '创建账户' : 'アカウントを作成') : (language === 'ru' ? 'Войти в IDOLVERSE' : language === 'en' ? 'Sign in to IDOLVERSE' : language === 'ko' ? 'IDOLVERSE 로그인' : language === 'zh' ? '登录 IDOLVERSE' : 'IDOLVERSE にログイン')}</h2>

            {verificationPending ? (
              <div className="auth-verification-pending">
                <p>Для <strong>{email}</strong> нужно подтвердить адрес по ссылке из письма.</p>
                {emailSent === true && <p className="auth-verification-note">Письмо отправлено. Проверьте входящие и папку «Спам».</p>}
                {emailSent === false && localPreviewUrl && <p className="auth-verification-note">Почтовый сервис не настроен. Для локальной проверки откройте ссылку из терминала или <a href={localPreviewUrl}>подтвердите email здесь</a>.</p>}
                {emailSent === false && !localPreviewUrl && <p className="auth-verification-note">Письмо не удалось отправить. Проверьте настройки почтового сервиса или попробуйте ещё раз.</p>}
                {emailSent === null && <p className="auth-verification-note">Проверьте входящие и папку «Спам». Если письма нет, запросите новое.</p>}
                {verificationNotice && <p className="auth-verification-note" role="status">{verificationNotice}</p>}
                {authError && <p className="auth-message" role="alert">{authError}</p>}
                <button className="auth-submit" type="button" onClick={() => void resendVerification()} disabled={authBusy}>Отправить письмо ещё раз</button>
                <p className="auth-switch">Уже подтвердили? <button type="button" onClick={() => { setVerificationPending(false); setRegisterMode(false); setAuthError(''); setVerificationNotice(''); }}>Вернуться ко входу</button></p>
              </div>
            ) : (
              <>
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
                      autoComplete="email"
                    />
                  </label>

                  <label>
                    Пароль
                    <div className="auth-password">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder={registerMode ? 'Придумайте пароль (минимум 12 символов)' : 'Введите пароль'}
                        required
                        minLength={registerMode ? 12 : 1}
                        autoComplete={registerMode ? 'new-password' : 'current-password'}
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

                  <button className="auth-submit" type="submit" disabled={authBusy}>
                    {authBusy ? 'Подождите…' : registerMode ? 'Создать аккаунт' : 'Войти'}
                  </button>
                </form>
                <div className="auth-divider"><span>или</span></div>
                <a className="auth-google" href="/api/auth/google/start"><span aria-hidden="true">G</span>Продолжить с Google</a>
                <p className="auth-switch">{registerMode ? 'Уже есть аккаунт?' : 'Впервые на сайте?'} <button type="button" onClick={()=>{setRegisterMode(!registerMode);setAuthError('');setVerificationNotice('');}}> {registerMode ? 'Войти' : 'Создать аккаунт'}</button></p>
              </>
            )}

          </section>
        </div>
      )}
    </>
  );
}
