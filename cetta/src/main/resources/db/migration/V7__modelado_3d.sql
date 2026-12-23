-- Lancetta · V7 · Modelado 3D
-- Fuente: unificado/ modelo_3d, calibre_modelo, cola_modelado.
-- Los CHECK repiten el presupuesto del contrato: 50 000 tris y 400 KB.

create table modelo_3d (
    id           bigint generated always as identity,
    familia_id   bigint not null,
    archivo      text   not null,
    version_hash char(64),
    tris         integer,
    bytes        integer,
    licencia     text   not null,
    fuente_id    bigint,
    estado       text   not null default 'pendiente',
    generado_en  timestamptz,
    constraint pk_modelo_3d primary key (id),
    constraint uq_modelo_3d_familia unique (familia_id),
    constraint ck_modelo_3d_tris check (tris <= 50000),
    constraint ck_modelo_3d_bytes check (bytes <= 409600),
    constraint ck_modelo_3d_estado check (estado in ('pendiente', 'generando', 'listo', 'error')),
    constraint fk_modelo_3d_familia foreign key (familia_id) references familia (id) on delete restrict,
    constraint fk_modelo_3d_fuente  foreign key (fuente_id)  references fuente (id)  on delete restrict
);
create index ix_modelo_3d_estado on modelo_3d (estado);

create table calibre_modelo (
    calibre_id bigint not null,
    modelo_id  bigint not null,
    relacion   text   not null,
    nota       text,
    constraint pk_calibre_modelo primary key (calibre_id),
    constraint ck_calibre_modelo_relacion check (relacion in ('referencia_directa', 'derivado', 'referencia_familia')),
    constraint fk_calibre_modelo_calibre foreign key (calibre_id) references calibre (id)   on delete restrict,
    constraint fk_calibre_modelo_modelo  foreign key (modelo_id)  references modelo_3d (id) on delete restrict
);
create index ix_calibre_modelo_modelo on calibre_modelo (modelo_id);

create table cola_modelado (
    id           bigint generated always as identity,
    modelo_id    bigint      not null,
    payload      jsonb       not null,
    version_hash char(64)    not null,
    estado       text        not null default 'pendiente',
    intentos     smallint    not null default 0,
    ultimo_error text,
    creado_en    timestamptz not null default now(),
    tomado_en    timestamptz,
    terminado_en timestamptz,
    constraint pk_cola_modelado primary key (id),
    constraint uq_cola_modelado_modelo_version unique (modelo_id, version_hash),
    constraint ck_cola_modelado_estado check (estado in ('pendiente', 'en_proceso', 'hecho', 'error')),
    constraint fk_cola_modelado_modelo foreign key (modelo_id) references modelo_3d (id) on delete restrict
);
create index ix_cola_modelado_pendiente on cola_modelado (creado_en) where estado = 'pendiente';
