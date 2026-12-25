BEGIN;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS bathrooms smallint CHECK (bathrooms >= 0);
ALTER TABLE properties ADD COLUMN IF NOT EXISTS amenities text[] NOT NULL DEFAULT '{}';
ALTER TABLE properties ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE properties ADD COLUMN IF NOT EXISTS submitted_at timestamptz;
CREATE INDEX IF NOT EXISTS properties_owner_idx ON properties(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS properties_pending_idx ON properties(created_at) WHERE status='pending_review';
COMMIT;
