import pg from 'pg';
import { createServer as createViteServer } from 'vite';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'custom' });

const insert = async (client, table, columns, values, onConflict = 'ON CONFLICT DO NOTHING') => {
  if (!values.length) return;
  const placeholders = values.map((row, rowIndex) => {
    const offset = rowIndex * columns.length;
    return `(${row.map((_, columnIndex) => `$${offset + columnIndex + 1}`).join(', ')})`;
  });
  const params = values.flat();
  await client.query(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders.join(', ')} ${onConflict}`,
    params,
  );
};

const isoDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : null);

try {
  const [{ mockIdols, mockNews }, { musicGroups }, { normalizeLegacyCatalog }] = await Promise.all([
    vite.ssrLoadModule('/src/data/mockData.ts'),
    vite.ssrLoadModule('/src/data/groups.ts'),
    vite.ssrLoadModule('/src/domain/catalog.ts'),
  ]);
  const catalog = normalizeLegacyCatalog(mockIdols, musicGroups, mockNews);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await insert(
      client,
      'agencies',
      ['id', 'name'],
      catalog.agencies.map((item) => [item.id, item.name]),
    );
    await insert(
      client,
      'idols',
      [
        'id',
        'name',
        'native_name',
        'direction',
        'birthday',
        'country',
        'bio',
        'debut',
        'status',
        'photo_url',
        'catalog_photo_url',
        'photo_position_x',
        'photo_position_y',
        'photo_scale',
        'catalog_photo_position_x',
        'catalog_photo_position_y',
        'catalog_photo_scale',
      ],
      catalog.idols.map((item) => [
        item.id,
        item.name,
        item.nativeName || null,
        item.direction,
        item.birthday || null,
        item.country || null,
        item.bio || null,
        item.debut || null,
        item.status || 'active',
        item.photo || null,
        item.catalogPhoto || null,
        item.photoPositionX ?? null,
        item.photoPositionY ?? null,
        item.photoScale ?? null,
        item.catalogPhotoPositionX ?? null,
        item.catalogPhotoPositionY ?? null,
        item.catalogPhotoScale ?? null,
      ]),
      `ON CONFLICT (id) DO UPDATE SET
      photo_url = COALESCE(idols.photo_url, EXCLUDED.photo_url),
      catalog_photo_url = COALESCE(idols.catalog_photo_url, EXCLUDED.catalog_photo_url)`,
    );
    await insert(
      client,
      'music_groups',
      [
        'id',
        'name',
        'direction',
        'country',
        'debut',
        'status',
        'description',
        'group_photo_url',
        'group_photo_position_x',
        'group_photo_position_y',
        'group_photo_scale',
        'group_card_photo_url',
        'group_card_photo_position_x',
        'group_card_photo_position_y',
        'group_card_photo_scale',
        'member_names',
        'milestones',
        'group_gallery',
        'youtube_url',
      ],
      catalog.groups.map((item) => [
        item.id,
        item.name,
        item.direction,
        item.country || null,
        item.debut || null,
        item.status || 'active',
        item.description || null,
        item.groupPhoto || null,
        item.groupPhotoPositionX ?? null,
        item.groupPhotoPositionY ?? null,
        item.groupPhotoScale ?? null,
        item.groupCardPhoto || null,
        item.groupCardPhotoPositionX ?? null,
        item.groupCardPhotoPositionY ?? null,
        item.groupCardPhotoScale ?? null,
        JSON.stringify(item.members || []),
        JSON.stringify(item.milestones || []),
        JSON.stringify(item.groupGallery || []),
        item.youtubeUrl || null,
      ]),
      `ON CONFLICT (id) DO UPDATE SET
      group_photo_position_x = COALESCE(music_groups.group_photo_position_x, EXCLUDED.group_photo_position_x),
      group_photo_position_y = COALESCE(music_groups.group_photo_position_y, EXCLUDED.group_photo_position_y),
      group_photo_scale = COALESCE(music_groups.group_photo_scale, EXCLUDED.group_photo_scale),
      group_card_photo_position_x = COALESCE(music_groups.group_card_photo_position_x, EXCLUDED.group_card_photo_position_x),
      group_card_photo_position_y = COALESCE(music_groups.group_card_photo_position_y, EXCLUDED.group_card_photo_position_y),
      group_card_photo_scale = COALESCE(music_groups.group_card_photo_scale, EXCLUDED.group_card_photo_scale),
      group_photo_url = COALESCE(music_groups.group_photo_url, EXCLUDED.group_photo_url),
      group_card_photo_url = COALESCE(music_groups.group_card_photo_url, EXCLUDED.group_card_photo_url),
      member_names = COALESCE(music_groups.member_names, EXCLUDED.member_names),
      milestones = COALESCE(music_groups.milestones, EXCLUDED.milestones),
      group_gallery = COALESCE(music_groups.group_gallery, EXCLUDED.group_gallery),
      youtube_url = COALESCE(music_groups.youtube_url, EXCLUDED.youtube_url)`,
    );

    await insert(
      client,
      'group_memberships',
      ['id', 'group_id', 'idol_id', 'role', 'start_date', 'end_date'],
      catalog.groupMemberships.map((item) => [
        item.id,
        item.groupId,
        item.idolId,
        item.role || null,
        isoDate(item.startDate),
        isoDate(item.endDate),
      ]),
    );
    await insert(
      client,
      'idol_agencies',
      ['id', 'idol_id', 'agency_id', 'relationship_type', 'context', 'start_date', 'end_date'],
      catalog.idolAgencies.map((item) => [
        item.id,
        item.idolId,
        item.agencyId,
        item.relationshipType,
        item.context || null,
        isoDate(item.startDate),
        isoDate(item.endDate),
      ]),
    );
    await insert(
      client,
      'group_agencies',
      ['id', 'group_id', 'agency_id', 'relationship_type', 'start_date', 'end_date'],
      catalog.groupAgencies.map((item) => [
        item.id,
        item.groupId,
        item.agencyId,
        item.relationshipType,
        isoDate(item.startDate),
        isoDate(item.endDate),
      ]),
    );

    await insert(
      client,
      'albums',
      [
        'id',
        'title',
        'description',
        'release_date',
        'release_year',
        'album_type',
        'cover_image_url',
        'source_url',
      ],
      catalog.albums.map((item) => [
        item.id,
        item.title,
        item.description || null,
        isoDate(item.releaseDate),
        item.year || null,
        item.type,
        item.coverImage || null,
        item.sourceUrl || null,
      ]),
    );
    await insert(
      client,
      'album_groups',
      ['id', 'album_id', 'group_id', 'relationship_type'],
      catalog.albumGroups.map((item) => [
        item.id,
        item.albumId,
        item.groupId,
        item.relationshipType,
      ]),
    );
    await insert(
      client,
      'album_credits',
      ['id', 'album_id', 'idol_id', 'credit_role'],
      catalog.albumCredits.map((item) => [item.id, item.albumId, item.idolId, item.role]),
    );
    await insert(
      client,
      'tracks',
      ['id', 'album_id', 'title', 'track_number'],
      catalog.tracks.map((item) => [item.id, item.albumId, item.title, item.trackNumber]),
    );
    await insert(
      client,
      'track_credits',
      ['id', 'track_id', 'idol_id', 'credit_role'],
      catalog.trackCredits.map((item) => [item.id, item.trackId, item.idolId, item.role]),
    );

    await insert(
      client,
      'news',
      [
        'id',
        'title',
        'category',
        'summary',
        'display_date',
        'image_url',
        'image_position_x',
        'image_position_y',
        'image_scale',
        'source_url',
      ],
      catalog.news.map((item) => [
        item.id,
        item.title,
        item.category || null,
        item.summary || null,
        item.date || null,
        item.image || null,
        item.imagePositionX ?? null,
        item.imagePositionY ?? null,
        item.imageScale ?? null,
        item.sourceUrl || null,
      ]),
      `ON CONFLICT (id) DO UPDATE SET
      image_position_x = COALESCE(news.image_position_x, EXCLUDED.image_position_x),
      image_position_y = COALESCE(news.image_position_y, EXCLUDED.image_position_y),
      image_scale = COALESCE(news.image_scale, EXCLUDED.image_scale)`,
    );
    await insert(
      client,
      'news_groups',
      ['id', 'news_id', 'group_id', 'relationship_type'],
      catalog.newsGroups.map((item) => [item.id, item.newsId, item.groupId, item.relationshipType]),
    );
    await insert(
      client,
      'news_idols',
      ['id', 'news_id', 'idol_id', 'relationship_type'],
      catalog.newsIdols.map((item) => [item.id, item.newsId, item.idolId, item.relationshipType]),
    );

    await client.query('COMMIT');
    const counts = await client.query(`
      SELECT 'idols' AS entity, count(*)::int AS count FROM idols WHERE deleted_at IS NULL
      UNION ALL SELECT 'groups', count(*)::int FROM music_groups WHERE deleted_at IS NULL
      UNION ALL SELECT 'agencies', count(*)::int FROM agencies
      UNION ALL SELECT 'albums', count(*)::int FROM albums WHERE deleted_at IS NULL
      UNION ALL SELECT 'news', count(*)::int FROM news WHERE deleted_at IS NULL
    `);
    console.log('Seed complete (existing rows were preserved):');
    for (const row of counts.rows) console.log(`${row.entity}: ${row.count}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await vite.close();
  await pool.end();
}
