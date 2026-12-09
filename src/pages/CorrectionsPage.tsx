import { useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { validateCorrection } from '../utils/idolUtils';
import { useLanguage } from '../i18n';

interface FormValues { name: string; email: string; target: string; message: string; }
const empty: FormValues = { name: '', email: '', target: '', message: '' };

export function CorrectionsPage() {
  const { language, t } = useLanguage(); const en = language !== 'ru';
  const [values, setValues] = useState<FormValues>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setSent(false);
    setApiError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateCorrection(values);
    setErrors(validation);
    if (Object.keys(validation).length) return;

    setSaving(true);
    setApiError('');
    try {
      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Не удалось отправить обращение');
      setValues(empty);
      setSent(true);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Не удалось связаться с сервером');
    } finally {
      setSaving(false);
    }
  };

  return <div className="page feedback-page">
    <form className="feedback-form feedback-form-standalone" onSubmit={submit} noValidate>
      <h2>{t('feedbackTitle')}</h2>
      <p>{t('requiredHint')}</p>
      {sent && <div className="success-message" role="status"><CheckCircle2/> {t('saved')}</div>}
      {apiError && <div className="field-error" role="alert">{apiError}</div>}
      <label>{t('name')} <span className="optional-field">{t('optional')}</span><input value={values.name} onChange={e => update('name',e.target.value)} placeholder={en ? 'How should we address you?' : 'Как к вам обращаться (по желанию)'}/></label>
      <label>{t('email')} *<input type="email" value={values.email} onChange={e => update('email',e.target.value)} placeholder="name@example.com" aria-invalid={Boolean(errors.email)}/>{errors.email && <small className="field-error">{errors.email}</small>}</label>
      <label>{en ? 'What is your suggestion about?' : 'К чему относится предложение'}<select value={values.target} onChange={e => update('target',e.target.value)}><option value="">{en ? 'Choose a section' : 'Выберите раздел'}</option><option>{en ? 'Idol profile' : 'Профиль айдола'}</option><option>{en ? 'Group page' : 'Страница группы'}</option><option>{en ? 'News or event' : 'Новость или событие'}</option><option>{en ? 'Other' : 'Другое'}</option></select></label>
      <label>{en ? 'Describe the correction' : 'Описание исправления'} *<textarea rows={5} value={values.message} onChange={e => update('message',e.target.value)} placeholder={en ? 'Describe what should be corrected or added...' : 'Опишите, что нужно исправить или добавить...'} aria-invalid={Boolean(errors.message)}/>{errors.message && <small className="field-error">{errors.message}</small>}</label>
      <button className="button primary submit-button" type="submit" disabled={saving}>{saving ? (en ? 'Sending…' : 'Отправка…') : t('submit')} {!saving && <Send size={16}/>}</button>
      <small className="form-note">{en ? 'Please provide at least 10 characters. Your message will be sent to the site administrator.' : 'Минимум 10 символов в описании. Обращение поступит администратору.'}</small>
    </form>
  </div>;
}
