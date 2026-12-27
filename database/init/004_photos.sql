CREATE TABLE IF NOT EXISTS property_photos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), property_id uuid NOT NULL REFERENCES properties(id),
 position smallint NOT NULL CHECK(position BETWEEN 0 AND 7), storage_key text NOT NULL UNIQUE,
 width integer NOT NULL CHECK(width>0), height integer NOT NULL CHECK(height>0), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(property_id,position));
