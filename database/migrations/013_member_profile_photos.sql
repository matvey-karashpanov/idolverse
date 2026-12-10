UPDATE idols SET photo_url = '/images/bts-rm-profile.jpg', catalog_photo_url = '/images/bts-rm-profile.jpg', updated_at = now() WHERE id = 'rm';
UPDATE idols SET photo_url = '/images/bts-jin-profile.jpg', catalog_photo_url = '/images/bts-jin-profile.jpg', updated_at = now() WHERE id = 'jin';
UPDATE idols SET photo_url = '/images/bts-suga-profile.jpg', catalog_photo_url = '/images/bts-suga-profile.jpg', updated_at = now() WHERE id = 'suga';
UPDATE idols SET photo_url = '/images/bts-jhope-profile.jpg', catalog_photo_url = '/images/bts-jhope-profile.jpg', updated_at = now() WHERE id = 'jhope';
UPDATE idols SET photo_url = '/images/bts-jimin-profile.jpg', catalog_photo_url = '/images/bts-jimin-profile.jpg', updated_at = now() WHERE id = 'jimin';
UPDATE idols SET photo_url = '/images/bts-v-profile.jpg', catalog_photo_url = '/images/bts-v-profile.jpg', updated_at = now() WHERE id = 'v';
UPDATE idols SET photo_url = '/images/bts-jungkook-profile.jpg', catalog_photo_url = '/images/bts-jungkook-profile.jpg', updated_at = now() WHERE id = 'jungkook';
UPDATE idols SET photo_url = '/images/txt-soobin-profile.jpg', catalog_photo_url = '/images/txt-soobin-profile.jpg', updated_at = now() WHERE id = 'soobin';
UPDATE idols SET photo_url = '/images/txt-yeonjun-profile.jpg', catalog_photo_url = '/images/txt-yeonjun-profile.jpg', updated_at = now() WHERE id = 'yeonjun';
UPDATE idols SET photo_url = '/images/txt-beomgyu-profile.jpg', catalog_photo_url = '/images/txt-beomgyu-profile.jpg', updated_at = now() WHERE id = 'beomgyu';
UPDATE idols SET photo_url = '/images/txt-taehyun-profile.jpg', catalog_photo_url = '/images/txt-taehyun-profile.jpg', updated_at = now() WHERE id = 'taehyun';
UPDATE idols SET photo_url = '/images/txt-huening-kai-profile.jpg', catalog_photo_url = '/images/txt-huening-kai-profile.jpg', updated_at = now() WHERE id = 'huening-kai';
UPDATE idols SET photo_url = '/images/cortis-martin-profile.jpg', catalog_photo_url = '/images/cortis-martin-profile.jpg', updated_at = now() WHERE id = 'martin';
UPDATE idols SET photo_url = '/images/cortis-james-profile.jpg', catalog_photo_url = '/images/cortis-james-profile.jpg', updated_at = now() WHERE id = 'james';
UPDATE idols SET photo_url = '/images/cortis-juhoon-profile.jpg', catalog_photo_url = '/images/cortis-juhoon-profile.jpg', updated_at = now() WHERE id = 'juhoon';
UPDATE idols SET photo_url = '/images/cortis-seonghyeon-profile.jpg', catalog_photo_url = '/images/cortis-seonghyeon-profile.jpg', updated_at = now() WHERE id = 'seonghyeon';
UPDATE idols SET photo_url = '/images/cortis-keonho-profile.jpg', catalog_photo_url = '/images/cortis-keonho-profile.jpg', updated_at = now() WHERE id = 'keonho';

UPDATE music_groups
SET group_photo_url = 'https://ibighit.com/public/contentArtistImage/1793609660846_3ae55ae05399431887ccc9ca9c4384f3.jpg',
    group_card_photo_url = 'https://ibighit.com/public/contentArtistImage/1793609660846_3ae55ae05399431887ccc9ca9c4384f3.jpg',
    group_gallery = CASE
      WHEN COALESCE(group_gallery, '[]'::jsonb) @> '["https://ibighit.com/public/contentArtistImage/1793609660846_3ae55ae05399431887ccc9ca9c4384f3.jpg"]'::jsonb THEN group_gallery
      ELSE jsonb_build_array('https://ibighit.com/public/contentArtistImage/1793609660846_3ae55ae05399431887ccc9ca9c4384f3.jpg') || COALESCE(group_gallery, '[]'::jsonb)
    END,
    updated_at = now()
WHERE id = 'txt';
