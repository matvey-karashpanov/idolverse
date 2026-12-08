import { useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { validateCorrection } from '../utils/idolUtils';

interface FormValues { name: string; email: string; target: string; message: string; }
const empty: FormValues = { name: '', email: '', target: '', message: '' };

export function CorrectionsPage() {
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
      <h2>Форма обратной связи</h2>
      <p>Поля со звёздочкой обязательны.</p>
      {sent && <div className="success-message" role="status"><CheckCircle2/> Спасибо! Предложение отправлено.</div>}
      {apiError && <div className="field-error" role="alert">{apiError}</div>}
      <label>Имя / псевдоним / ник <span className="optional-field">(необязательно)</span><input value={values.name} onChange={e => update('name',e.target.value)} placeholder="Как к вам обращаться (по желанию)"/></label>
      <label>Email для связи *<input type="email" value={values.email} onChange={e => update('email',e.target.value)} placeholder="name@example.com" aria-invalid={Boolean(errors.email)}/>{errors.email && <small className="field-error">{errors.email}</small>}</label>
      <label>К чему относится предложение<select value={values.target} onChange={e => update('target',e.target.value)}><option value="">Выберите раздел</option><option>Профиль айдола</option><option>Страница группы</option><option>Новость или событие</option><option>Другое</option></select></label>
      <label>Описание исправления *<textarea rows={5} value={values.message} onChange={e => update('message',e.target.value)} placeholder="Опишите, что нужно исправить или добавить..." aria-invalid={Boolean(errors.message)}/>{errors.message && <small className="field-error">{errors.message}</small>}</label>
      <button className="button primary submit-button" type="submit" disabled={saving}>{saving ? 'Отправка…' : 'Отправить предложение'} {!saving && <Send size={16}/>}</button>
      <small className="form-note">Минимум 10 символов в описании. Обращение поступит администратору.</small>
    </form>
  </div>;
}
