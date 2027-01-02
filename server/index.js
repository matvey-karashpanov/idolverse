import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const port = Number(process.env.PORT || 3001);
const allowedOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
const frontendDirectory = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const YOUTUBE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
let youtubeRankingCache = null;
let youtubeRankingRequest = null;

function youtubeChannelLookup(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0]?.startsWith('@') && parts[0].length > 1) return { forHandle: parts[0].slice(1) };
    if (parts[0] === 'channel' && parts[1]) return { id: parts[1] };
    if (parts[0] === 'user' && parts[1]) return { forUsername: parts[1] };
  } catch {
    /* Invalid URLs are ignored and can be corrected in the group profile. */
  }
  return null;
}

async function loadYoutubeRanking(groups) {
  if (!process.env.YOUTUBE_API_KEY) return { status: 'not_configured', items: [] };
  const candidates = groups
    .map((group) => ({ ...group, lookup: youtubeChannelLookup(group.youtubeUrl) }))
    .filter((group) => group.lookup);
  if (!candidates.length) return { status: 'missing_channels', items: [] };

  const results = [];
  let failed = false;
  for (const group of candidates) {
    try {
      const params = new URLSearchParams({
        part: 'snippet,statistics',
        key: process.env.YOUTUBE_API_KEY,
      });
      for (const [key, value] of Object.entries(group.lookup)) params.set(key, value);
      let payload;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const response = await fetch(`https://www.googleapis.com/youtube/v3/channels?${params}`);
        if (response.ok) {
          payload = await response.json();
          break;
        }
        if (attempt === 2 || (response.status !== 429 && response.status < 500)) {
          throw new Error(`YouTube API returned ${response.status}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      }
      const channel = payload?.items?.[0];
      if (!channel) throw new Error('YouTube channel was not found');
      const subscribers = channel.statistics?.hiddenSubscriberCount
        ? null
        : Number(channel.statistics?.subscriberCount ?? 0);
      results.push({
        id: group.id,
        name: group.name,
        direction: group.direction,
        groupPhoto: group.groupPhoto,
        youtubeUrl: group.youtubeUrl,
        channelTitle: channel.snippet?.title ?? group.name,
        subscribers: Number.isFinite(subscribers) ? subscribers : null,
        views: Number(channel.statistics?.viewCount ?? 0),
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('YouTube channel stats unavailable:', group.id, error.message);
      failed = true;
    }
  }
  if (failed) throw new Error('YouTube ranking refresh was incomplete');
  results.sort((a, b) => (b.subscribers ?? -1) - (a.subscribers ?? -1) || b.views - a.views);
  return {
    status: results.length ? 'ready' : 'unavailable',
    items: results,
    updatedAt: new Date().toISOString(),
  };
}

async function getYoutubeRanking() {
  const { rows } =
    await pool.query(`SELECT g.id, g.name, g.direction, g.group_photo_url AS "groupPhoto", g.youtube_url AS "youtubeUrl"
    FROM music_groups g WHERE g.deleted_at IS NULL ORDER BY g.id`);
  const fingerprint = JSON.stringify(rows.map(({ id, youtubeUrl }) => [id, youtubeUrl]));
  if (
    youtubeRankingCache?.fingerprint === fingerprint &&
    youtubeRankingCache.expiresAt > Date.now()
  )
    return youtubeRankingCache.value;
  if (youtubeRankingRequest?.fingerprint !== fingerprint) {
    const promise = loadYoutubeRanking(rows)
      .then((value) => {
        if (value.status !== 'unavailable') {
          youtubeRankingCache = {
            fingerprint,
            value,
            expiresAt: Date.now() + YOUTUBE_CACHE_TTL_MS,
          };
        }
        return value;
      })
      .finally(() => {
        if (youtubeRankingRequest?.fingerprint === fingerprint) youtubeRankingRequest = null;
      });
    youtubeRankingRequest = { fingerprint, promise };
  }
  return youtubeRankingRequest.promise;
}

async function serveFrontend(request, response, url) {
  if (
    process.env.NODE_ENV !== 'production' ||
    !['GET', 'HEAD'].includes(request.method) ||
    url.pathname === '/api' ||
    url.pathname.startsWith('/api/')
  ) {
    return false;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendJson(response, 400, { error: 'Invalid path' });
    return true;
  }

  let filePath = resolve(frontendDirectory, `.${pathname}`);
  if (filePath !== frontendDirectory && !filePath.startsWith(`${frontendDirectory}${sep}`)) {
    sendJson(response, 400, { error: 'Invalid path' });
    return true;
  }

  try {
    if (!(await stat(filePath)).isFile()) throw new Error('Not a file');
  } catch {
    if (!request.headers.accept?.includes('text/html')) {
      sendJson(response, 404, { error: 'Not found' });
      return true;
    }
    filePath = resolve(frontendDirectory, 'index.html');
  }

  try {
    const body = await readFile(filePath);
    const extension = extname(filePath).toLowerCase();
    const isHashedAsset = pathname.startsWith('/assets/');
    response.writeHead(200, {
      'Content-Type': contentTypes.get(extension) || 'application/octet-stream',
      'Cache-Control':
        extension === '.html'
          ? 'no-cache'
          : isHashedAsset
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=3600',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    sendJson(response, 404, { error: 'Not found' });
  }
  return true;
}

const routes = new Map([
  [
    '/api/idols',
    `
    SELECT i.id, i.name, i.native_name AS "nativeName", i.direction,
      COALESCE((SELECT string_agg(DISTINCT g.name, ', ' ORDER BY g.name)
        FROM group_memberships gm JOIN music_groups g ON g.id = gm.group_id
        WHERE gm.idol_id = i.id AND gm.end_date IS NULL AND g.deleted_at IS NULL), 'Сольный проект') AS "group",
      COALESCE((SELECT string_agg(DISTINCT a.name, ', ' ORDER BY a.name)
        FROM idol_agencies ia JOIN agencies a ON a.id = ia.agency_id
        WHERE ia.idol_id = i.id AND ia.end_date IS NULL), '') AS agency,
      COALESCE((SELECT gm.role FROM group_memberships gm WHERE gm.idol_id = i.id AND gm.end_date IS NULL
        ORDER BY gm.start_date DESC NULLS LAST LIMIT 1), '') AS role,
      COALESCE((SELECT json_agg(json_build_object('groupId',gm.group_id,'role',gm.role,'startDate',gm.start_date,'endDate',gm.end_date)
        ORDER BY gm.start_date NULLS FIRST, gm.id) FROM group_memberships gm WHERE gm.idol_id=i.id), '[]'::json) AS memberships,
      COALESCE((SELECT json_agg(json_build_object('agencyId',ia.agency_id,'agencyName',a.name,'relationshipType',ia.relationship_type,'context',ia.context,'startDate',ia.start_date,'endDate',ia.end_date)
        ORDER BY ia.start_date NULLS FIRST, ia.id) FROM idol_agencies ia JOIN agencies a ON a.id=ia.agency_id WHERE ia.idol_id=i.id), '[]'::json) AS "agencyRelationships",
      i.birthday, i.country, i.bio, i.debut, i.status, i.photo_url AS photo,
      i.youtube_url AS "youtubeUrl", i.instagram_url AS "instagramUrl", i.tiktok_url AS "tiktokUrl",
      i.catalog_photo_url AS "catalogPhoto", i.photo_position_x AS "photoPositionX",
      i.photo_position_y AS "photoPositionY", i.photo_scale AS "photoScale",
      i.catalog_photo_position_x AS "catalogPhotoPositionX",
      i.catalog_photo_position_y AS "catalogPhotoPositionY",
      i.catalog_photo_scale AS "catalogPhotoScale"
    FROM idols i WHERE i.deleted_at IS NULL ORDER BY lower(i.name)
  `,
  ],
  [
    '/api/groups',
    `
    SELECT g.id, g.name, g.direction, g.country, g.debut, g.status, g.description,
      g.group_photo_url AS "groupPhoto", g.group_card_photo_url AS "groupCardPhoto",
      g.youtube_url AS "youtubeUrl", g.instagram_url AS "instagramUrl", g.tiktok_url AS "tiktokUrl",
      g.group_photo_position_x AS "groupPhotoPositionX", g.group_photo_position_y AS "groupPhotoPositionY",
      g.group_photo_scale AS "groupPhotoScale", g.group_card_photo_position_x AS "groupCardPhotoPositionX",
      g.group_card_photo_position_y AS "groupCardPhotoPositionY", g.group_card_photo_scale AS "groupCardPhotoScale",
      COALESCE(g.member_names, (
        SELECT jsonb_agg(i.name ORDER BY i.name)
        FROM group_memberships gm JOIN idols i ON i.id = gm.idol_id
        WHERE gm.group_id = g.id AND gm.end_date IS NULL AND i.deleted_at IS NULL
      ), '[]'::jsonb) AS members,
      COALESCE(jsonb_array_length(g.member_names), (
        SELECT count(*)::int FROM group_memberships gm
        WHERE gm.group_id = g.id AND gm.end_date IS NULL
      )) AS "memberCount",
      COALESCE(g.milestones, '[]'::jsonb) AS milestones,
      COALESCE(g.group_gallery, '[]'::jsonb) AS "groupGallery",
      COALESCE((SELECT string_agg(DISTINCT a.name, ', ' ORDER BY a.name)
      FROM group_agencies ga JOIN agencies a ON a.id = ga.agency_id AND a.deleted_at IS NULL
        WHERE ga.group_id = g.id AND ga.end_date IS NULL), '') AS agency,
      COALESCE((SELECT json_agg(json_build_object(
        'year', COALESCE(a.release_year, to_char(a.release_date, 'YYYY'), ''),
        'title', a.title, 'releaseDate', to_char(a.release_date, 'YYYY-MM-DD'), 'image', a.cover_image_url, 'sourceUrl', a.source_url,
        'description', a.description,
        'tracks', COALESCE((SELECT json_agg(t.title ORDER BY t.track_number) FROM tracks t WHERE t.album_id = a.id), '[]'::json),
        'memberIds', COALESCE((SELECT json_agg(ac.idol_id) FROM album_credits ac WHERE ac.album_id = a.id), '[]'::json)
      ) ORDER BY a.release_date NULLS LAST, a.title)
        FROM album_groups ag JOIN albums a ON a.id = ag.album_id
        WHERE ag.group_id = g.id AND ag.relationship_type IN ('group_release', 'collaboration') AND a.deleted_at IS NULL), '[]'::json) AS discography
    FROM music_groups g WHERE g.deleted_at IS NULL ORDER BY lower(g.name)
  `,
  ],
  [
    '/api/agencies',
    `SELECT a.id,a.name,a.country,a.website,a.description,
    COALESCE((SELECT json_agg(json_build_object('id',i.id,'name',i.name,'relationshipType',ia.relationship_type,'context',ia.context,'startDate',ia.start_date,'endDate',ia.end_date) ORDER BY ia.start_date DESC NULLS LAST,i.name)
      FROM idol_agencies ia JOIN idols i ON i.id=ia.idol_id WHERE ia.agency_id=a.id AND i.deleted_at IS NULL),'[]'::json) AS idols,
    COALESCE((SELECT json_agg(json_build_object('id',g.id,'name',g.name,'relationshipType',ga.relationship_type,'startDate',ga.start_date,'endDate',ga.end_date) ORDER BY ga.start_date DESC NULLS LAST,g.name)
      FROM group_agencies ga JOIN music_groups g ON g.id=ga.group_id WHERE ga.agency_id=a.id AND g.deleted_at IS NULL),'[]'::json) AS groups
    FROM agencies a WHERE a.deleted_at IS NULL ORDER BY lower(a.name)`,
  ],
  [
    '/api/albums',
    `
    SELECT a.id, a.title, a.description, to_char(a.release_date, 'YYYY-MM-DD') AS "releaseDate",
      COALESCE(a.release_year, to_char(a.release_date, 'YYYY')) AS year,
      a.album_type AS type, a.cover_image_url AS "coverImage", a.source_url AS "sourceUrl",
      COALESCE((SELECT json_agg(ag.group_id) FROM album_groups ag WHERE ag.album_id=a.id), '[]'::json) AS "groupIds",
      COALESCE((SELECT json_agg(ac.idol_id) FROM album_credits ac WHERE ac.album_id=a.id), '[]'::json) AS "idolIds",
      COALESCE((SELECT json_object_agg(ac.idol_id,ac.credit_role) FROM album_credits ac WHERE ac.album_id=a.id), '{}'::json) AS "idolCreditRoles",
      COALESCE((SELECT json_agg(t.title ORDER BY t.track_number) FROM tracks t WHERE t.album_id=a.id), '[]'::json) AS tracks
    FROM albums a WHERE a.deleted_at IS NULL ORDER BY a.release_date DESC NULLS LAST, lower(a.title)
  `,
  ],
  [
    '/api/news',
    `
    SELECT n.id, n.title, n.category, n.summary, n.content, n.display_date AS date,
      n.image_url AS image, n.image_position_x AS "imagePositionX", n.image_position_y AS "imagePositionY",
      n.image_scale AS "imageScale", n.source_url AS "sourceUrl",
      COALESCE((SELECT json_agg(ng.group_id) FROM news_groups ng WHERE ng.news_id = n.id), '[]'::json) AS "groupIds",
      COALESCE((SELECT json_agg(ni.idol_id) FROM news_idols ni WHERE ni.news_id = n.id), '[]'::json) AS "idolIds",
      COALESCE((SELECT json_agg(na.agency_id) FROM news_agencies na WHERE na.news_id=n.id), '[]'::json) AS "agencyIds"
    FROM news n WHERE n.deleted_at IS NULL ORDER BY n.published_at DESC NULLS LAST, n.id
  `,
  ],
]);

function sendJson(response, status, body, extraHeaders = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    ...extraHeaders,
  });
  response.end(JSON.stringify(body));
}

function readCookie(request, name) {
  const cookies = request.headers.cookie || '';
  const pair = cookies
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return pair ? decodeURIComponent(pair.slice(name.length + 1)) : null;
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function sessionCookie(token, maxAgeSeconds = SESSION_TTL_MS / 1000) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `idolverse_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secure}`;
}

function authFlowCookie(name, value, maxAgeSeconds = 600) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/api/auth/google; Max-Age=${maxAgeSeconds}${secure}`;
}

function clearAuthFlowCookies() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return [
    `idolverse_google_state=; HttpOnly; SameSite=Lax; Path=/api/auth/google; Max-Age=0${secure}`,
    `idolverse_google_verifier=; HttpOnly; SameSite=Lax; Path=/api/auth/google; Max-Age=0${secure}`,
  ];
}

function appUrl(path = '/') {
  return new URL(path, process.env.APP_URL || 'http://localhost:5173').toString();
}

async function createSession(sessionUser) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await pool.query('DELETE FROM auth_sessions WHERE expires_at <= now()');
  await pool.query(
    `INSERT INTO auth_sessions (token_hash,user_id,email,display_name,role,expires_at)
    VALUES ($1,$2,$3,$4,$5,$6)`,
    [
      hashToken(token),
      sessionUser.userId || null,
      sessionUser.email,
      sessionUser.name,
      sessionUser.role,
      expiresAt,
    ],
  );
  return { token, cookie: sessionCookie(token) };
}

async function getSession(request) {
  const token = readCookie(request, 'idolverse_session');
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT s.user_id AS "userId",s.email,s.display_name AS name,s.role
    FROM auth_sessions s LEFT JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=$1 AND s.expires_at>now()
      AND (s.user_id IS NULL OR (u.disabled_at IS NULL AND u.email_verified_at IS NOT NULL))
    LIMIT 1`,
    [hashToken(token)],
  );
  if (rows[0]) return rows[0];
  await pool.query('DELETE FROM auth_sessions WHERE token_hash=$1', [hashToken(token)]);
  return null;
}

function makePasswordHash(password) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64url')}$${scryptSync(password, salt, 64).toString('base64url')}`;
}

function verifyPassword(password, encodedHash) {
  const [algorithm, salt, hash] = (encodedHash || '').split('$');
  if (algorithm !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = scryptSync(password, Buffer.from(salt, 'base64url'), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function sendVerificationEmail(email, token) {
  const verificationUrl = appUrl(`/verify-email?token=${encodeURIComponent(token)}`);
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !process.env.AUTH_EMAIL_FROM) {
    if (process.env.NODE_ENV === 'production') {
      console.error(
        'Email verification is not configured: RESEND_API_KEY and AUTH_EMAIL_FROM are required.',
      );
      return { sent: false };
    }
    console.info(`Local email verification link for ${email}: ${verificationUrl}`);
    return { sent: false, localPreviewUrl: verificationUrl };
  }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [email],
        subject: 'Подтвердите адрес электронной почты — IDOLVERSE',
        html: `<p>Здравствуйте!</p><p>Чтобы подтвердить email для IDOLVERSE, нажмите кнопку:</p><p><a href="${verificationUrl}">Подтвердить email</a></p><p>Ссылка действует 24 часа. Если вы не создавали аккаунт, просто проигнорируйте это письмо.</p>`,
        text: `Подтвердите email для IDOLVERSE: ${verificationUrl}\n\nСсылка действует 24 часа. Если вы не создавали аккаунт, проигнорируйте это письмо.`,
      }),
    });
    if (!response.ok) {
      console.error('Verification email delivery failed with status:', response.status);
      return { sent: false };
    }
    return { sent: true };
  } catch (error) {
    console.error('Verification email delivery failed:', error.message);
    return { sent: false };
  }
}

