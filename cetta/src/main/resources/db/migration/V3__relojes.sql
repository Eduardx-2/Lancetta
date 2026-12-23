-- Lancetta · V3 · Relojes
-- Fuente: unificado/ referencia, referencia_alias, referencia_calibre, funcion, referencia_funcion, regla_serial, marca (trigger).
-- El tsv lo mantienen triggers en la base (no la app ni el outbox).

create table referencia (
    id             bigint generated always as identity,
    marca_id       bigint       not null,
    codigo         text         not null,
    codigo_norm    text         not null,   -- lo calcula la app (reglas por marca); no es columna generada
    nombre         text,
    diametro_mm    numeric(4,1),
    material_caja  text,
    color_esfera   text,
    bisel          text,
    movimiento     text,
    anio_desde     smallint,
    anio_hasta     smallint,
    fuente_id      bigint,
    tsv            tsvector     not null,   -- lo llena trg_referencia_tsv
    creado_en      timestamptz  not null default now(),
    actualizado_en timestamptz  not null default now(),
    constraint pk_referencia primary key (id),
    constraint uq_referencia_marca_codigo_norm unique (marca_id, codigo_norm),
    constraint ck_referencia_movimiento check (movimiento in ('automatico', 'manual', 'cuarzo', 'solar', 'kinetic')),
    constraint ck_referencia_anios check (anio_desde <= anio_hasta),
    constraint fk_referencia_marca  foreign key (marca_id)  references marca (id)  on delete restrict,
    constraint fk_referencia_fuente foreign key (fuente_id) references fuente (id) on delete restrict
);
create index ix_referencia_codigo_norm_trgm on referencia using gin (codigo_norm gin_trgm_ops);
create index ix_referencia_tsv on referencia using gin (tsv);
create index ix_referencia_color_diametro on referencia (color_esfera, diametro_mm);
create index ix_referencia_fuente on referencia (fuente_id);

create table referencia_alias (
    id            bigint generated always as identity,
    referencia_id bigint not null,
    alias         text   not null,
    tipo          text   not null,
    constraint pk_referencia_alias primary key (id),
    constraint uq_referencia_alias_referencia_alias unique (referencia_id, alias),
    constraint ck_referencia_alias_tipo check (tipo in ('apodo', 'codigo_mercado', 'variante_escritura')),
    constraint fk_referencia_alias_referencia foreign key (referencia_id) references referencia (id) on delete cascade
);
create index ix_referencia_alias_alias_trgm on referencia_alias using gin (alias gin_trgm_ops);

create table referencia_calibre (
    referencia_id bigint not null,
    calibre_id    bigint not null,
    anio_desde    smallint,
    anio_hasta    smallint,
    fuente_id     bigint not null,
    constraint pk_referencia_calibre primary key (referencia_id, calibre_id),
    constraint ck_referencia_calibre_anios check (anio_desde <= anio_hasta),
    constraint fk_referencia_calibre_referencia foreign key (referencia_id) references referencia (id) on delete cascade,
    constraint fk_referencia_calibre_calibre    foreign key (calibre_id)    references calibre (id)    on delete restrict,
    constraint fk_referencia_calibre_fuente     foreign key (fuente_id)     references fuente (id)     on delete restrict
);
create index ix_referencia_calibre_calibre on referencia_calibre (calibre_id);

create table funcion (
    slug   text not null,
    nombre text not null,
    constraint pk_funcion primary key (slug)
);

create table referencia_funcion (
    referencia_id bigint not null,
    funcion_slug  text   not null,
    constraint pk_referencia_funcion primary key (referencia_id, funcion_slug),
    constraint fk_referencia_funcion_referencia foreign key (referencia_id) references referencia (id) on delete cascade,
    constraint fk_referencia_funcion_funcion    foreign key (funcion_slug)  references funcion (slug)  on delete restrict
);
create index ix_referencia_funcion_funcion_referencia on referencia_funcion (funcion_slug, referencia_id);

