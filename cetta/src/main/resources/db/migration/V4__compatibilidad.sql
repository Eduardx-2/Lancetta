-- Lancetta · V4 · Compatibilidad
-- Fuente: unificado/ compatibilidad_calibre, compatibilidad_pieza.
-- Ningún nivel afirma que dos calibres sean iguales: el máximo es 'mayoria_piezas'.

create table compatibilidad_calibre (
    calibre_a_id  bigint not null,
    calibre_b_id  bigint not null,
    nivel         text   not null,
    nota          text   not null,
    fuente_id     bigint not null,
    verificado_en timestamptz,
    constraint pk_compatibilidad_calibre primary key (calibre_a_id, calibre_b_id),
    constraint ck_compatibilidad_calibre_orden check (calibre_a_id < calibre_b_id),
    constraint ck_compatibilidad_calibre_nivel check (nivel in ('mayoria_piezas', 'parcial', 'misma_familia', 'solo_dimensiones')),
    constraint fk_compatibilidad_calibre_a      foreign key (calibre_a_id) references calibre (id) on delete restrict,
    constraint fk_compatibilidad_calibre_b      foreign key (calibre_b_id) references calibre (id) on delete restrict,
    constraint fk_compatibilidad_calibre_fuente foreign key (fuente_id)    references fuente (id)  on delete restrict
);
create index ix_compatibilidad_calibre_b on compatibilidad_calibre (calibre_b_id);
create index ix_compatibilidad_calibre_fuente on compatibilidad_calibre (fuente_id);

create table compatibilidad_pieza (
    pieza_id   bigint not null,
    calibre_id bigint not null,
    estado     text   not null,
    fuente_id  bigint not null,
    nota       text,
    constraint pk_compatibilidad_pieza primary key (pieza_id, calibre_id),
    constraint ck_compatibilidad_pieza_estado check (estado in ('verificado', 'documentado', 'reportado', 'incompatible')),
    constraint fk_compatibilidad_pieza_pieza   foreign key (pieza_id)   references pieza (id)   on delete restrict,
    constraint fk_compatibilidad_pieza_calibre foreign key (calibre_id) references calibre (id) on delete restrict,
    constraint fk_compatibilidad_pieza_fuente  foreign key (fuente_id)  references fuente (id)  on delete restrict
);
create index ix_compatibilidad_pieza_calibre on compatibilidad_pieza (calibre_id);
create index ix_compatibilidad_pieza_fuente on compatibilidad_pieza (fuente_id);
