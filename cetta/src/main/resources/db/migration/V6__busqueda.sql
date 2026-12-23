-- Lancetta · V6 · Búsqueda
-- Fuente: unificado/ busqueda, confirmacion.
-- Sin datos del usuario: ni IP, ni sesión, ni serial.

create table busqueda (
    id         uuid        not null default gen_random_uuid(),
    consulta   text,
    filtros    jsonb       not null default '{}',
    foto_id    uuid,
    resultados bigint[]    not null default '{}',   -- ids de referencia, en el orden mostrado
    creado_en  timestamptz not null default now(),
    constraint pk_busqueda primary key (id),
    constraint fk_busqueda_foto foreign key (foto_id) references foto (id) on delete set null
);
create index ix_busqueda_creado_en_brin on busqueda using brin (creado_en);
create index ix_busqueda_foto on busqueda (foto_id);

create table confirmacion (
    busqueda_id   uuid        not null,
    referencia_id bigint      not null,
    posicion      smallint    not null,
    tipo          text        not null,
    creado_en     timestamptz not null default now(),
    constraint pk_confirmacion primary key (busqueda_id, referencia_id),
    constraint ck_confirmacion_posicion check (posicion >= 1),
    constraint ck_confirmacion_tipo check (tipo in ('clic', 'confirmada')),
    constraint fk_confirmacion_busqueda   foreign key (busqueda_id)   references busqueda (id)   on delete cascade,
    constraint fk_confirmacion_referencia foreign key (referencia_id) references referencia (id) on delete restrict
);
create index ix_confirmacion_referencia_confirmada on confirmacion (referencia_id) where tipo = 'confirmada';