async function issueEmailVerification(userId, email) {
  const recent = await pool.query(
    `SELECT created_at FROM email_verification_tokens
    WHERE user_id=$1 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  if (recent.rows[0] && Date.now() - new Date(recent.rows[0].created_at).getTime() < 60_000) {
    return { sent: false, throttled: true };
  }

  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  await pool.query(
    'DELETE FROM email_verification_tokens WHERE user_id=$1 AND consumed_at IS NULL',
    [userId],
  );
  await pool.query(
    `INSERT INTO email_verification_tokens (token_hash,user_id,expires_at)
    VALUES ($1,$2,$3)`,
    [tokenHash, userId, new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS)],
  );
  const delivery = await sendVerificationEmail(email, token);
  if (!delivery.sent && !delivery.localPreviewUrl)
    await pool.query('DELETE FROM email_verification_tokens WHERE token_hash=$1', [tokenHash]);
  return { ...delivery, throttled: false };
}

async function verifyEmailToken(token) {
  if (typeof token !== 'string' || token.length < 32 || token.length > 200) return false;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT user_id FROM email_verification_tokens
      WHERE token_hash=$1 AND consumed_at IS NULL AND expires_at>now() FOR UPDATE`,
      [hashToken(token)],
    );
    const userId = result.rows[0]?.user_id;
    if (!userId) {
      await client.query('ROLLBACK');
      return false;
    }
    await client.query(
      'UPDATE email_verification_tokens SET consumed_at=now() WHERE token_hash=$1',
      [hashToken(token)],
    );
    await client.query(
      'UPDATE users SET email_verified_at=COALESCE(email_verified_at,now()),updated_at=now() WHERE id=$1',
      [userId],
    );
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new Error('Request body is too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const textOrNull = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);
const numberOrNull = (value) =>
  Number.isFinite(Number(value)) && value !== '' && value != null ? Number(value) : null;
function officialUrlOrNull(value, label) {
  const clean = textOrNull(value);
  if (!clean) return null;
  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    throw new Error(`Проверьте ссылку ${label}`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol))
    throw new Error(`Ссылка ${label} должна начинаться с http:// или https://`);
  return clean;
}
function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function findAgency(client, name) {
  const cleanName = textOrNull(name);
  if (!cleanName) return null;
  const found = await client.query(
    'SELECT id FROM agencies WHERE lower(name) = lower($1) AND deleted_at IS NULL LIMIT 1',
    [cleanName],
  );
  if (!found.rowCount) throw new Error(`Компания «${cleanName}» не найдена в каталоге`);
  return found.rows[0].id;
}

function splitAgencyNames(value) {
  return [
    ...new Set(
      (value || '')
        .split(/\s*(?:\/|,)\s*/)
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  ];
}

async function saveIdol(client, id, item) {
  if (!textOrNull(item.name)) throw new Error('Укажите имя артиста');
  if (textOrNull(item.birthday) && !isValidIsoDate(item.birthday))
    throw new Error('Укажите дату рождения в календаре');
  if (textOrNull(item.debut) && !/^\d{4}$/.test(item.debut))
    throw new Error('Год дебюта должен состоять из четырёх цифр');
  const youtubeUrl = officialUrlOrNull(item.youtubeUrl, 'YouTube');
  const instagramUrl = officialUrlOrNull(item.instagramUrl, 'Instagram');
  const tiktokUrl = officialUrlOrNull(item.tiktokUrl, 'TikTok');
  await client.query(
    `
    INSERT INTO idols (
      id, name, native_name, direction, birthday, country, bio, debut, status, photo_url,
      youtube_url, instagram_url, tiktok_url, catalog_photo_url, photo_position_x, photo_position_y, photo_scale,
      catalog_photo_position_x, catalog_photo_position_y, catalog_photo_scale, deleted_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,NULL)
    ON CONFLICT (id) DO UPDATE SET
      name=EXCLUDED.name, native_name=EXCLUDED.native_name, direction=EXCLUDED.direction,
      birthday=EXCLUDED.birthday, country=EXCLUDED.country, bio=EXCLUDED.bio, debut=EXCLUDED.debut,
      status=EXCLUDED.status, photo_url=EXCLUDED.photo_url, catalog_photo_url=EXCLUDED.catalog_photo_url,
      youtube_url=EXCLUDED.youtube_url, instagram_url=EXCLUDED.instagram_url, tiktok_url=EXCLUDED.tiktok_url,
      photo_position_x=EXCLUDED.photo_position_x, photo_position_y=EXCLUDED.photo_position_y,
      photo_scale=EXCLUDED.photo_scale, catalog_photo_position_x=EXCLUDED.catalog_photo_position_x,
      catalog_photo_position_y=EXCLUDED.catalog_photo_position_y,
      catalog_photo_scale=EXCLUDED.catalog_photo_scale, deleted_at=NULL, updated_at=now()
  `,
    [
      id,
      item.name.trim(),
      textOrNull(item.nativeName),
      item.direction || 'K-POP',
      textOrNull(item.birthday),
      textOrNull(item.country),
      textOrNull(item.bio),
      textOrNull(item.debut),
      textOrNull(item.status) || 'Активен',
      textOrNull(item.photo),
      youtubeUrl,
      instagramUrl,
      tiktokUrl,
      textOrNull(item.catalogPhoto),
      numberOrNull(item.photoPositionX),
      numberOrNull(item.photoPositionY),
      numberOrNull(item.photoScale),
      numberOrNull(item.catalogPhotoPositionX),
      numberOrNull(item.catalogPhotoPositionY),
      numberOrNull(item.catalogPhotoScale),
    ],
  );

  const memberships = Array.isArray(item.memberships) ? item.memberships : [];
  for (const relation of memberships) {
    if (!relation.groupId) throw new Error('Выберите группу для каждого периода членства');
    if (textOrNull(relation.startDate) && !isValidIsoDate(relation.startDate))
      throw new Error('Проверьте дату начала членства');
    if (textOrNull(relation.endDate) && !isValidIsoDate(relation.endDate))
      throw new Error('Проверьте дату окончания членства');
    if (relation.startDate && relation.endDate && relation.endDate < relation.startDate)
      throw new Error('Дата окончания членства раньше даты начала');
  }
  for (const key of new Set(memberships.map((relation) => relation.groupId))) {
    const periods = memberships
      .filter((relation) => relation.groupId === key)
      .sort((a, b) => (a.startDate || '0000-00-00').localeCompare(b.startDate || '0000-00-00'));
    if (periods.length > 1 && periods.some((period) => !period.startDate))
      throw new Error('Укажите даты начала для всех повторных периодов членства');
    for (let i = 1; i < periods.length; i++)
      if (!periods[i - 1].endDate || periods[i].startDate <= periods[i - 1].endDate)
        throw new Error('Периоды членства в одной группе пересекаются');
  }
  await client.query('DELETE FROM group_memberships WHERE idol_id=$1', [id]);
  for (const relation of memberships)
    await client.query(
      `INSERT INTO group_memberships (id,group_id,idol_id,role,start_date,end_date)
    VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        `membership-${randomUUID()}`,
        relation.groupId,
        id,
        textOrNull(relation.role),
        textOrNull(relation.startDate),
        textOrNull(relation.endDate),
      ],
    );

  const agencyRelations = Array.isArray(item.agencyRelationships) ? item.agencyRelationships : [];
  for (const relation of agencyRelations) {
    if (!relation.agencyId) throw new Error('Выберите компанию для каждой связи');
    if (textOrNull(relation.startDate) && !isValidIsoDate(relation.startDate))
      throw new Error('Проверьте дату начала договора');
    if (textOrNull(relation.endDate) && !isValidIsoDate(relation.endDate))
      throw new Error('Проверьте дату окончания договора');
    if (relation.startDate && relation.endDate && relation.endDate < relation.startDate)
      throw new Error('Дата окончания договора раньше даты начала');
    if (
      ![
        'management',
        'label',
        'distribution',
        'exclusive',
        'solo',
        'group_activity',
        'other',
      ].includes(relation.relationshipType)
    )
      throw new Error('Выберите допустимый тип связи с компанией');
  }
  for (const key of new Set(agencyRelations.map((relation) => relation.agencyId))) {
    const periods = agencyRelations
      .filter((relation) => relation.agencyId === key)
      .sort((a, b) => (a.startDate || '0000-00-00').localeCompare(b.startDate || '0000-00-00'));
    if (periods.length > 1 && periods.some((period) => !period.startDate))
      throw new Error('Укажите даты начала для всех повторных периодов отношений с компанией');
    for (let i = 1; i < periods.length; i++)
      if (!periods[i - 1].endDate || periods[i].startDate <= periods[i - 1].endDate)
        throw new Error('Периоды отношений с одной компанией пересекаются');
  }
  await client.query('DELETE FROM idol_agencies WHERE idol_id=$1', [id]);
  for (const relation of agencyRelations)
    await client.query(
      `INSERT INTO idol_agencies (id,idol_id,agency_id,relationship_type,context,start_date,end_date)
    VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        `idol-agency-${randomUUID()}`,
        id,
        relation.agencyId,
        relation.relationshipType,
        textOrNull(relation.context),
        textOrNull(relation.startDate),
        textOrNull(relation.endDate),
      ],
    );
}

async function saveGroup(client, id, item) {
  if (!textOrNull(item.name)) throw new Error('Укажите название группы');
  if (textOrNull(item.debut) && !isValidIsoDate(item.debut))
    throw new Error('Укажите дату дебюта в календаре');
  const youtubeUrl = officialUrlOrNull(item.youtubeUrl, 'YouTube');
  const instagramUrl = officialUrlOrNull(item.instagramUrl, 'Instagram');
  const tiktokUrl = officialUrlOrNull(item.tiktokUrl, 'TikTok');
  const names = [
    ...new Set((Array.isArray(item.members) ? item.members : []).map(textOrNull).filter(Boolean)),
  ];
  const milestones = Array.isArray(item.milestones) ? item.milestones : [];
  const groupGallery = Array.isArray(item.groupGallery)
    ? item.groupGallery.filter((photo) => typeof photo === 'string')
    : [];
  await client.query(
    `
    INSERT INTO music_groups (
      id, name, direction, country, debut, status, description, group_photo_url, youtube_url, instagram_url, tiktok_url,
      group_photo_position_x, group_photo_position_y, group_photo_scale, group_card_photo_url,
      group_card_photo_position_x, group_card_photo_position_y, group_card_photo_scale,
      member_names, milestones, group_gallery, deleted_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19::jsonb,$20::jsonb,$21::jsonb,NULL)
    ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, direction=EXCLUDED.direction,
      country=EXCLUDED.country, debut=EXCLUDED.debut, status=EXCLUDED.status,
      description=EXCLUDED.description, group_photo_url=EXCLUDED.group_photo_url,
      youtube_url=EXCLUDED.youtube_url, instagram_url=EXCLUDED.instagram_url, tiktok_url=EXCLUDED.tiktok_url,
      group_photo_position_x=EXCLUDED.group_photo_position_x,
      group_photo_position_y=EXCLUDED.group_photo_position_y, group_photo_scale=EXCLUDED.group_photo_scale,
      group_card_photo_url=EXCLUDED.group_card_photo_url,
      group_card_photo_position_x=EXCLUDED.group_card_photo_position_x,
      group_card_photo_position_y=EXCLUDED.group_card_photo_position_y,
      group_card_photo_scale=EXCLUDED.group_card_photo_scale,
      member_names=EXCLUDED.member_names, milestones=EXCLUDED.milestones,
      group_gallery=EXCLUDED.group_gallery, deleted_at=NULL, updated_at=now()
  `,
    [
      id,
      item.name.trim(),
      item.direction || 'K-POP',
      textOrNull(item.country),
      textOrNull(item.debut),
      textOrNull(item.status) || 'active',
      textOrNull(item.description),
      textOrNull(item.groupPhoto),
      youtubeUrl,
      instagramUrl,
      tiktokUrl,
      numberOrNull(item.groupPhotoPositionX),
      numberOrNull(item.groupPhotoPositionY),
      numberOrNull(item.groupPhotoScale),
      textOrNull(item.groupCardPhoto),
      numberOrNull(item.groupCardPhotoPositionX),
      numberOrNull(item.groupCardPhotoPositionY),
      numberOrNull(item.groupCardPhotoScale),
      JSON.stringify(names),
      JSON.stringify(milestones),
      JSON.stringify(groupGallery),
    ],
  );

  const agencyIds = [];
  for (const agencyName of splitAgencyNames(item.agency))
    agencyIds.push(await findAgency(client, agencyName));
  await client.query(
    'UPDATE group_agencies SET end_date=current_date WHERE group_id=$1 AND end_date IS NULL AND NOT (agency_id = ANY($2::text[]))',
    [id, agencyIds],
  );
  for (const agencyId of agencyIds) {
    const current = await client.query(
      'SELECT id FROM group_agencies WHERE group_id=$1 AND agency_id=$2 AND end_date IS NULL LIMIT 1',
      [id, agencyId],
    );
    if (!current.rowCount)
      await client.query(
        `INSERT INTO group_agencies (id, group_id, agency_id, relationship_type, start_date)
      VALUES ($1,$2,$3,'management',current_date)`,
        [`group-agency-${randomUUID()}`, id, agencyId],
      );
  }

  const matches = names.length
    ? await client.query(
        'SELECT id FROM idols WHERE lower(name) = ANY($1::text[]) AND deleted_at IS NULL',
        [names.map((name) => name.toLocaleLowerCase('ru-RU'))],
      )
    : { rows: [] };
  const memberIds = matches.rows.map((row) => row.id);
  await client.query(
    `UPDATE group_memberships SET end_date=current_date
    WHERE group_id=$1 AND end_date IS NULL AND NOT (idol_id = ANY($2::text[]))`,
    [id, memberIds],
  );
  for (const idolId of memberIds) {
    const exists = await client.query(
      'SELECT id FROM group_memberships WHERE group_id=$1 AND idol_id=$2 AND end_date IS NULL LIMIT 1',
      [id, idolId],
    );
    if (!exists.rowCount)
      await client.query(
        'INSERT INTO group_memberships (id, group_id, idol_id, start_date) VALUES ($1,$2,$3,current_date)',
        [`membership-${randomUUID()}`, id, idolId],
      );
  }
}

async function notifyFavorites(
  client,
  { eventType, targetType, targetId, groupIds = [], idolIds = [], agencyIds = [] },
) {
  const groups = [...new Set(groupIds.filter((value) => typeof value === 'string' && value))];
  const idols = [...new Set(idolIds.filter((value) => typeof value === 'string' && value))];
  const agencies = [...new Set(agencyIds.filter((value) => typeof value === 'string' && value))];
  if (!groups.length && !idols.length && !agencies.length) return;
  const eventId = `event-${randomUUID()}`;
  await client.query(
    'INSERT INTO catalog_events (id,event_type,target_type,target_id) VALUES ($1,$2,$3,$4)',
    [eventId, eventType, targetType, targetId],
  );
  await client.query(
    `INSERT INTO user_notifications (id,user_id,event_id)
    SELECT 'notification-'||gen_random_uuid()::text,u.id,$3
    FROM users u LEFT JOIN user_notification_preferences pref ON pref.user_id=u.id
    WHERE u.role='user' AND u.disabled_at IS NULL AND COALESCE(pref.in_site_enabled,true)
      AND (EXISTS (SELECT 1 FROM user_favorite_idols f WHERE f.user_id=u.id AND f.idol_id=ANY($1::text[]))
        OR EXISTS (SELECT 1 FROM user_favorite_groups f WHERE f.user_id=u.id AND f.group_id=ANY($2::text[]))
        OR EXISTS (SELECT 1 FROM user_favorite_agencies f WHERE f.user_id=u.id AND f.agency_id=ANY($4::text[])))
    ON CONFLICT (user_id,event_id) DO NOTHING`,
    [idols, groups, eventId, agencies],
  );
}

async function saveNews(client, id, item) {
  if (!textOrNull(item.title)) throw new Error('Укажите заголовок новости');
  const existing = await client.query('SELECT 1 FROM news WHERE id=$1 AND deleted_at IS NULL', [
    id,
  ]);
  await client.query(
    `
    INSERT INTO news (id, title, category, summary, display_date, image_url, image_position_x,
      image_position_y, image_scale, source_url, deleted_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL)
    ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, category=EXCLUDED.category,
      summary=EXCLUDED.summary, display_date=EXCLUDED.display_date, image_url=EXCLUDED.image_url,
      image_position_x=EXCLUDED.image_position_x, image_position_y=EXCLUDED.image_position_y,
      image_scale=EXCLUDED.image_scale, source_url=EXCLUDED.source_url, deleted_at=NULL, updated_at=now()
  `,
    [
      id,
      item.title.trim(),
      textOrNull(item.category),
      textOrNull(item.summary),
      textOrNull(item.date),
      textOrNull(item.image),
      numberOrNull(item.imagePositionX),
      numberOrNull(item.imagePositionY),
      numberOrNull(item.imageScale),
      textOrNull(item.sourceUrl),
    ],
  );
  await client.query('DELETE FROM news_groups WHERE news_id=$1', [id]);
  await client.query('DELETE FROM news_idols WHERE news_id=$1', [id]);
  await client.query('DELETE FROM news_agencies WHERE news_id=$1', [id]);
  for (const groupId of [
    ...new Set(
      Array.isArray(item.groupIds)
        ? item.groupIds.filter((value) => typeof value === 'string')
        : [],
    ),
  ]) {
    await client.query('INSERT INTO news_groups (id, news_id, group_id) VALUES ($1,$2,$3)', [
      `news-group-${randomUUID()}`,
      id,
      groupId,
    ]);
  }
  for (const idolId of [
    ...new Set(
      Array.isArray(item.idolIds) ? item.idolIds.filter((value) => typeof value === 'string') : [],
    ),
  ]) {
    await client.query('INSERT INTO news_idols (id, news_id, idol_id) VALUES ($1,$2,$3)', [
      `news-idol-${randomUUID()}`,
      id,
      idolId,
    ]);
  }
  for (const agencyId of [
    ...new Set(
      Array.isArray(item.agencyIds)
        ? item.agencyIds.filter((value) => typeof value === 'string' && value)
        : [],
    ),
  ]) {
    await client.query('INSERT INTO news_agencies (id,news_id,agency_id) VALUES ($1,$2,$3)', [
      `news-agency-${randomUUID()}`,
      id,
      agencyId,
    ]);
  }
  await notifyFavorites(client, {
    eventType: existing.rowCount ? 'updated' : 'news_published',
    targetType: 'news',
    targetId: id,
    groupIds: Array.isArray(item.groupIds) ? item.groupIds : [],
    idolIds: Array.isArray(item.idolIds) ? item.idolIds : [],
    agencyIds: Array.isArray(item.agencyIds) ? item.agencyIds : [],
  });
}

async function saveAgency(client, id, item) {
  if (!textOrNull(item.name)) throw new Error('Укажите название компании');
  await client.query(
    `INSERT INTO agencies (id, name, country, website, description, deleted_at)
    VALUES ($1,$2,$3,$4,$5,NULL)
    ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, country=EXCLUDED.country,
      website=EXCLUDED.website, description=EXCLUDED.description, deleted_at=NULL, updated_at=now()`,
    [
      id,
      item.name.trim(),
      textOrNull(item.country),
      textOrNull(item.website),
      textOrNull(item.description),
    ],
  );
}

async function saveAlbum(client, id, item) {
  if (!textOrNull(item.title)) throw new Error('Укажите название альбома');
  const existing = await client.query('SELECT 1 FROM albums WHERE id=$1 AND deleted_at IS NULL', [
    id,
  ]);
  if (textOrNull(item.releaseDate) && !isValidIsoDate(item.releaseDate))
    throw new Error('Укажите дату релиза в календаре');
  if (textOrNull(item.year) && !/^\d{4}$/.test(item.year))
    throw new Error('Год релиза должен состоять из четырёх цифр');
  const releaseDate = textOrNull(item.releaseDate);
  await client.query(
    `INSERT INTO albums (id, title, description, release_date, release_year, album_type, cover_image_url, source_url, deleted_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULL)
    ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description,
      release_date=EXCLUDED.release_date, release_year=EXCLUDED.release_year, album_type=EXCLUDED.album_type,
      cover_image_url=EXCLUDED.cover_image_url, source_url=EXCLUDED.source_url, deleted_at=NULL, updated_at=now()`,
    [
      id,
      item.title.trim(),
      textOrNull(item.description),
      releaseDate,
      textOrNull(item.year) || (releaseDate ? releaseDate.slice(0, 4) : null),
      textOrNull(item.type) || 'unknown',
      textOrNull(item.coverImage),
      textOrNull(item.sourceUrl),
    ],
  );

  const groupIds = [
    ...new Set(
      Array.isArray(item.groupIds)
        ? item.groupIds.filter((value) => typeof value === 'string' && value)
        : [],
    ),
  ];
  const idolIds = [
    ...new Set(
      Array.isArray(item.idolIds)
        ? item.idolIds.filter((value) => typeof value === 'string' && value)
        : [],
    ),
  ];
  const creditRoles =
    item.idolCreditRoles && typeof item.idolCreditRoles === 'object' ? item.idolCreditRoles : {};
  const allowedRoles = new Set([
    'performer',
    'collaborator',
    'featured',
    'author',
    'composer',
    'producer',
    'arranger',
    'other',
  ]);
  for (const idolId of idolIds) {
    const role = creditRoles[idolId] || 'performer';
    if (!allowedRoles.has(role)) throw new Error('Выберите допустимую роль артиста в альбоме');
    if (role === 'performer' && groupIds.length && releaseDate) {
      const membership = await client.query(
        `SELECT 1 FROM group_memberships
        WHERE idol_id=$1 AND group_id=ANY($2::text[])
          AND (start_date IS NULL OR start_date<=$3::date)
          AND (end_date IS NULL OR end_date>=$3::date) LIMIT 1`,
        [idolId, groupIds, releaseDate],
      );
      if (!membership.rowCount) {
        const found = await client.query('SELECT name FROM idols WHERE id=$1', [idolId]);
        throw new Error(
          `«${found.rows[0]?.name || idolId}» не числился(лась) участником выбранной группы на дату релиза. Если это совместный исполнитель, укажите для него роль «Совместный исполнитель» или «Приглашённый артист».`,
        );
      }
    }
  }
  await client.query('DELETE FROM album_groups WHERE album_id=$1', [id]);
  await client.query('DELETE FROM album_credits WHERE album_id=$1', [id]);
  for (const groupId of groupIds) {
    await client.query('INSERT INTO album_groups (id, album_id, group_id) VALUES ($1,$2,$3)', [
      `album-group-${randomUUID()}`,
      id,
      groupId,
    ]);
  }
  for (const idolId of idolIds) {
    const role = creditRoles[idolId] || 'performer';
    await client.query(
      'INSERT INTO album_credits (id, album_id, idol_id, credit_role) VALUES ($1,$2,$3,$4)',
      [`album-credit-${randomUUID()}`, id, idolId, role],
    );
  }
  await notifyFavorites(client, {
    eventType: existing.rowCount ? 'updated' : 'created',
    targetType: 'album',
    targetId: id,
    groupIds,
    idolIds,
  });
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);

  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    response.end();
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/auth/google/start') {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || appUrl('/api/auth/google/callback');
    if (!clientId || !clientSecret) {
      response.writeHead(302, {
        Location: appUrl('/?authError=google_not_configured'),
        'Cache-Control': 'no-store',
      });
      response.end();
      return;
    }
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const authorizationUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authorizationUrl.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
    response.writeHead(302, {
      Location: authorizationUrl.toString(),
      'Cache-Control': 'no-store',
      'Set-Cookie': [
        authFlowCookie('idolverse_google_state', state),
        authFlowCookie('idolverse_google_verifier', verifier),
      ],
    });
    response.end();
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/auth/google/callback') {
    const clearCookies = clearAuthFlowCookies();
    try {
      const stateCookie = readCookie(request, 'idolverse_google_state');
      const verifier = readCookie(request, 'idolverse_google_verifier');
      const state = url.searchParams.get('state');
      const code = url.searchParams.get('code');
      if (
        url.searchParams.has('error') ||
        !stateCookie ||
        !state ||
        state !== stateCookie ||
        !verifier ||
        !code
      ) {
        response.writeHead(302, {
          Location: appUrl('/?authError=google_login_failed'),
          'Cache-Control': 'no-store',
          'Set-Cookie': clearCookies,
        });
        response.end();
        return;
      }

      const redirectUri = process.env.GOOGLE_REDIRECT_URI || appUrl('/api/auth/google/callback');
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID || '',
          client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
          code,
          code_verifier: verifier,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }),
      });
      const tokens = await tokenResponse.json();
      if (!tokenResponse.ok || !tokens.access_token)
        throw new Error('Google token exchange failed');

      const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      const profile = await profileResponse.json();
      if (
        !profileResponse.ok ||
        !profile.sub ||
        !profile.email ||
        !(profile.email_verified === true || profile.email_verified === 'true')
      ) {
        throw new Error('Google did not return a verified email');
      }
      const email = String(profile.email).trim().toLowerCase();
      const googleEmailIsAuthoritative = email.endsWith('@gmail.com') || Boolean(profile.hd);
      if (!googleEmailIsAuthoritative) {
        response.writeHead(302, {
          Location: appUrl('/?authError=google_email_unverified'),
          'Cache-Control': 'no-store',
          'Set-Cookie': clearCookies,
        });
        response.end();
        return;
      }
      if (
        email ===
        String(process.env.ADMIN_EMAIL || '')
          .trim()
          .toLowerCase()
      ) {
        throw new Error('Admin accounts must use the admin password login');
      }

      const client = await pool.connect();
      let sessionUser;
      try {
        await client.query('BEGIN');
        let accountResult = await client.query(
          `SELECT id,email,display_name,role,google_sub,disabled_at
          FROM users WHERE google_sub=$1 LIMIT 1 FOR UPDATE`,
          [profile.sub],
        );
        if (!accountResult.rows[0]) {
          accountResult = await client.query(
            `SELECT id,email,display_name,role,google_sub,disabled_at
            FROM users WHERE lower(email)=lower($1) LIMIT 1 FOR UPDATE`,
            [email],
          );
        }
        let account = accountResult.rows[0];
        if (account?.disabled_at) throw new Error('This account is disabled');
        if (account?.google_sub && account.google_sub !== profile.sub)
          throw new Error('This email is already linked to another Google account');
        if (account) {
          const updated = await client.query(
            `UPDATE users SET google_sub=$2,
            email_verified_at=COALESCE(email_verified_at,now()),updated_at=now()
            WHERE id=$1 RETURNING id,email,display_name AS name,role`,
            [account.id, profile.sub],
          );
          sessionUser = {
            userId: updated.rows[0].id,
            email: updated.rows[0].email,
            name: updated.rows[0].name,
            role: updated.rows[0].role,
          };
        } else {
          const displayName = String(profile.name || email.split('@')[0]).slice(0, 80);
          const inserted = await client.query(
            `INSERT INTO users (id,email,password_hash,google_sub,display_name,role,email_verified_at)
            VALUES ($1,$2,NULL,$3,$4,'user',now()) RETURNING id,email,display_name AS name,role`,
            [`user-${randomUUID()}`, email, profile.sub, displayName],
          );
          sessionUser = {
            userId: inserted.rows[0].id,
            email: inserted.rows[0].email,
            name: inserted.rows[0].name,
            role: inserted.rows[0].role,
          };
        }
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }

      const session = await createSession(sessionUser);
      response.writeHead(302, {
        Location: appUrl('/favorites'),
        'Cache-Control': 'no-store',
        'Set-Cookie': [...clearCookies, session.cookie],
      });
      response.end();
    } catch (error) {
      console.error('Google sign-in failed:', error.message);
      response.writeHead(302, {
        Location: appUrl('/?authError=google_login_failed'),
        'Cache-Control': 'no-store',
        'Set-Cookie': clearCookies,
      });
      response.end();
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/register') {
    try {
      const body = await readJsonBody(request);
      const email = String(body.email || '')
        .trim()
        .toLowerCase();
      const password = String(body.password || '');
      const displayName = String(body.displayName || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Укажите корректный email');
      if (password.length < 12) throw new Error('Пароль должен содержать не менее 12 символов');
      if (!displayName || displayName.length > 80)
        throw new Error('Укажите имя длиной до 80 символов');
      if (
        email ===
        String(process.env.ADMIN_EMAIL || '')
          .trim()
          .toLowerCase()
      )
        throw new Error('Для этого адреса уже настроена учётная запись администратора');
      const result = await pool.query(
        `INSERT INTO users (id,email,password_hash,display_name,role)
        VALUES ($1,$2,$3,$4,'user') RETURNING id,email,display_name AS "displayName",role`,
        [`user-${randomUUID()}`, email, makePasswordHash(password), displayName],
      );
      const user = result.rows[0];
      const verification = await issueEmailVerification(user.id, user.email);
      sendJson(response, 201, {
        needsEmailVerification: true,
        email: user.email,
        emailSent: verification.sent,
        localPreviewUrl: verification.localPreviewUrl,
      });
    } catch (error) {
      const duplicate = error.code === '23505';
      sendJson(response, duplicate ? 409 : 400, {
        error: duplicate
          ? 'Аккаунт с таким email уже существует'
          : error.message || 'Не удалось создать аккаунт',
      });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/resend-verification') {
    try {
      const body = await readJsonBody(request);
      const email = String(body.email || '')
        .trim()
        .toLowerCase();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        const { rows } = await pool.query(
          `SELECT id,email FROM users
          WHERE lower(email)=lower($1) AND email_verified_at IS NULL AND disabled_at IS NULL LIMIT 1`,
          [email],
        );
        if (rows[0]) await issueEmailVerification(rows[0].id, rows[0].email);
      }
      sendJson(response, 200, {
        ok: true,
        message: 'Если аккаунт ожидает подтверждения, мы отправили письмо.',
      });
    } catch (error) {
      console.error('Email verification resend failed:', error.message);
      sendJson(response, 503, { error: 'Не удалось отправить письмо. Попробуйте позже.' });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/verify-email') {
    try {
      const body = await readJsonBody(request);
      const verified = await verifyEmailToken(body.token);
      if (!verified) {
        sendJson(response, 400, {
          error: 'Ссылка недействительна или срок её действия истёк. Запросите новое письмо.',
        });
        return;
      }
      sendJson(response, 200, { ok: true });
    } catch (error) {
      console.error('Email verification failed:', error.message);
      sendJson(response, 503, { error: 'Не удалось подтвердить email. Попробуйте позже.' });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/login') {
    try {
      const { email, password } = await readJsonBody(request);
      const normalizedEmail = String(email || '')
        .trim()
        .toLowerCase();
      const rawPassword = String(password || '');
      let sessionUser = null;
      if (
        normalizedEmail ===
          String(process.env.ADMIN_EMAIL || '')
            .trim()
            .toLowerCase() &&
        process.env.ADMIN_EMAIL &&
        verifyPassword(rawPassword, process.env.ADMIN_PASSWORD_HASH)
      ) {
        sessionUser = {
          email: process.env.ADMIN_EMAIL,
          name: 'Администратор',
          role: 'admin',
          userId: null,
        };
      } else {
        const { rows } = await pool.query(
          'SELECT id,email,display_name,role,password_hash,email_verified_at FROM users WHERE lower(email)=lower($1) AND disabled_at IS NULL LIMIT 1',
          [normalizedEmail],
        );
        const user = rows[0];
        if (user && verifyPassword(rawPassword, user.password_hash)) {
          if (!user.email_verified_at) {
            sendJson(response, 403, {
              code: 'EMAIL_NOT_VERIFIED',
              error: 'Подтвердите email по ссылке из письма перед входом.',
            });
            return;
          }
          sessionUser = {
            userId: user.id,
            email: user.email,
            name: user.display_name,
            role: user.role,
          };
        }
      }
      if (!sessionUser) {
        sendJson(response, 401, { error: 'Неверная почта или пароль' });
        return;
      }

      const session = await createSession(sessionUser);
      sendJson(response, 200, sessionUser, { 'Set-Cookie': session.cookie });
    } catch {
      sendJson(response, 400, { error: 'Некорректный запрос' });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/logout') {
    const token = readCookie(request, 'idolverse_session');
    if (token)
      await pool.query('DELETE FROM auth_sessions WHERE token_hash=$1', [hashToken(token)]);
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    sendJson(
      response,
      200,
      { ok: true },
      {
        'Set-Cookie': `idolverse_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
      },
    );
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/auth/me') {
    const session = await getSession(request);
    if (!session) {
      sendJson(response, 401, { error: 'Требуется вход' });
      return;
    }
    sendJson(response, 200, {
      userId: session.userId,
      name: session.name,
      email: session.email,
      role: session.role,
    });
    return;
  }

  if (url.pathname.startsWith('/api/notifications')) {
    const session = await getSession(request);
    if (!session || session.role !== 'user') {
      sendJson(response, 401, { error: 'Войдите в аккаунт пользователя' });
      return;
    }
    if (url.pathname === '/api/notifications/preferences' && request.method === 'GET') {
      try {
        const result = await pool.query(
          'SELECT in_site_enabled AS "inSiteEnabled" FROM user_notification_preferences WHERE user_id=$1',
          [session.userId],
        );
        sendJson(response, 200, { inSiteEnabled: result.rows[0]?.inSiteEnabled ?? true });
      } catch (error) {
        sendJson(response, 503, { error: 'Не удалось загрузить настройки уведомлений' });
      }
      return;
    }
    if (url.pathname === '/api/notifications/preferences' && request.method === 'PUT') {
      try {
        const body = await readJsonBody(request);
        if (typeof body.inSiteEnabled !== 'boolean')
          throw new Error('Укажите состояние уведомлений');
        await pool.query(
          `INSERT INTO user_notification_preferences (user_id,in_site_enabled) VALUES ($1,$2)
          ON CONFLICT (user_id) DO UPDATE SET in_site_enabled=EXCLUDED.in_site_enabled,updated_at=now()`,
          [session.userId, body.inSiteEnabled],
        );
        sendJson(response, 200, { inSiteEnabled: body.inSiteEnabled });
      } catch (error) {
        sendJson(response, 400, { error: error.message || 'Не удалось сохранить настройки' });
      }
      return;
    }
    if (url.pathname === '/api/notifications' && request.method === 'GET') {
      try {
        const { rows } = await pool.query(
          `SELECT un.id,e.event_type AS "eventType",e.target_type AS "targetType",
          e.target_id AS "targetId",COALESCE(n.title,a.title,'Обновление каталога') AS title,
          un.created_at AS "createdAt",un.read_at AS "readAt",
          CASE WHEN e.target_type='news' THEN '/news#news-'||e.target_id
            WHEN e.target_type='album' THEN COALESCE(
              (SELECT '/idols/'||ac.idol_id FROM album_credits ac JOIN user_favorite_idols f ON f.idol_id=ac.idol_id AND f.user_id=un.user_id WHERE ac.album_id=e.target_id LIMIT 1),
              (SELECT '/groups/'||ag.group_id FROM album_groups ag JOIN user_favorite_groups f ON f.group_id=ag.group_id AND f.user_id=un.user_id WHERE ag.album_id=e.target_id LIMIT 1),
              (SELECT '/idols/'||ac.idol_id FROM album_credits ac WHERE ac.album_id=e.target_id LIMIT 1),
              (SELECT '/groups/'||ag.group_id FROM album_groups ag WHERE ag.album_id=e.target_id LIMIT 1),'/favorites')
            ELSE '/favorites' END AS href
          FROM user_notifications un JOIN catalog_events e ON e.id=un.event_id
          LEFT JOIN news n ON e.target_type='news' AND n.id=e.target_id
          LEFT JOIN albums a ON e.target_type='album' AND a.id=e.target_id
          WHERE un.user_id=$1 ORDER BY un.created_at DESC LIMIT 50`,
          [session.userId],
        );
        sendJson(response, 200, rows);
      } catch (error) {
        console.error('Notification list failed:', error.code || 'NO_CODE');
        sendJson(response, 503, { error: 'Не удалось загрузить уведомления' });
      }
      return;
    }
    if (url.pathname === '/api/notifications/read-all' && request.method === 'PATCH') {
      try {
        await pool.query(
          'UPDATE user_notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL',
          [session.userId],
        );
        sendJson(response, 200, { ok: true });
      } catch (error) {
        sendJson(response, 500, { error: 'Не удалось отметить уведомления прочитанными' });
      }
      return;
    }
    const notificationRoute = url.pathname.match(/^\/api\/notifications\/([^/]+)$/);
    if (notificationRoute && request.method === 'PATCH') {
      try {
        const result = await pool.query(
          'UPDATE user_notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2',
          [decodeURIComponent(notificationRoute[1]), session.userId],
        );
        if (!result.rowCount) {
          sendJson(response, 404, { error: 'Уведомление не найдено' });
          return;
        }
        sendJson(response, 200, { ok: true });
      } catch (error) {
        sendJson(response, 500, { error: 'Не удалось отметить уведомление прочитанным' });
      }
      return;
    }
  }

  if (url.pathname === '/api/favorites') {
    const session = await getSession(request);
    if (!session || session.role !== 'user') {
      sendJson(response, 401, { error: 'Войдите в аккаунт пользователя' });
      return;
    }
    if (request.method === 'GET') {
      try {
        const { rows } = await pool.query(
          `
          SELECT 'idol' AS type,i.id,i.name,f.created_at AS "createdAt" FROM user_favorite_idols f JOIN idols i ON i.id=f.idol_id WHERE f.user_id=$1 AND i.deleted_at IS NULL
          UNION ALL SELECT 'group',g.id,g.name,f.created_at FROM user_favorite_groups f JOIN music_groups g ON g.id=f.group_id WHERE f.user_id=$1 AND g.deleted_at IS NULL
          UNION ALL SELECT 'agency',a.id,a.name,f.created_at FROM user_favorite_agencies f JOIN agencies a ON a.id=f.agency_id WHERE f.user_id=$1 AND a.deleted_at IS NULL
          ORDER BY "createdAt" DESC`,
          [session.userId],
        );
        sendJson(response, 200, rows);
      } catch (error) {
        console.error('Favorites list failed:', error.code || 'NO_CODE');
        sendJson(response, 503, { error: 'Не удалось загрузить избранное' });
      }
      return;
    }
    if (request.method === 'POST') {
      try {
        const body = await readJsonBody(request);
        const type = body.type;
        const id = textOrNull(body.id);
        const config = {
          idol: ['idols', 'user_favorite_idols', 'idol_id'],
          group: ['music_groups', 'user_favorite_groups', 'group_id'],
          agency: ['agencies', 'user_favorite_agencies', 'agency_id'],
        }[type];
        if (!config || !id) throw new Error('Выберите запись каталога');
        const [table, favorites, target] = config;
        const exists = await pool.query(
          `SELECT 1 FROM ${table} WHERE id=$1 AND deleted_at IS NULL`,
          [id],
        );
        if (!exists.rowCount) {
          sendJson(response, 404, { error: 'Запись не найдена' });
          return;
        }
        await pool.query(
          `INSERT INTO ${favorites} (user_id,${target}) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [session.userId, id],
        );
        sendJson(response, 200, { ok: true });
      } catch (error) {
        sendJson(response, 400, { error: error.message || 'Не удалось добавить в избранное' });
      }
      return;
    }
  }
  const favoriteRoute = url.pathname.match(/^\/api\/favorites\/(idol|group|agency)\/([^/]+)$/);
  if (favoriteRoute && request.method === 'DELETE') {
    const session = await getSession(request);
    if (!session || session.role !== 'user') {
      sendJson(response, 401, { error: 'Войдите в аккаунт пользователя' });
      return;
    }
    const config = {
      idol: ['user_favorite_idols', 'idol_id'],
      group: ['user_favorite_groups', 'group_id'],
      agency: ['user_favorite_agencies', 'agency_id'],
    }[favoriteRoute[1]];
    try {
      await pool.query(`DELETE FROM ${config[0]} WHERE user_id=$1 AND ${config[1]}=$2`, [
        session.userId,
        decodeURIComponent(favoriteRoute[2]),
      ]);
      sendJson(response, 200, { ok: true });
    } catch (error) {
      sendJson(response, 500, { error: 'Не удалось удалить из избранного' });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/submissions') {
    try {
      const body = await readJsonBody(request);
      const email = String(body.email || '')
        .trim()
        .toLowerCase();
      const message = String(body.message || '').trim();
      const name = textOrNull(body.name);
      const targetLabel = textOrNull(body.target);
      const targetTypes = {
        'Профиль айдола': 'idol',
        'Страница группы': 'group',
        'Новость или событие': 'news',
      };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Укажите корректный email');
      if (message.length < 10 || message.length > 5000)
        throw new Error('Сообщение должно содержать от 10 до 5000 символов');
      if (!targetLabel) throw new Error('Выберите раздел обращения');
      const result = await pool.query(
        `INSERT INTO user_submissions (id,name,email,target_label,target_type,message)
        VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,created_at AS "createdAt",status`,
        [
          `submission-${randomUUID()}`,
          name,
          email,
          targetLabel,
          targetTypes[targetLabel] || null,
          message,
        ],
      );
      sendJson(response, 201, result.rows[0]);
    } catch (error) {
      sendJson(response, 400, { error: error.message || 'Не удалось отправить обращение' });
    }
    return;
  }

  if (url.pathname.startsWith('/api/admin/')) {
    const session = await getSession(request);
    if (!session || session.role !== 'admin') {
      sendJson(response, 401, { error: 'Требуется вход администратора' });
      return;
    }
  }

  if (url.pathname === '/api/admin/submissions' && request.method === 'GET') {
    try {
      const { rows } =
        await pool.query(`SELECT id,COALESCE(name,'') AS name,COALESCE(email,'') AS email,
        COALESCE(target_label,target_type,'') AS target,message,status,admin_note AS "adminReply",created_at AS "createdAt"
        FROM user_submissions ORDER BY created_at DESC`);
      sendJson(response, 200, rows);
    } catch (error) {
      console.error('Submission list failed:', error.code || 'NO_CODE');
      sendJson(response, 503, { error: 'Не удалось загрузить обращения' });
    }
    return;
  }

  const submissionRoute = url.pathname.match(/^\/api\/admin\/submissions\/([^/]+)$/);
  if (submissionRoute && request.method === 'PATCH') {
    try {
      const body = await readJsonBody(request);
      const status = body.status;
      if (status !== undefined && !['new', 'in_progress', 'resolved'].includes(status))
        throw new Error('Недопустимый статус обращения');
      const hasNote = Object.hasOwn(body, 'adminReply');
      const result = await pool.query(
        `UPDATE user_submissions SET
        status=COALESCE($2,status), admin_note=CASE WHEN $3 THEN $4 ELSE admin_note END, updated_at=now()
        WHERE id=$1 RETURNING id`,
        [
          decodeURIComponent(submissionRoute[1]),
          status ?? null,
          hasNote,
          hasNote ? String(body.adminReply ?? '') : null,
        ],
      );
      if (!result.rowCount) {
        sendJson(response, 404, { error: 'Обращение не найдено' });
        return;
      }
      sendJson(response, 200, { ok: true });
    } catch (error) {
      sendJson(response, 400, { error: error.message || 'Не удалось обновить обращение' });
    }
    return;
  }

  if (submissionRoute && request.method === 'DELETE') {
    try {
      const result = await pool.query('DELETE FROM user_submissions WHERE id=$1', [
        decodeURIComponent(submissionRoute[1]),
      ]);
      if (!result.rowCount) {
        sendJson(response, 404, { error: 'Обращение не найдено' });
        return;
      }
      sendJson(response, 200, { ok: true });
    } catch (error) {
      console.error('Submission delete failed:', error.code || 'NO_CODE');
      sendJson(response, 500, { error: 'Не удалось удалить обращение' });
    }
    return;
  }

  const adminResource = url.pathname.match(
    /^\/api\/admin\/(idols|groups|news|agencies|albums)(?:\/([^/]+))?$/,
  );
  if (adminResource) {
    const [, entity, encodedId] = adminResource;
    const id = encodedId ? decodeURIComponent(encodedId) : null;
    const tableByEntity = {
      idols: 'idols',
      groups: 'music_groups',
      news: 'news',
      agencies: 'agencies',
      albums: 'albums',
    };

    if (request.method === 'GET' && entity === 'agencies' && !id) {
      try {
        const { rows } = await pool.query(
          'SELECT id,name,country,website,description,deleted_at AS "deletedAt" FROM agencies ORDER BY lower(name)',
        );
        sendJson(response, 200, rows);
      } catch {
        sendJson(response, 503, { error: 'Database is unavailable' });
      }
      return;
    }

    if (request.method === 'DELETE' && id) {
      try {
        const result = await pool.query(
          `UPDATE ${tableByEntity[entity]} SET deleted_at=now(), updated_at=now() WHERE id=$1 AND deleted_at IS NULL`,
          [id],
        );
        if (!result.rowCount) {
          sendJson(response, 404, { error: 'Запись не найдена' });
          return;
        }
        sendJson(response, 200, { ok: true });
      } catch (error) {
        console.error('Admin delete failed:', error.code || 'NO_CODE');
        sendJson(response, 500, { error: 'Не удалось удалить запись' });
      }
      return;
    }

    if ((request.method === 'POST' || request.method === 'PUT') && id) {
      const client = await pool.connect();
      try {
        const item = await readJsonBody(request);
        await client.query('BEGIN');
        if (entity === 'idols') await saveIdol(client, id, item);
        else if (entity === 'groups') await saveGroup(client, id, item);
        else if (entity === 'news') await saveNews(client, id, item);
        else if (entity === 'agencies') await saveAgency(client, id, item);
        else await saveAlbum(client, id, item);
        await client.query('COMMIT');
        sendJson(response, 200, { ok: true, id });
      } catch (error) {
        await client.query('ROLLBACK');
        console.error('Admin save failed:', entity, error.code || 'NO_CODE', error.message);
        const status = error.code === '23503' ? 400 : 400;
        sendJson(response, status, {
          error:
            error.code === '23503'
              ? 'Проверьте выбранные связи каталога'
              : error.message || 'Не удалось сохранить запись',
        });
      } finally {
        client.release();
      }
      return;
    }

    sendJson(response, 405, { error: 'Метод не поддерживается' });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/health') {
    try {
      await pool.query('SELECT 1');
      sendJson(response, 200, { status: 'ok', database: 'connected' });
    } catch (error) {
      console.error('Database health check failed:', error.code || 'NO_CODE', error.message);
      sendJson(response, 503, {
        status: 'error',
        database: 'unavailable',
        code: error.code || 'NO_CODE',
        detail: error.message,
      });
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/rankings/youtube') {
    try {
      const ranking = await getYoutubeRanking();
      sendJson(response, 200, ranking, { 'Cache-Control': 'no-store' });
    } catch (error) {
      console.error('YouTube ranking refresh failed:', error.message);
      sendJson(response, 503, { status: 'unavailable', items: [] });
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/rankings/idols') {
    try {
      const { rows } = await pool.query(`
        SELECT i.id, i.name, i.direction, COALESCE(i.catalog_photo_url, i.photo_url) AS photo,
          COUNT(f.user_id)::int AS votes
        FROM idols i
        JOIN user_favorite_idols f ON f.idol_id = i.id
        WHERE i.deleted_at IS NULL
        GROUP BY i.id
        ORDER BY COUNT(f.user_id) DESC, lower(i.name)
        LIMIT 10
      `);
      sendJson(
        response,
        200,
        { status: rows.length ? 'ready' : 'empty', items: rows },
        { 'Cache-Control': 'no-store' },
      );
    } catch (error) {
      console.error('Idol ranking load failed:', error.code || 'NO_CODE');
      sendJson(response, 503, { status: 'unavailable', items: [] });
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/robots.txt') {
    const siteUrl = (process.env.APP_URL || `https://${request.headers.host || 'localhost'}`).replace(/\/$/, '');
    const body = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /favorites\nDisallow: /corrections\nDisallow: /verify-email\nSitemap: ${siteUrl}/sitemap.xml\n`;
    response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    response.end(body);
    return;
  }

  if (request.method === 'GET' && url.pathname === '/sitemap.xml') {
    try {
      const siteUrl = (process.env.APP_URL || `https://${request.headers.host || 'localhost'}`).replace(/\/$/, '');
      const [groups, idols] = await Promise.all([
        pool.query('SELECT id FROM music_groups WHERE deleted_at IS NULL ORDER BY id'),
        pool.query('SELECT id FROM idols WHERE deleted_at IS NULL ORDER BY id'),
      ]);
      const paths = ['/', '/groups', '/idols', '/agencies', '/news',
        ...groups.rows.map(({ id }) => `/groups/${id}`),
        ...idols.rows.map(({ id }) => `/idols/${id}`)];
      const entries = paths.map((path) => `  <url><loc>${siteUrl}${path}</loc></url>`).join('\n');
      const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
      response.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      response.end(body);
    } catch (error) {
      console.error('Sitemap generation failed:', error.message);
      response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Sitemap temporarily unavailable');
    }
    return;
  }

  if (request.method === 'GET' && routes.has(url.pathname)) {
    try {
      const { rows } = await pool.query(routes.get(url.pathname));
      sendJson(response, 200, rows);
    } catch {
      sendJson(response, 503, { error: 'Database is unavailable' });
    }
    return;
  }

  if (await serveFrontend(request, response, url)) return;

  sendJson(response, 404, { error: 'Not found' });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`IDOLVERSE server listening on port ${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
}
