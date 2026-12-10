import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'ready' | 'working' | 'success' | 'error'>('ready');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');

  const confirmEmail = async () => {
    setStatus('working');
    setMessage('');
    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStatus('error');
        setMessage(result.error || 'Ссылка недействительна или срок её действия истёк.');
        return;
      }
      setStatus('success');
      setMessage('Адрес подтверждён. Теперь можно войти в IDOLVERSE.');
      navigate('/verify-email?verified=1', { replace: true });
    } catch {
      setStatus('error');
      setMessage('Не удалось связаться с сервером. Попробуйте ещё раз.');
    }
  };

  const resendEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus('working');
    setMessage('');
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Не удалось отправить письмо.');
      setStatus('ready');
      setMessage('Если аккаунт ожидает подтверждения, письмо отправлено. В локальной разработке ссылка появляется в терминале API.');
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Не удалось отправить письмо.');
    }
  };

  return (
    <section className="page verify-email-card">
      <span className="auth-eyebrow">WELCOME TO IDOLVERSE</span>
      <h1>{status === 'success' ? 'Email подтверждён' : 'Подтверждение email'}</h1>
      <p>{message || (token ? 'Нажмите кнопку, чтобы подтвердить адрес электронной почты.' : 'Ссылка подтверждения отсутствует. Запросите новое письмо.')}</p>

      {status === 'success' ? (
        <div className="verify-email-actions">
          <Link className="auth-submit" to="/?auth=login">Перейти ко входу</Link>
        </div>
      ) : token && status === 'ready' ? (
        <div className="verify-email-actions">
          <button className="auth-submit" type="button" onClick={() => void confirmEmail()}>Подтвердить email</button>
        </div>
      ) : null}

      {(status === 'error' || !token) && status !== 'success' && (
        <form className="auth-form" onSubmit={resendEmail}>
          <label>
            Электронная почта
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" autoComplete="email" required />
          </label>
          <button className="auth-submit" type="submit" disabled={status === 'working'}>
            {status === 'working' ? 'Подождите…' : 'Запросить новое письмо'}
          </button>
        </form>
      )}

      {status === 'working' && <p role="status">Проверяем ссылку…</p>}
      {status !== 'success' && <p className="auth-switch"><Link to="/">Вернуться на главную</Link></p>}
    </section>
  );
}
