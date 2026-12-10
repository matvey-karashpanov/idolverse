INSERT INTO agencies (id, name, deleted_at)
VALUES
  ('agency:label-v', 'Label V', NULL),
  ('agency:sm-entertainment', 'SM Entertainment', NULL),
  ('agency:yuehua-entertainment', 'Yuehua Entertainment', NULL),
  ('agency:tvb', 'TVB', NULL)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name, deleted_at = NULL, updated_at = now();

INSERT INTO group_agencies (id, group_id, agency_id, relationship_type)
SELECT 'group-agency:wayv:agency:label-v', 'wayv', 'agency:label-v', 'management'
WHERE EXISTS (SELECT 1 FROM music_groups WHERE id = 'wayv' AND deleted_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM group_agencies WHERE group_id = 'wayv' AND agency_id = 'agency:label-v' AND end_date IS NULL);

INSERT INTO group_agencies (id, group_id, agency_id, relationship_type)
SELECT 'group-agency:wayv:agency:sm-entertainment', 'wayv', 'agency:sm-entertainment', 'management'
WHERE EXISTS (SELECT 1 FROM music_groups WHERE id = 'wayv' AND deleted_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM group_agencies WHERE group_id = 'wayv' AND agency_id = 'agency:sm-entertainment' AND end_date IS NULL);

INSERT INTO group_agencies (id, group_id, agency_id, relationship_type)
SELECT 'group-agency:loong9:agency:tvb', 'loong9', 'agency:tvb', 'management'
WHERE EXISTS (SELECT 1 FROM music_groups WHERE id = 'loong9' AND deleted_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM group_agencies WHERE group_id = 'loong9' AND agency_id = 'agency:tvb' AND end_date IS NULL);

INSERT INTO group_agencies (id, group_id, agency_id, relationship_type)
SELECT 'group-agency:loong9:agency:yuehua-entertainment', 'loong9', 'agency:yuehua-entertainment', 'management'
WHERE EXISTS (SELECT 1 FROM music_groups WHERE id = 'loong9' AND deleted_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM group_agencies WHERE group_id = 'loong9' AND agency_id = 'agency:yuehua-entertainment' AND end_date IS NULL);

DELETE FROM group_agencies
WHERE (group_id = 'wayv' AND agency_id = 'agency:label-v-sm-entertainment')
   OR (group_id = 'loong9' AND agency_id = 'agency:yuehua-entertainment-tvb');

UPDATE agencies
SET deleted_at = COALESCE(deleted_at, now()), updated_at = now()
WHERE id IN ('agency:label-v-sm-entertainment', 'agency:yuehua-entertainment-tvb')
  AND NOT EXISTS (SELECT 1 FROM group_agencies WHERE agency_id = agencies.id)
  AND NOT EXISTS (SELECT 1 FROM idol_agencies WHERE agency_id = agencies.id)
  AND NOT EXISTS (SELECT 1 FROM news_agencies WHERE agency_id = agencies.id);
