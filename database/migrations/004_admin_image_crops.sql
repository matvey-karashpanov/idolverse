ALTER TABLE music_groups
  ADD COLUMN group_photo_position_x numeric,
  ADD COLUMN group_photo_position_y numeric,
  ADD COLUMN group_photo_scale numeric,
  ADD COLUMN group_card_photo_position_x numeric,
  ADD COLUMN group_card_photo_position_y numeric,
  ADD COLUMN group_card_photo_scale numeric;

ALTER TABLE news
  ADD COLUMN image_position_x numeric,
  ADD COLUMN image_position_y numeric,
  ADD COLUMN image_scale numeric;
