import { createContext, createElement, isValidElement, useContext, useEffect, useState, type ReactNode } from 'react';

export const languages = ['ru', 'en', 'ko', 'zh', 'ja'] as const;
export type Language = (typeof languages)[number];
const dictionaries: Record<Language, Record<string, string>> = {
  ru: { home:'Главная', idols:'Айдолы', groups:'Группы', agencies:'Компании', news:'Новости', feedback:'Обратная связь', favorites:'Избранное', idolCatalog:'Каталог айдолов', searchIdols:'Имя, группа или страна...', searchLabel:'Поиск артистов', reset:'Сбросить', loading:'Загрузка...', all:'Все', idolsCount:'артистов', groupsCatalog:'Каталог групп', newsTitle:'Новости IDOLVERSE', searchNews:'Поиск новостей...', companiesTitle:'Компании', searchCompanies:'Название компании или страна…', feedbackTitle:'Форма обратной связи', requiredHint:'Поля со звёздочкой обязательны.', name:'Имя / псевдоним / ник', optional:'(необязательно)', email:'Email для связи', submit:'Отправить предложение', saved:'Спасибо! Предложение отправлено.', homeHeadline:'Вся информация о любимых айдолах в одном сайте', latestNews:'Последние новости', allNews:'Все новости', topGroups:'Топ групп', allGroups:'Все группы', popularIdols:'Популярные айдолы', allIdols:'Все айдолы' },
  en: { home:'Home', idols:'Idols', groups:'Groups', agencies:'Agencies', news:'News', feedback:'Feedback', favorites:'Favorites', idolCatalog:'Idol Catalog', searchIdols:'Name, group or country...', searchLabel:'Search idols', reset:'Reset', loading:'Loading...', all:'All', idolsCount:'idols', groupsCatalog:'Group Catalog', newsTitle:'IDOLVERSE News', searchNews:'Search news...', companiesTitle:'Agencies', searchCompanies:'Agency name or country…', feedbackTitle:'Feedback form', requiredHint:'Fields marked with an asterisk are required.', name:'Name / stage name / nickname', optional:'(optional)', email:'Contact email', submit:'Send feedback', saved:'Thank you! Your suggestion was sent.', homeHeadline:'Everything about your favorite idols in one place', latestNews:'Latest news', allNews:'All news', topGroups:'Top groups', allGroups:'All groups', popularIdols:'Popular idols', allIdols:'All idols' },
  ko: { home:'홈', idols:'아이돌', groups:'그룹', agencies:'기획사', news:'뉴스', feedback:'문의하기', favorites:'즐겨찾기', idolCatalog:'아이돌 목록', searchIdols:'이름, 그룹 또는 국가...', searchLabel:'아이돌 검색', reset:'초기화', loading:'불러오는 중...', all:'전체', idolsCount:'명의 아이돌', groupsCatalog:'그룹 목록', newsTitle:'IDOLVERSE 뉴스', searchNews:'뉴스 검색...', companiesTitle:'기획사', searchCompanies:'기획사 이름 또는 국가…', feedbackTitle:'문의 양식', requiredHint:'별표가 표시된 항목은 필수입니다.', name:'이름 / 활동명 / 닉네임', optional:'(선택 사항)', email:'연락처 이메일', submit:'문의 보내기', saved:'감사합니다! 제안이 전송되었습니다.', homeHeadline:'좋아하는 아이돌에 관한 모든 정보를 한곳에서', latestNews:'최신 뉴스', allNews:'전체 뉴스', topGroups:'인기 그룹', allGroups:'모든 그룹', popularIdols:'인기 아이돌', allIdols:'모든 아이돌' },
  zh: { home:'首页', idols:'偶像', groups:'组合', agencies:'经纪公司', news:'新闻', feedback:'反馈', favorites:'收藏', idolCatalog:'偶像目录', searchIdols:'姓名、组合或国家...', searchLabel:'搜索偶像', reset:'重置', loading:'加载中...', all:'全部', idolsCount:'位艺人', groupsCatalog:'组合目录', newsTitle:'IDOLVERSE 新闻', searchNews:'搜索新闻...', companiesTitle:'经纪公司', searchCompanies:'公司名称或国家…', feedbackTitle:'反馈表单', requiredHint:'带星号的字段为必填项。', name:'姓名 / 艺名 / 昵称', optional:'（选填）', email:'联系邮箱', submit:'发送反馈', saved:'谢谢！您的建议已发送。', homeHeadline:'一站获取喜爱偶像的所有信息', latestNews:'最新新闻', allNews:'全部新闻', topGroups:'热门组合', allGroups:'全部组合', popularIdols:'热门偶像', allIdols:'全部偶像' },
  ja: { home:'ホーム', idols:'アイドル', groups:'グループ', agencies:'事務所', news:'ニュース', feedback:'お問い合わせ', favorites:'お気に入り', idolCatalog:'アイドル一覧', searchIdols:'名前、グループ、国...', searchLabel:'アイドルを検索', reset:'リセット', loading:'読み込み中...', all:'すべて', idolsCount:'人', groupsCatalog:'グループ一覧', newsTitle:'IDOLVERSE ニュース', searchNews:'ニュースを検索...', companiesTitle:'事務所', searchCompanies:'事務所名または国…', feedbackTitle:'お問い合わせフォーム', requiredHint:'アスタリスクの項目は必須です。', name:'名前 / 活動名 / ニックネーム', optional:'（任意）', email:'連絡用メールアドレス', submit:'送信する', saved:'ありがとうございます。ご提案を送信しました。', homeHeadline:'好きなアイドルの情報をひとつのサイトで', latestNews:'最新ニュース', allNews:'すべてのニュース', topGroups:'人気グループ', allGroups:'すべてのグループ', popularIdols:'人気アイドル', allIdols:'すべてのアイドル' },
};
type Context = { language: Language; setLanguage: (language: Language) => void; t: (key: string) => string };
const LanguageContext = createContext<Context>({ language:'ru', setLanguage:()=>undefined, t:(key)=>dictionaries.ru[key] ?? key });
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setCurrent] = useState<Language>(() => { const saved=localStorage.getItem('idolverse-language'); return languages.includes(saved as Language) ? saved as Language : 'ru'; });
  const setLanguage=(next:Language)=>{localStorage.setItem('idolverse-language',next);setCurrent(next);};
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const t=(key:string)=>dictionaries[language][key] ?? dictionaries.ru[key] ?? key;
  return <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>;
}
export const useLanguage = () => useContext(LanguageContext);
export function localized<T>(item: T, language: Language): T {
  const record = item as T & { translations?: Partial<Record<Language, Partial<T>>> };
  return { ...item, ...(record.translations?.[language] ?? {}) };
}

