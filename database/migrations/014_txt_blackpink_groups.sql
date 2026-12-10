-- Restore TXT in the catalog and complete the BLACKPINK member profiles.
INSERT INTO agencies (id, name, country)
VALUES
  ('agency:bighit-music', 'BIGHIT MUSIC', 'Южная Корея'),
  ('agency:yg-entertainment', 'YG Entertainment', 'Южная Корея'),
  ('agency:the-black-label', 'THE BLACK LABEL', 'Южная Корея')
ON CONFLICT (id) DO UPDATE SET deleted_at = NULL, updated_at = now();

INSERT INTO music_groups (
  id, name, direction, country, debut, status, description, group_photo_url,
  group_card_photo_url, member_names, milestones, group_gallery, youtube_url
)
VALUES
  (
    'txt', 'TOMORROW X TOGETHER', 'K-POP', 'Южная Корея', '2019-03-04', 'active',
    'TOMORROW X TOGETHER (TXT) — южнокорейская группа BIGHIT MUSIC из пяти участников: Soobin, Yeonjun, Beomgyu, Taehyun и Huening Kai. Группа дебютировала 4 марта 2019 года с мини-альбомом The Dream Chapter: STAR.',
    '/images/home-carousel-1.jpg', '/images/home-carousel-1.jpg',
    '["Soobin","Yeonjun","Beomgyu","Taehyun","Huening Kai"]'::jsonb,
    '[{"year":"2019","title":"Дебют с The Dream Chapter: STAR"}]'::jsonb,
    '["/images/home-carousel-1.jpg"]'::jsonb, 'https://www.youtube.com/@TXT_bighit'
  ),
  (
    'blackpink', 'BLACKPINK', 'K-POP', 'Южная Корея', '2016-08-08', 'active',
    'BLACKPINK — южнокорейская группа YG Entertainment из четырёх участниц: Jisoo, Jennie, Rosé и Lisa. Группа дебютировала 8 августа 2016 года с сингл-альбомом SQUARE ONE. Среди основных релизов — SQUARE UP, THE ALBUM и BORN PINK.',
    '/images/home-carousel-2.jpg', '/images/home-carousel-2.jpg',
    '["Jisoo","Jennie","Rosé","Lisa"]'::jsonb,
    '[{"year":"2016","title":"Дебют с SQUARE ONE"},{"year":"2018","title":"SQUARE UP"},{"year":"2020","title":"THE ALBUM"},{"year":"2022","title":"BORN PINK"}]'::jsonb,
    '["/images/home-carousel-2.jpg"]'::jsonb, 'https://www.youtube.com/@BLACKPINK'
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  direction = EXCLUDED.direction,
  country = EXCLUDED.country,
  debut = EXCLUDED.debut,
  status = EXCLUDED.status,
  description = EXCLUDED.description,
  group_photo_url = EXCLUDED.group_photo_url,
  group_card_photo_url = EXCLUDED.group_card_photo_url,
  member_names = EXCLUDED.member_names,
  milestones = EXCLUDED.milestones,
  group_gallery = EXCLUDED.group_gallery,
  youtube_url = EXCLUDED.youtube_url,
  deleted_at = NULL,
  updated_at = now();

INSERT INTO idols (id, name, native_name, direction, birthday, country, bio, debut, status)
VALUES
  ('jisoo', 'Jisoo', '지수', 'K-POP', '3 января 1995', 'Южная Корея', 'Jisoo — участница BLACKPINK. На официальной странице YG указана дата рождения 3 января 1995 года.', '2016', 'active'),
  ('rose', 'Rosé', '로제', 'K-POP', '11 февраля 1997', 'Новая Зеландия', 'Rosé — участница BLACKPINK. На официальной странице YG указана дата рождения 11 февраля 1997 года.', '2016', 'active')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  native_name = EXCLUDED.native_name,
  direction = EXCLUDED.direction,
  birthday = EXCLUDED.birthday,
  country = EXCLUDED.country,
  bio = EXCLUDED.bio,
  debut = EXCLUDED.debut,
  deleted_at = NULL,
  updated_at = now();

INSERT INTO group_memberships (id, group_id, idol_id, role)
SELECT 'membership:' || g.id || ':' || i.id, g.id, i.id,
       CASE WHEN g.id = 'blackpink' THEN 'Участница группы' ELSE NULL END
FROM music_groups g
JOIN idols i ON (g.id = 'txt' AND i.id IN ('soobin','yeonjun','beomgyu','taehyun','huening-kai'))
             OR (g.id = 'blackpink' AND i.id IN ('jisoo','jennie','rose','lisa'))
WHERE g.id IN ('txt','blackpink') AND g.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM group_memberships existing
    WHERE existing.group_id = g.id AND existing.idol_id = i.id AND existing.end_date IS NULL
  )
ON CONFLICT DO NOTHING;

INSERT INTO group_agencies (id, group_id, agency_id, relationship_type)
VALUES
  ('group-agency:txt:agency:bighit-music', 'txt', 'agency:bighit-music', 'management'),
  ('group-agency:blackpink:agency:yg-entertainment', 'blackpink', 'agency:yg-entertainment', 'management')
ON CONFLICT (id) DO NOTHING;

INSERT INTO idol_agencies (id, idol_id, agency_id, relationship_type)
VALUES
  ('idol-agency:jisoo:agency:yg-entertainment', 'jisoo', 'agency:yg-entertainment', 'management'),
  ('idol-agency:rose:agency:the-black-label', 'rose', 'agency:the-black-label', 'management')
ON CONFLICT (id) DO NOTHING;

INSERT INTO idol_agencies (id, idol_id, agency_id, relationship_type, context)
SELECT 'idol-agency:' || i.id || ':agency:yg-entertainment:group_activity', i.id,
       'agency:yg-entertainment', 'group_activity', 'Групповая деятельность BLACKPINK'
FROM idols i
WHERE i.id IN ('jisoo','jennie','rose','lisa')
  AND NOT EXISTS (
    SELECT 1 FROM idol_agencies ia
    WHERE ia.idol_id = i.id AND ia.agency_id = 'agency:yg-entertainment'
      AND ia.relationship_type = 'group_activity' AND ia.end_date IS NULL
  );
