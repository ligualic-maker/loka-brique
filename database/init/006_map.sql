BEGIN;
-- Public map point is separate from the private location. Existing listings remain off-map.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS map_location geography(Point,4326);
CREATE INDEX IF NOT EXISTS properties_public_map_idx ON properties USING gist(map_location)
 WHERE status='published' AND map_location IS NOT NULL;
COMMIT;
