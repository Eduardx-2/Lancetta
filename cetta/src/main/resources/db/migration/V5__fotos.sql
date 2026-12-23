-- Lancetta · V5 · Fotos (solo foto; foto_embedding va en V10 con pgvector)
-- Fuente: unificado/foto.md.
-- subido_por queda sin FK hasta que exista la tabla de usuarios (99-pendientes, punto 2).

create table foto (
    id                      uuid        not null default gen_random_uuid(),
    referencia_id           bigint,
    origen                  text        not null,
    vista                   text        not null,
    storage_key             text        not null,
    sha256                  bytea       not null,
    ancho                   int         not null,
    alto                    int         not null,
    licencia                text,
    fuente_id               bigint,
    subido_por              bigint,
    consentimiento_entrenar boolean     not null default false,
    consentimiento_en       timestamptz,
    creado_en               timestamptz not null default now(),
    constraint pk_foto primary key (id),
    constraint uq_foto_storage_key unique (storage_key),
    constraint uq_foto_sha256 unique (sha256),
    constraint ck_foto_origen check (origen in ('catalogo', 'usuario')),
    constraint ck_foto_vista check (vista in ('esfera', 'tapa', 'lateral', 'movimiento')),
    constraint ck_foto_licencia check (origen = 'usuario' or licencia is not null),
    constraint ck_foto_consentimiento check (consentimiento_entrenar = (consentimiento_en is not null)),
    constraint fk_foto_referencia foreign key (referencia_id) references referencia (id) on delete set null,
    constraint fk_foto_fuente     foreign key (fuente_id)     references fuente (id)     on delete restrict
);
create index ix_foto_referencia on foto (referencia_id);
create index ix_foto_origen_consentimiento on foto (origen) where consentimiento_entrenar;
create index ix_foto_fuente on foto (fuente_id);
