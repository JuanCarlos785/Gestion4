-- Ejecuta este archivo en Supabase SQL Editor.
-- Aísla gastos e ingresos por usuario autenticado.

alter table public.gastos
add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.gastos
add column if not exists es_hormiga boolean not null default false;

create index if not exists gastos_user_id_idx
on public.gastos(user_id);

alter table public.gastos enable row level security;

drop policy if exists "Usuarios leen sus gastos" on public.gastos;
drop policy if exists "Usuarios insertan sus gastos" on public.gastos;
drop policy if exists "Usuarios actualizan sus gastos" on public.gastos;
drop policy if exists "Usuarios eliminan sus gastos" on public.gastos;

create policy "Usuarios leen sus gastos"
on public.gastos
for select
to authenticated
using (auth.uid() = user_id);

create policy "Usuarios insertan sus gastos"
on public.gastos
for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Usuarios actualizan sus gastos"
on public.gastos
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Usuarios eliminan sus gastos"
on public.gastos
for delete
to authenticated
using (auth.uid() = user_id);

do $$
begin
  if to_regclass('public.ingresos') is not null then
    alter table public.ingresos
    add column if not exists user_id uuid references auth.users(id) on delete cascade;

    create index if not exists ingresos_user_id_idx
    on public.ingresos(user_id);

    alter table public.ingresos enable row level security;

    drop policy if exists "Usuarios leen sus ingresos" on public.ingresos;
    drop policy if exists "Usuarios insertan sus ingresos" on public.ingresos;
    drop policy if exists "Usuarios actualizan sus ingresos" on public.ingresos;
    drop policy if exists "Usuarios eliminan sus ingresos" on public.ingresos;

    create policy "Usuarios leen sus ingresos"
    on public.ingresos
    for select
    to authenticated
    using (auth.uid() = user_id);

    create policy "Usuarios insertan sus ingresos"
    on public.ingresos
    for insert
    to authenticated
    with check (auth.uid() = user_id);

    create policy "Usuarios actualizan sus ingresos"
    on public.ingresos
    for update
    to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

    create policy "Usuarios eliminan sus ingresos"
    on public.ingresos
    for delete
    to authenticated
    using (auth.uid() = user_id);
  end if;
end $$;

create or replace function public.obtener_resumen_financiero()
returns table(
  total_gastado numeric,
  gastos_mes numeric,
  categoria_mas_usada text
)
language sql
security definer
as $$
  select
    coalesce(sum((gastos.monto)::numeric), 0) as total_gastado,
    coalesce(sum(case
      when date_trunc('month', gastos.fecha::date) = date_trunc('month', now())
      then (gastos.monto)::numeric
      else 0
    end), 0) as gastos_mes,
    (
      select categoria
      from (
        select coalesce(lower(categoria), 'otros') as categoria,
               sum((monto)::numeric) as total
        from public.gastos
        where user_id = auth.uid()
        group by 1
        order by total desc
        limit 1
      ) gastos_por_categoria
    ) as categoria_mas_usada
  from public.gastos
  where user_id = auth.uid();
$$;

-- Configuración individual del Detector de Gastos Hormiga.
create table if not exists public.configuracion_gastos_hormiga (
  user_id uuid primary key references auth.users(id) on delete cascade,
  monto_maximo numeric not null default 150 check (monto_maximo >= 0),
  frecuencia_minima integer not null default 5 check (frecuencia_minima >= 1),
  categorias text[] not null default array['comida', 'transporte', 'snacks', 'apps', 'cafe'],
  mensaje_moderacion text not null default '¿Realmente necesitas hacer este gasto? Recuerda tu meta de ahorro.',
  alertas_activas boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.configuracion_gastos_hormiga enable row level security;
drop policy if exists "Usuarios administran su configuracion hormiga" on public.configuracion_gastos_hormiga;
create policy "Usuarios administran su configuracion hormiga"
on public.configuracion_gastos_hormiga for all to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Campos de Hormiguero. monto_maximo y categorias quedan sólo para no romper instalaciones previas.
alter table public.configuracion_gastos_hormiga add column if not exists id uuid default gen_random_uuid();
alter table public.configuracion_gastos_hormiga add column if not exists mensaje_moderador text;
alter table public.configuracion_gastos_hormiga add column if not exists alertas_activadas boolean;
alter table public.configuracion_gastos_hormiga add column if not exists created_at timestamptz default now();

-- Confirmaciones pendientes enviadas por WhatsApp antes de registrar un gasto hormiga.
create table if not exists public.confirmaciones_gasto_hormiga (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  telefono text not null,
  concepto text not null,
  categoria text not null default 'otros',
  monto numeric not null check (monto >= 0),
  fecha date not null default current_date,
  descripcion text,
  metodo_pago text not null default 'efectivo',
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'registrado', 'descartado', 'cambiar_categoria', 'expirado')),
  opcion_elegida text,
  whapi_message_id text,
  expires_at timestamptz not null default now() + interval '30 minutes',
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists confirmaciones_gasto_hormiga_user_id_idx
on public.confirmaciones_gasto_hormiga(user_id);

create index if not exists confirmaciones_gasto_hormiga_estado_idx
on public.confirmaciones_gasto_hormiga(estado);

alter table public.confirmaciones_gasto_hormiga enable row level security;

drop policy if exists "Usuarios leen sus confirmaciones hormiga" on public.confirmaciones_gasto_hormiga;
create policy "Usuarios leen sus confirmaciones hormiga"
on public.confirmaciones_gasto_hormiga
for select
to authenticated
using (auth.uid() = user_id);
