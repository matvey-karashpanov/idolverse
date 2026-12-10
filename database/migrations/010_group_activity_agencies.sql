ALTER TABLE idol_agencies ADD COLUMN IF NOT EXISTS context text;

UPDATE idol_agencies ia
SET relationship_type = 'group_activity', context = 'Групповая деятельность BLACKPINK'
FROM idols i, agencies a
WHERE ia.idol_id = i.id
  AND ia.agency_id = a.id
  AND i.id IN ('lisa', 'jennie')
  AND a.id = 'agency:yg-entertainment'
  AND ia.end_date IS NULL;

INSERT INTO idol_agencies (id, idol_id, agency_id, relationship_type, context)
SELECT 'idol-agency:lisa:agency:yg-entertainment:group_activity', 'lisa', 'agency:yg-entertainment', 'group_activity', 'Групповая деятельность BLACKPINK'
WHERE EXISTS (SELECT 1 FROM idols WHERE id = 'lisa' AND deleted_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM idol_agencies WHERE idol_id = 'lisa' AND agency_id = 'agency:yg-entertainment' AND relationship_type = 'group_activity' AND end_date IS NULL);

INSERT INTO idol_agencies (id, idol_id, agency_id, relationship_type, context)
SELECT 'idol-agency:jennie:agency:yg-entertainment:group_activity', 'jennie', 'agency:yg-entertainment', 'group_activity', 'Групповая деятельность BLACKPINK'
WHERE EXISTS (SELECT 1 FROM idols WHERE id = 'jennie' AND deleted_at IS NULL)
  AND NOT EXISTS (SELECT 1 FROM idol_agencies WHERE idol_id = 'jennie' AND agency_id = 'agency:yg-entertainment' AND relationship_type = 'group_activity' AND end_date IS NULL);
