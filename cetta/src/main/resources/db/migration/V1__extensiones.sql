-- Lancetta · V1 · Extensiones
-- Fuente: unificado/00-indice.md (sección Extensiones).
-- pgvector NO va acá: está aislado en V10.

create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- unaccent() no es immutable; este envoltorio sí lo es, y se puede usar en índices y en el tsv.
create function f_unaccent(text) returns text
language sql immutable parallel safe strict
as $$ select public.unaccent('public.unaccent'::regdictionary, $1) $$;