create table regla_serial (
    id             bigint generated always as identity,
    marca_id       bigint   not null,
    patron         text     not null,   -- expresión regular sobre el serial
    decodificacion jsonb    not null,
    vigente_desde  smallint,
    vigente_hasta  smallint,
    prioridad      smallint not null default 0,
    fuente_id      bigint   not null,
    constraint pk_regla_serial primary key (id),
    constraint ck_regla_serial_vigencia check (vigente_desde <= vigente_hasta),
    constraint fk_regla_serial_marca  foreign key (marca_id)  references marca (id)  on delete restrict,
    constraint fk_regla_serial_fuente foreign key (fuente_id) references fuente (id) on delete restrict
);
create index ix_regla_serial_marca_prioridad on regla_serial (marca_id, prioridad desc);
create index ix_regla_serial_fuente on regla_serial (fuente_id);

-- ---------------------------------------------------------------------------
-- tsv de referencia: marca (A) + código y código normalizado (A) + nombre (B) + alias (B),
-- configuración 'simple' con f_unaccent. Una sola función arma el vector para que el
-- trigger BEFORE y refrescar_tsv() den exactamente lo mismo.
-- ---------------------------------------------------------------------------
create function calcular_tsv_referencia(p_id bigint, p_marca_id bigint, p_codigo text, p_codigo_norm text, p_nombre text)
returns tsvector
language sql stable
as $$
    select setweight(to_tsvector('simple', f_unaccent(coalesce((select m.nombre from marca m where m.id = p_marca_id), ''))), 'A')
        || setweight(to_tsvector('simple', f_unaccent(p_codigo || ' ' || p_codigo_norm)), 'A')
        || setweight(to_tsvector('simple', f_unaccent(coalesce(p_nombre, ''))), 'B')
        || setweight(to_tsvector('simple', f_unaccent(coalesce((select string_agg(a.alias, ' ') from referencia_alias a where a.referencia_id = p_id), ''))), 'B')
$$;

create function refrescar_tsv(p_referencia_id bigint) returns void
language sql
as $$
    update referencia r
       set tsv = calcular_tsv_referencia(r.id, r.marca_id, r.codigo, r.codigo_norm, r.nombre)
     where r.id = p_referencia_id
$$;

-- BEFORE INSERT OR UPDATE en referencia: recalcula NEW.tsv.
create function trg_referencia_tsv() returns trigger
language plpgsql
as $$
begin
    new.tsv := calcular_tsv_referencia(new.id, new.marca_id, new.codigo, new.codigo_norm, new.nombre);
    return new;
end
$$;

create trigger trg_referencia_tsv
    before insert or update of marca_id, nombre, codigo, codigo_norm on referencia
    for each row execute function trg_referencia_tsv();

-- AFTER INSERT OR UPDATE OR DELETE en referencia_alias: refresca el tsv de la referencia afectada.
create function trg_referencia_alias_tsv() returns trigger
language plpgsql
as $$
begin
    if tg_op in ('UPDATE', 'DELETE') then
        perform refrescar_tsv(old.referencia_id);
    end if;
    if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.referencia_id is distinct from old.referencia_id or new.alias is distinct from old.alias) then
        perform refrescar_tsv(new.referencia_id);
    end if;
    return null;
end
$$;

create trigger trg_referencia_alias_tsv
    after insert or update or delete on referencia_alias
    for each row execute function trg_referencia_alias_tsv();

-- AFTER UPDATE OF nombre en marca: refresca el tsv de todas las referencias de esa marca.
create function trg_marca_tsv() returns trigger
language plpgsql
as $$
begin
    if new.nombre is distinct from old.nombre then
        perform refrescar_tsv(r.id) from referencia r where r.marca_id = new.id;
    end if;
    return null;
end
$$;

create trigger trg_marca_tsv
    after update of nombre on marca
    for each row execute function trg_marca_tsv();
