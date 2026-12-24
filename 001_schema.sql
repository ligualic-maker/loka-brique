CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE user_role AS ENUM ('individual','agent','agency','developer','admin');
CREATE TYPE listing_status AS ENUM ('draft','pending_review','published','rented','sold','archived');
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 full_name text NOT NULL,
 phone text UNIQUE,
 email text UNIQUE,
 password_hash text,
 role user_role NOT NULL DEFAULT 'individual',
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (phone IS NOT NULL OR email IS NOT NULL)
);
CREATE TABLE properties (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES users(id),
 title text NOT NULL,
 description text,
 transaction_type text NOT NULL CHECK (transaction_type IN ('sale','rent')),
 property_type text NOT NULL CHECK (property_type IN ('studio','apartment','house','duplex','land','commercial')),
 price_xof bigint NOT NULL CHECK (price_xof >= 0),
 bedrooms smallint CHECK (bedrooms >= 0),
 area_m2 numeric(12,2) CHECK (area_m2 > 0),
 commune text NOT NULL,
 neighborhood text,
 landmark text,
 location geography(Point,4326),
 status listing_status NOT NULL DEFAULT 'draft',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX properties_location_idx ON properties USING gist(location);
CREATE INDEX properties_search_idx ON properties(commune,transaction_type,property_type,price_xof) WHERE status='published';
