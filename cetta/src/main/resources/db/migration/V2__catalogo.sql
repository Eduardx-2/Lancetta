-- Lancetta · V2 · Catálogo de movimientos
-- Fuente: unificado/ marca, familia, fuente, calibre, conjunto, pieza, conjunto_pieza, medida_conjunto.

create table marca (
    id          bigint generated always as identity,
    slug        text        not null,
    nombre      text        not null,
    pais        text,
    creado_en   timestamptz not null default now(),
    constraint pk_marca primary key (id),
    constraint uq_marca_slug unique (slug)
);

create table familia (
    id          bigint generated always as identity,
    slug        text not null,
    nombre      text not null,
    descripcion text,
    constraint pk_familia primary key (id),
    constraint uq_familia_slug unique (slug)
);

create table fuente (
    id             bigint generated always as identity,
    tipo           text not null,
    titulo         text not null,
    url            text,
    archivo_sha256 char(64),
    licencia       text,
    consultada_en  date,
    constraint pk_fuente primary key (id),
    constraint ck_fuente_tipo check (tipo in ('manual_tecnico', 'ficha_fabricante', 'web', 'pdf_importado', 'propia'))
);
create unique index uq_fuente_archivo_sha256 on fuente (archivo_sha256) where archivo_sha256 is not null;

create table calibre (
    id             bigint generated always as identity,
    marca_id       bigint       not null,
    familia_id     bigint,
    codigo         text         not null,
    slug           text         not null,
    tipo           text         not null,
    diametro_mm    numeric(6,2),
    alto_mm        numeric(6,2),
    rubies         smallint,
    frecuencia_vph integer,
    reserva_h      smallint,
    fuente_id      bigint,
    creado_en      timestamptz  not null default now(),
    constraint pk_calibre primary key (id),
    constraint uq_calibre_slug unique (slug),
    constraint uq_calibre_marca_codigo unique (marca_id, codigo),
    constraint ck_calibre_tipo check (tipo in ('automatico', 'manual', 'cuarzo')),
    constraint fk_calibre_marca   foreign key (marca_id)   references marca (id)   on delete restrict,
    constraint fk_calibre_familia foreign key (familia_id) references familia (id) on delete restrict,
    constraint fk_calibre_fuente  foreign key (fuente_id)  references fuente (id)  on delete restrict
);
create index ix_calibre_familia on calibre (familia_id);
create index ix_calibre_codigo_trgm on calibre using gin (codigo gin_trgm_ops);

create table conjunto (
    id            bigint generated always as identity,
    slug          text     not null,
    nombre_es     text     not null,
    orden_default smallint not null default 0,
    constraint pk_conjunto primary key (id),
    constraint uq_conjunto_slug unique (slug)
);

create table pieza (
    id                 bigint generated always as identity,
    marca_id           bigint not null,
    codigo             text   not null,
    codigo_normalizado text   generated always as (upper(regexp_replace(codigo, '[^A-Za-z0-9]', '', 'g'))) stored,
    nombre             text   not null,
    descripcion        text,
    fuente_id          bigint,
    creado_en          timestamptz not null default now(),
    constraint pk_pieza primary key (id),
    constraint uq_pieza_marca_codigo_normalizado unique (marca_id, codigo_normalizado),
    constraint fk_pieza_marca  foreign key (marca_id)  references marca (id)  on delete restrict,
    constraint fk_pieza_fuente foreign key (fuente_id) references fuente (id) on delete restrict
);
create index ix_pieza_codigo_normalizado_trgm on pieza using gin (codigo_normalizado gin_trgm_ops);

create table conjunto_pieza (
    calibre_id  bigint   not null,
    conjunto_id bigint   not null,
    pieza_id    bigint   not null,
    cantidad    smallint not null default 1,
    nota        text,
    constraint pk_conjunto_pieza primary key (calibre_id, conjunto_id, pieza_id),
    constraint ck_conjunto_pieza_cantidad check (cantidad > 0),
    constraint fk_conjunto_pieza_calibre  foreign key (calibre_id)  references calibre (id)  on delete restrict,
    constraint fk_conjunto_pieza_conjunto foreign key (conjunto_id) references conjunto (id) on delete restrict,
    constraint fk_conjunto_pieza_pieza    foreign key (pieza_id)    references pieza (id)    on delete restrict
);
create index ix_conjunto_pieza_pieza on conjunto_pieza (pieza_id);

create table medida_conjunto (
    calibre_id     bigint       not null,
    conjunto_id    bigint       not null,
    diametro_mm    numeric(6,2),
    espesor_mm     numeric(6,2),
    pos_x_mm       numeric(6,2) not null default 0,
    pos_z_mm       numeric(6,2) not null default 0,
    base_y_mm      numeric(6,2) not null default 0,
    despiece_mm    numeric(6,2) not null default 0,
    orden          smallint     not null,
    solo_en        text[],
    fuente_id      bigint,
    actualizado_en timestamptz  not null default now(),
    constraint pk_medida_conjunto primary key (calibre_id, conjunto_id),
    constraint ck_medida_conjunto_despiece check (despiece_mm >= 0),
    constraint ck_medida_conjunto_solo_en check (solo_en is null or cardinality(solo_en) > 0),
    constraint fk_medida_conjunto_calibre  foreign key (calibre_id)  references calibre (id)  on delete restrict,
    constraint fk_medida_conjunto_conjunto foreign key (conjunto_id) references conjunto (id) on delete restrict,
    constraint fk_medida_conjunto_fuente   foreign key (fuente_id)   references fuente (id)   on delete restrict
);
