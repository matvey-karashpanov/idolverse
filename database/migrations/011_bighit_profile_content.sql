UPDATE music_groups
SET description = 'BTS — южнокорейская группа из семи участников: RM, Jin, SUGA, j-hope, Jimin, V и Jung Kook. Коллектив дебютировал 13 июня 2013 года с альбомом 2 Cool 4 Skool. В дискографии группы — серии Love Yourself и Map of the Soul, альбом BE и пятый студийный альбом ARIRANG, выпущенный в марте 2026 года.',
    debut = '2013-06-13',
    milestones = '[{"year":"2013","title":"Дебют группы"},{"year":"2017","title":"Мировое признание"},{"year":"2020","title":"Альбом BE"},{"year":"2026","title":"Пятый студийный альбом ARIRANG"}]'::jsonb
WHERE id = 'bts'
  AND (description IS NULL OR btrim(description) = '' OR description LIKE 'BTS — южнокорейская группа из семи участников:%');

UPDATE music_groups
SET description = 'TOMORROW X TOGETHER (TXT) — южнокорейская группа BIGHIT MUSIC из пяти участников: Soobin, Yeonjun, Beomgyu, Taehyun и Huening Kai. Группа дебютировала 4 марта 2019 года с мини-альбомом The Dream Chapter: STAR. Среди последних релизов группы — The Star Chapter: TOGETHER (2025), 7TH YEAR: A Moment of Stillness in the Thorns и PERFECT STORM (2026).',
    debut = '2019-03-04',
    milestones = '[{"year":"2019","title":"Дебют группы"},{"year":"2023","title":"The Name Chapter: FREEFALL"},{"year":"2025","title":"Завершение серии The Star Chapter"},{"year":"2026","title":"Девятый мини-альбом PERFECT STORM"}]'::jsonb
WHERE id = 'txt'
  AND (description IS NULL OR btrim(description) = '' OR description LIKE 'TOMORROW X TOGETHER, или TXT,%');

UPDATE music_groups
SET description = 'CORTIS — группа BIGHIT MUSIC из пяти участников: Martin, James, Juhoon, Seonghyeon и Keonho. Название составлено из букв фразы Color Outside The Lines. Участники работают как совместная творческая команда и участвуют в создании музыки, хореографии и видео. После дебютного мини-альбома COLOR OUTSIDE THE LINES группа выпустила GREENGREEN, сингл MOTION с Juicy J и расширенное издание GREENGREEN_playextended.',
    debut = '2025-09-08',
    milestones = '[{"year":"2025","title":"Дебют с COLOR OUTSIDE THE LINES"},{"year":"2026","title":"Мини-альбом GREENGREEN"},{"year":"2026","title":"Сингл MOTION и расширенное издание GREENGREEN"}]'::jsonb
WHERE id = 'cortis'
  AND (description IS NULL OR btrim(description) = '' OR description LIKE 'CORTIS — южнокорейская мужская группа BIGHIT MUSIC%');

UPDATE idols
SET bio = 'Yeonjun (Чхве Ён Джун) — участник TOMORROW X TOGETHER (TXT). Группа дебютировала 4 марта 2019 года с мини-альбомом The Dream Chapter: STAR.'
WHERE id = 'yeonjun'
  AND (bio IS NULL OR btrim(bio) = '' OR bio = 'Участник TOMORROW X TOGETHER.');

DELETE FROM album_groups ag
USING albums a
WHERE ag.album_id = a.id
  AND ag.group_id = 'cortis'
  AND a.title IN ('Первый релиз', 'Новые релизы');

DELETE FROM albums a
WHERE a.title IN ('Первый релиз', 'Новые релизы')
  AND NOT EXISTS (SELECT 1 FROM album_groups ag WHERE ag.album_id = a.id)
  AND NOT EXISTS (SELECT 1 FROM album_credits ac WHERE ac.album_id = a.id)
  AND NOT EXISTS (SELECT 1 FROM tracks t WHERE t.album_id = a.id)
  AND NOT EXISTS (SELECT 1 FROM news_albums na WHERE na.album_id = a.id);
