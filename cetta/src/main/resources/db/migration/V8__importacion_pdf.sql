-- Lancetta · V8 · Importación de PDF
-- Fuente: unificado/ importacion_pdf, staging_pieza.
-- Flujo: staging → revisión → catálogo. Nada pasa a pieza sin aprobación.

create table importacion_pdf (
    id             bigint generated always as identity,
    fuente_id      bigint      not null,
    archivo_sha256 char(64)    not null,
    estado         text        not null default 'subido',
    paginas        smallint,
    revisado_por   text,
    revisado_en    timestamptz,
    creado_en      timestamptz not null default now(),
    constraint pk_importacion_pdf primary key (id),
    constraint uq_importacion_pdf_archivo_sha256 unique (archivo_sha256),
    constraint ck_importacion_pdf_estado check (estado in ('subido', 'extraido', 'en_revision', 'aprobado', 'rechazado')),
    constraint fk_importacion_pdf_fuente foreign key (fuente_id) references fuente (id) on delete restrict
);
create index ix_importacion_pdf_estado on importacion_pdf (estado);

create table staging_pieza (
    id             bigint generated always as identity,
    importacion_id bigint       not null,
    pagina         smallint     not null,
    calibre_texto  text         not null,
    conjunto_texto text,
    pieza_codigo   text         not null,
    pieza_nombre   text,
    cantidad       text,                   -- texto: lo extraído, sin convertir (99-pendientes, punto 5)
    confianza      numeric(3,2) not null,
    estado         text         not null default 'pendiente',
    pieza_id       bigint,
    crudo          jsonb        not null,
    constraint pk_staging_pieza primary key (id),
    constraint ck_staging_pieza_confianza check (confianza between 0 and 1),
    constraint ck_staging_pieza_estado check (estado in ('pendiente', 'aprobado', 'corregido', 'descartado')),
    constraint ck_staging_pieza_pieza_aprobada check (pieza_id is null or estado in ('aprobado', 'corregido')),
    constraint fk_staging_pieza_importacion foreign key (importacion_id) references importacion_pdf (id) on delete cascade,
    constraint fk_staging_pieza_pieza       foreign key (pieza_id)       references pieza (id)           on delete restrict
);
create index ix_staging_pieza_importacion_estado on staging_pieza (importacion_id, estado);
create index ix_staging_pieza_pieza_codigo on staging_pieza (pieza_codigo);
create index ix_staging_pieza_pieza on staging_pieza (pieza_id);
