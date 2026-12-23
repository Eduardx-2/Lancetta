-- Lancetta · V10 · pgvector (aislado)
-- Fuente: unificado/foto_embedding.md. Requiere una imagen con pgvector (p. ej. pgvector/pgvector:pg17).
-- V1–V9 no dependen de esta migración.

create extension if not exists vector;

create table foto_embedding (
    foto_id   uuid        not null,
    modelo    text        not null,   -- p. ej. 'dinov2-small@v1'
    embedding vector      not null,   -- sin dimensión fija; la fija dim
    dim       smallint    not null,
    creado_en timestamptz not null default now(),
    constraint pk_foto_embedding primary key (foto_id, modelo),
    constraint ck_foto_embedding_dim check (vector_dims(embedding) = dim),
    constraint fk_foto_embedding_foto foreign key (foto_id) references foto (id) on delete cascade
);

-- Un HNSW parcial por modelo, sobre la expresión casteada. Cada modelo nuevo suma el suyo en otra migración.
-- La consulta debe usar el mismo cast y el mismo WHERE:
--   ... where modelo = 'dinov2-small@v1' order by embedding::vector(384) <=> $1 limit 5
create index ix_foto_embedding_dinov2_small_v1_hnsw
    on foto_embedding using hnsw ((embedding::vector(384)) vector_cosine_ops)
    where modelo = 'dinov2-small@v1';
