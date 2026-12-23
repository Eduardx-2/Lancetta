-- Lancetta · V9 · Outbox
-- Fuente: unificado/outbox.md. Sin FK: el agregado se referencia por tipo e id (texto, admite bigint y uuid).

create table outbox (
    id           bigint generated always as identity,
    agregado     text        not null,
    agregado_id  text        not null,
    evento       text        not null,
    payload      jsonb       not null default '{}',
    creado_en    timestamptz not null default now(),
    publicado_en timestamptz,
    intentos     smallint    not null default 0,
    constraint pk_outbox primary key (id),
    constraint ck_outbox_evento check (evento in ('modelo_regenerar', 'datos_cambiados', 'pdf_importado'))
);
create index ix_outbox_pendiente on outbox (id) where publicado_en is null;