const ruEnglish: Record<string, string> = {
  'Каталог айдолов':'Idol Catalog','Каталог групп':'Group Catalog','Каталог артистов':'Idol Catalog','Сбросить':'Reset','Загрузка...':'Loading...',
  'Главная':'Home','Айдолы':'Idols','Группы':'Groups','Компании':'Agencies','Новости':'News','Избранное':'Favorites','Обратная связь':'Feedback',
  'Имя, группа или страна...':'Name, group or country...','Поиск артистов':'Search idols','Ничего не найдено':'Nothing found','Попробуй изменить запрос или выбрать другое направление.':'Try a different search or category.','Сбросить фильтры':'Reset filters',
  'Загружаем каталог...':'Loading catalog...','Повторить':'Retry','артистов':'idols','артист':'idol','Загружаем группы...':'Loading groups...','Дебют: ':'Debut: ','участников':'members','ФОТО ГРУППЫ':'GROUP PHOTO','ФОТО УЧАСТНИКА':'MEMBER PHOTO','ФОТО АРТИСТА':'ARTIST PHOTO',
  'Артисты и группы, за обновлениями которых вы следите.':'Follow updates from your favorite idols and groups.','Загружаем аккаунт…':'Loading account…','Войдите или создайте аккаунт':'Log in or create an account','После входа здесь появятся сохранённые артисты и группы.':'Your saved idols and groups will appear here after you log in.','Чтобы войти, нажмите на значок профиля в правом верхнем углу.':'To log in, select the profile icon in the top right.','Выйти':'Log out','Уведомления на сайте':'In-site notifications','Получать новости и релизы об объектах из избранного.':'Get news and release updates about your favorites.','Пока ничего нет':'Nothing here yet','Добавьте артистов, группы или компании в избранное.':'Add idols, groups, or agencies to your favorites.','Артист':'Idol','Группа':'Group',
  'Новости IDOLVERSE':'IDOLVERSE News','Поиск новостей...':'Search news...','Поиск новостей':'Search news','Загружаем новости...':'Loading news...','Источник':'Source','Демо-материал':'Demo article',
  'Открыть':'Open',
  'Форма обратной связи':'Feedback form','Страна':'Country','Дата дебюта':'Debut date','Агентство':'Agency','Участники':'Members','Дискография':'Discography','Фотографии':'Photos','Карьера и события':'Career & Events','Музыкальная группа':'Music group','Профиль скоро появится':'Profile coming soon',
  'Закрыть':'Close','Вход или регистрация':'Log in or sign up','Пароль':'Password','Электронная почта':'Email','Имя':'Name','Создать аккаунт':'Create account','Войти':'Log in','WELCOME TO IDOLVERSE':'WELCOME TO IDOLVERSE'
};
const cjk: Partial<Record<Language, Record<string,string>>> = {
  ko: { 'Главная':'홈','Айдолы':'아이돌','Группы':'그룹','Компании':'기획사','Новости':'뉴스','Избранное':'즐겨찾기','Обратная связь':'문의하기','Каталог айдолов':'아이돌 목록','Каталог групп':'그룹 목록','Сбросить':'초기화','Загрузка...':'불러오는 중...','Страна':'국가','Дата дебюта':'데뷔일','Агентство':'기획사','Участники':'멤버','Дискография':'음반 목록','Фотографии':'사진' },
  zh: { 'Главная':'首页','Айдолы':'偶像','Группы':'组合','Компании':'经纪公司','Новости':'新闻','Избранное':'收藏','Обратная связь':'反馈','Каталог айдолов':'偶像目录','Каталог групп':'组合目录','Сбросить':'重置','Загрузка...':'加载中...','Страна':'国家','Дата дебюта':'出道日期','Агентство':'经纪公司','Участники':'成员','Дискография':'作品目录','Фотографии':'照片' },
  ja: { 'Главная':'ホーム','Айдолы':'アイドル','Группы':'グループ','Компании':'事務所','Новости':'ニュース','Избранное':'お気に入り','Обратная связь':'お問い合わせ','Каталог айдолов':'アイドル一覧','Каталог групп':'グループ一覧','Сбросить':'リセット','Загрузка...':'読み込み中...','Страна':'国','Дата дебюー':'デビュー日','Агентство':'事務所','Участники':'メンバー','Дискография':'ディスコグラフィー','Фотографии':'写真' }
};
export function translateStatic(text: string, language: Language) {
  if (language === 'ru') return text;
  const dict = language === 'en' ? ruEnglish : { ...ruEnglish, ...(cjk[language] ?? {}) };
  return dict[text] ?? text;
}
export function translateTree(node: ReactNode, language: Language): ReactNode {
  if (typeof node === 'string') return translateStatic(node, language);
  if (Array.isArray(node)) return node.map((child) => translateTree(child, language));
  if (isValidElement<{ children?: ReactNode }>(node) && node.props.children) {
    return createElement(node.type, node.props, translateTree(node.props.children, language));
  }
  return node;
}
export function useTranslate() {
  const { language } = useLanguage();
  return (text: string) => translateStatic(text, language);
}
