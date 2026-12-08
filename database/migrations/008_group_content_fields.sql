ALTER TABLE music_groups
  ADD COLUMN IF NOT EXISTS member_names jsonb,
  ADD COLUMN IF NOT EXISTS milestones jsonb,
  ADD COLUMN IF NOT EXISTS group_gallery jsonb;
