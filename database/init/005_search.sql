CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE FUNCTION loka_unaccent(text) RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$ SELECT public.unaccent('public.unaccent', $1) $$;
ALTER TABLE properties ADD COLUMN search_document tsvector GENERATED ALWAYS AS (
 to_tsvector('french'::regconfig,loka_unaccent(coalesce(title,'')||' '||coalesce(description,'')||' '||coalesce(commune,'')||' '||coalesce(neighborhood,'')||' '||coalesce(landmark,'')))
) STORED;
CREATE INDEX properties_search_text_idx ON properties USING gin(search_document) WHERE status='published';
CREATE INDEX properties_search_price_idx ON properties(price_xof,id) WHERE status='published';
CREATE INDEX properties_search_date_idx ON properties(created_at DESC,id DESC) WHERE status='published';
