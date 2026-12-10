import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const migrationDirectory = fileURLToPath(new URL('../database/migrations/', import.meta.url));
const migrationLockId = 1730298124;
const migrationsWithDataChanges = new Set(['009_split_group_agencies.sql', '010_group_activity_agencies.sql', '011_bighit_profile_content.sql', '013_member_profile_photos.sql', '014_txt_blackpink_groups.sql', '015_blackpink_member_photos.sql']);

const baselineTables = [
  'agencies', 'idols', 'music_groups', 'group_memberships', 'idol_agencies', 'group_agencies',
  'albums', 'album_groups', 'album_credits', 'tracks', 'track_credits', 'news', 'news_groups',
  'news_idols', 'news_agencies', 'news_albums', 'users', 'user_favorite_idols',
  'user_favorite_groups', 'user_favorite_agencies', 'user_notification_preferences',
  'catalog_events', 'user_notifications', 'user_submissions', 'media_assets',
];

const migrationColumns = new Map([
  ['002_news_display_date.sql', [['news', 'display_date']]],
  ['003_idol_catalog_photo.sql', [['idols', 'catalog_photo_url']]],
  ['004_admin_image_crops.sql', [
    ['music_groups', 'group_photo_position_x'], ['music_groups', 'group_photo_position_y'],
    ['music_groups', 'group_photo_scale'], ['music_groups', 'group_card_photo_position_x'],
    ['music_groups', 'group_card_photo_position_y'], ['music_groups', 'group_card_photo_scale'],
    ['news', 'image_position_x'], ['news', 'image_position_y'], ['news', 'image_scale'],
  ]],
  ['005_agency_archiving.sql', [['agencies', 'deleted_at']]],
  ['006_submission_target_label.sql', [['user_submissions', 'target_label']]],
  ['007_official_social_links.sql', [
    ['idols', 'youtube_url'], ['idols', 'instagram_url'], ['idols', 'tiktok_url'],
    ['music_groups', 'youtube_url'], ['music_groups', 'instagram_url'], ['music_groups', 'tiktok_url'],
  ]],
  ['008_group_content_fields.sql', [
    ['music_groups', 'member_names'], ['music_groups', 'milestones'], ['music_groups', 'group_gallery'],
  ]],
  ['009_split_group_agencies.sql', [['group_agencies', 'agency_id'], ['agencies', 'id']]],
  ['010_group_activity_agencies.sql', [['idol_agencies', 'context'], ['agencies', 'id']]],
  ['012_auth_registration.sql', [
    ['users', 'google_sub'], ['email_verification_tokens', 'token_hash'], ['auth_sessions', 'token_hash'],
  ]],
  ['013_member_profile_photos.sql', [['idols', 'photo_url'], ['music_groups', 'group_photo_url']]],
]);

function migrationState(filename, tables, columns) {
  if (migrationsWithDataChanges.has(filename)) return 'pending';
  if (filename === '001_initial_schema.sql') {
    const present = baselineTables.filter((table) => tables.has(table)).length;
    if (present === baselineTables.length) return 'applied';
    if (present === 0) return 'pending';
    return 'partial';
  }

  const requiredColumns = migrationColumns.get(filename);
  if (!requiredColumns) throw new Error(`Нет проверки существующей схемы для миграции ${filename}`);
  const present = requiredColumns.filter(([table, column]) => columns.has(`${table}.${column}`)).length;
  if (present === requiredColumns.length) return 'applied';
  if (present === 0) return 'pending';
  return 'partial';
}

async function readSchema(client) {
  const [tableResult, columnResult] = await Promise.all([
    client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"),
    client.query("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'"),
  ]);
  return {
    tables: new Set(tableResult.rows.map((row) => row.table_name)),
    columns: new Set(columnResult.rows.map((row) => `${row.table_name}.${row.column_name}`)),
  };
}

async function adoptExistingSchema(client, migrations) {
  const { tables, columns } = await readSchema(client);
  const existingBaselineTables = baselineTables.filter((table) => tables.has(table));
  if (existingBaselineTables.length === 0) return [];

  const applied = [];
  let pendingStarted = false;
  for (const filename of migrations) {
    const state = migrationState(filename, tables, columns);
    if (state === 'partial') {
      throw new Error(`Схема частично применена для ${filename}. Проверьте базу вручную перед миграцией.`);
    }
    if (state === 'pending') {
      pendingStarted = true;
      continue;
    }
    if (pendingStarted) {
      throw new Error(`Схема содержит более позднюю миграцию ${filename}, но пропускает предыдущую. Проверьте базу вручную.`);
    }
    applied.push(filename);
  }

  if (applied.length === 0) {
    throw new Error('В базе найдены таблицы IDOLVERSE, но не распознана начальная схема. Проверьте базу вручную.');
  }

  for (const filename of applied) {
    await client.query('INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING', [filename]);
  }
  return applied;
}

async function migrate() {
  const client = await pool.connect();
  let lockAcquired = false;

  try {
    await client.query('SELECT pg_advisory_lock($1)', [migrationLockId]);
    lockAcquired = true;
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const migrations = (await readdir(migrationDirectory))
      .filter((filename) => /^\d+_[\w-]+\.sql$/.test(filename))
      .sort((left, right) => left.localeCompare(right));
    if (migrations.length === 0) throw new Error('Файлы миграций не найдены.');

    const trackedResult = await client.query('SELECT filename FROM schema_migrations ORDER BY filename');
    const tracked = new Set(trackedResult.rows.map((row) => row.filename));
    const unknownTracked = [...tracked].filter((filename) => !migrations.includes(filename));
    if (unknownTracked.length) {
      throw new Error(`В базе отмечены отсутствующие файлы миграций: ${unknownTracked.join(', ')}`);
    }

    if (tracked.size === 0) {
      const adopted = await adoptExistingSchema(client, migrations);
      if (adopted.length) console.log(`Найдена существующая схема; отмечено применёнными миграций: ${adopted.length}.`);
    }

    const currentResult = await client.query('SELECT filename FROM schema_migrations');
    const applied = new Set(currentResult.rows.map((row) => row.filename));
    let appliedCount = 0;

    for (const filename of migrations) {
      if (applied.has(filename)) continue;
      const sql = await readFile(join(migrationDirectory, filename), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw new Error(`Не удалось применить миграцию ${filename}: ${error.message}`, { cause: error });
      }
      applied.add(filename);
      appliedCount += 1;
      console.log(`Применена миграция: ${filename}`);
    }

    if (!appliedCount) console.log('База данных уже обновлена.');
    else console.log(`Готово. Применено новых миграций: ${appliedCount}.`);
  } finally {
    if (lockAcquired) await client.query('SELECT pg_advisory_unlock($1)', [migrationLockId]);
    client.release();
  }
}

try {
  await migrate();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
