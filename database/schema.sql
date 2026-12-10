-- IDOLVERSE relational schema (PostgreSQL)
-- IDs are application-generated text identifiers for easy migration from the MVP.
CREATE TABLE agencies (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  country text,
  website text,
  description text,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE idols (
  id text PRIMARY KEY,
  name text NOT NULL,
  native_name text,
  direction text NOT NULL CHECK (direction IN ('K-POP','C-POP','J-POP')),
  birthday text,
  country text,
  bio text,
  debut text,
  status text NOT NULL DEFAULT 'active',
  photo_url text,
  youtube_url text,
  instagram_url text,
  tiktok_url text,
  catalog_photo_url text,
  photo_position_x numeric,
  photo_position_y numeric,
  photo_scale numeric,
  catalog_photo_position_x numeric,
  catalog_photo_position_y numeric,
  catalog_photo_scale numeric,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idols_name_idx ON idols (lower(name));

CREATE TABLE music_groups (
  id text PRIMARY KEY,
  name text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('K-POP','C-POP','J-POP')),
  country text,
  debut text,
  status text NOT NULL DEFAULT 'active',
  description text,
  group_photo_url text,
  youtube_url text,
  instagram_url text,
  tiktok_url text,
  group_photo_position_x numeric,
  group_photo_position_y numeric,
  group_photo_scale numeric,
  group_card_photo_url text,
  group_card_photo_position_x numeric,
  group_card_photo_position_y numeric,
  group_card_photo_scale numeric,
  member_names jsonb,
  milestones jsonb,
  group_gallery jsonb,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX music_groups_name_idx ON music_groups (lower(name));

CREATE TABLE group_memberships (
  id text PRIMARY KEY,
  group_id text NOT NULL REFERENCES music_groups(id),
  idol_id text NOT NULL REFERENCES idols(id),
  role text,
  start_date date,
  end_date date,
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  UNIQUE (group_id, idol_id, start_date)
);
CREATE INDEX group_memberships_idol_idx ON group_memberships (idol_id, end_date);
CREATE INDEX group_memberships_group_idx ON group_memberships (group_id, end_date);

CREATE TABLE idol_agencies (
  id text PRIMARY KEY,
  idol_id text NOT NULL REFERENCES idols(id),
  agency_id text NOT NULL REFERENCES agencies(id),
  relationship_type text NOT NULL DEFAULT 'management',
  context text,
  start_date date,
  end_date date,
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  UNIQUE (idol_id, agency_id, start_date)
);
CREATE INDEX idol_agencies_agency_idx ON idol_agencies (agency_id, end_date);
CREATE TABLE group_agencies (
  id text PRIMARY KEY,
  group_id text NOT NULL REFERENCES music_groups(id),
  agency_id text NOT NULL REFERENCES agencies(id),
  relationship_type text NOT NULL DEFAULT 'management',
  start_date date,
  end_date date,
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  UNIQUE (group_id, agency_id, start_date)
);
CREATE INDEX group_agencies_agency_idx ON group_agencies (agency_id, end_date);

CREATE TABLE albums (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text,
  release_date date,
  release_year text,
  album_type text NOT NULL DEFAULT 'unknown',
  cover_image_url text,
  source_url text,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX albums_release_date_idx ON albums (release_date DESC);
CREATE TABLE album_groups (
  id text PRIMARY KEY,
  album_id text NOT NULL REFERENCES albums(id),
  group_id text NOT NULL REFERENCES music_groups(id),
  relationship_type text NOT NULL DEFAULT 'group_release',
  UNIQUE (album_id, group_id)
);
CREATE TABLE album_credits (
  id text PRIMARY KEY,
  album_id text NOT NULL REFERENCES albums(id),
  idol_id text NOT NULL REFERENCES idols(id),
  credit_role text NOT NULL,
  UNIQUE (album_id, idol_id, credit_role)
);
CREATE TABLE tracks (
  id text PRIMARY KEY,
  album_id text NOT NULL REFERENCES albums(id),
  title text NOT NULL,
  track_number integer NOT NULL CHECK (track_number > 0),
  duration text,
  UNIQUE (album_id, track_number)
);
CREATE TABLE track_credits (
  id text PRIMARY KEY,
  track_id text NOT NULL REFERENCES tracks(id),
  idol_id text NOT NULL REFERENCES idols(id),
  credit_role text NOT NULL,
  UNIQUE (track_id, idol_id, credit_role)
);

CREATE TABLE news (
  id text PRIMARY KEY,
  title text NOT NULL,
  category text,
  summary text,
  content text,
  display_date text,
  published_at timestamptz,
  image_url text,
  image_position_x numeric,
  image_position_y numeric,
  image_scale numeric,
  source_url text,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX news_published_at_idx ON news (published_at DESC);
CREATE TABLE news_groups (
  id text PRIMARY KEY,
  news_id text NOT NULL REFERENCES news(id),
  group_id text NOT NULL REFERENCES music_groups(id),
  relationship_type text NOT NULL DEFAULT 'main_subject',
  UNIQUE (news_id, group_id)
);
CREATE TABLE news_idols (
  id text PRIMARY KEY,
  news_id text NOT NULL REFERENCES news(id),
  idol_id text NOT NULL REFERENCES idols(id),
  relationship_type text NOT NULL DEFAULT 'main_subject',
  UNIQUE (news_id, idol_id)
);
CREATE TABLE news_agencies (
  id text PRIMARY KEY,
  news_id text NOT NULL REFERENCES news(id) ON DELETE CASCADE,
  agency_id text NOT NULL REFERENCES agencies(id) ON DELETE RESTRICT,
  relationship_type text NOT NULL DEFAULT 'main_subject',
  UNIQUE (news_id, agency_id)
);
CREATE TABLE news_albums (
  id text PRIMARY KEY,
  news_id text NOT NULL REFERENCES news(id) ON DELETE CASCADE,
  album_id text NOT NULL REFERENCES albums(id) ON DELETE RESTRICT,
  relationship_type text NOT NULL DEFAULT 'main_subject',
  UNIQUE (news_id, album_id)
);

-- Passwords are stored only as secure server-generated hashes, never as plaintext.
CREATE TABLE users (
  id text PRIMARY KEY,
  email text NOT NULL,
  password_hash text,
  google_sub text UNIQUE,
  display_name text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  email_verified_at timestamptz,
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email));

CREATE TABLE email_verification_tokens (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_verification_user_idx ON email_verification_tokens (user_id, created_at DESC);

CREATE TABLE auth_sessions (
  token_hash text PRIMARY KEY,
  user_id text REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'admin')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions (expires_at);

-- Separate favorite tables retain real foreign keys to each target type.
CREATE TABLE user_favorite_idols (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idol_id text NOT NULL REFERENCES idols(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, idol_id)
);
CREATE TABLE user_favorite_groups (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  group_id text NOT NULL REFERENCES music_groups(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, group_id)
);
CREATE TABLE user_favorite_agencies (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  agency_id text NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, agency_id)
);

-- In-site notification preferences are always available. External channels are optional.
CREATE TABLE user_notification_preferences (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  in_site_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT false,
  telegram_enabled boolean NOT NULL DEFAULT false,
  telegram_chat_id text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT telegram_enabled OR telegram_chat_id IS NOT NULL)
);

-- One event can target any catalog type; entity references are validated by the API
-- because PostgreSQL cannot express a foreign key to one of several target tables.
CREATE TABLE catalog_events (
  id text PRIMARY KEY,
  event_type text NOT NULL CHECK (event_type IN ('created', 'updated', 'news_published')),
  target_type text NOT NULL CHECK (target_type IN ('idol', 'group', 'agency', 'album', 'news')),
  target_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX catalog_events_target_idx ON catalog_events (target_type, target_id, created_at DESC);

CREATE TABLE user_notifications (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id text NOT NULL REFERENCES catalog_events(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  UNIQUE (user_id, event_id)
);
CREATE INDEX user_notifications_inbox_idx ON user_notifications (user_id, created_at DESC);

-- User-submitted corrections/feedback are distinct from public news content.
CREATE TABLE user_submissions (
  id text PRIMARY KEY,
  user_id text REFERENCES users(id) ON DELETE SET NULL,
  name text,
  email text,
  target_label text,
  target_type text CHECK (target_type IN ('idol', 'group', 'agency', 'album', 'news')),
  target_id text,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_submissions_status_idx ON user_submissions (status, created_at DESC);

-- Images themselves live in object/file storage, not as binary blobs in PostgreSQL.
CREATE TABLE media_assets (
  id text PRIMARY KEY,
  url text NOT NULL,
  mime_type text,
  width integer,
  height integer,
  alt_text text,
  created_at timestamptz NOT NULL DEFAULT now()
);
