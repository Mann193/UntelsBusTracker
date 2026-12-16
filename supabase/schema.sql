-- =====================================================================
--  UntelsBus Tracker — Service Desk ITIL 4
--  Esquema de base de datos para Supabase (Postgres 15+)
--  Ejecutar completo en: Supabase > SQL Editor > New query > Run
--  Es idempotente en lo posible: puede volver a ejecutarse en un proyecto limpio.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. TABLAS MAESTRAS
-- ---------------------------------------------------------------------

create table if not exists public.routes (
  id          text primary key,                 -- 'A', 'B'
  name        text not null,
  shift       text not null default 'Mañana',
  color       text not null default '#4F46E5',
  geometry    jsonb,                            -- [[lat,lng], ...] trazado por calles (cache OSRM)
  updated_at  timestamptz not null default now()
);

create table if not exists public.stops (
  id              bigint generated always as identity primary key,
  route_id        text not null references public.routes(id) on delete cascade,
  seq             int  not null,
  name            text not null,
  scheduled_time  time not null,
  lat             double precision not null,
  lng             double precision not null
);
create index if not exists stops_route_idx on public.stops(route_id, seq);

-- CMDB: elementos de configuración (CI)
create table if not exists public.ci_assets (
  code        text primary key,
  name        text not null,
  type        text not null,
  owner_name  text,
  description text
);

create table if not exists public.buses (
  id           text primary key,                -- 'BUS-A'
  label        text not null,
  plate        text,
  route_id     text references public.routes(id),
  gps_ci       text references public.ci_assets(code),
  capacity     int  not null default 40,
  status       text not null default 'sin_iniciar' check (status in ('sin_iniciar','en_ruta','finalizada')),
  occupancy    text not null default 'disponible' check (occupancy in ('disponible','lleno')),
  gps_source   text not null default 'modulo'    check (gps_source in ('modulo','respaldo')),
  signal_lost  boolean not null default false,   -- falla simulada del módulo GPS
  notice       text,                             -- aviso visible para estudiantes
  lat          double precision,
  lng          double precision,
  progress_m   double precision not null default 0,   -- metros recorridos al momento progress_at
  progress_at  timestamptz,
  sim_speed    numeric not null default 10,     -- factor de aceleración del simulador
  started_at   timestamptz,
  last_seen    timestamptz,
  updated_at   timestamptz not null default now()
);

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'estudiante'
              check (role in ('estudiante','conductor','transporte','mesa_ayuda','resolutor','product_owner')),
  title       text,                              -- cargo ITIL (p. ej. "Problem Manager")
  bus_id      text references public.buses(id),  -- solo conductores
  created_at  timestamptz not null default now()
);

create table if not exists public.kb_articles (
  code        text primary key,                  -- KB-001
  title       text not null,
  summary     text not null,
  steps       text[] not null default '{}',
  ci_code     text references public.ci_assets(code),
  priority_hint int
);

create table if not exists public.catalog_items (
  id                 text primary key,           -- EST-01
  profile            text not null check (profile in ('estudiante','conductor','transporte','todos')),
  name               text not null,
  description        text,
  type               text not null check (type in ('INC','SOL')),
  category           text,
  requires_approval  boolean not null default false,
  ci_code            text references public.ci_assets(code),
  default_impact     text not null default 'bajo' check (default_impact in ('alto','medio','bajo')),
  kb_code            text references public.kb_articles(code),
  in_scope           boolean not null default true,
  out_of_scope_area  text,                        -- área competente si está fuera de alcance
  sort               int not null default 0
);

-- ---------------------------------------------------------------------
-- 2. TICKETS Y TRAZABILIDAD
-- ---------------------------------------------------------------------

create table if not exists public.tickets (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique,      -- INC-UBT-2026-009
  num                 int  not null,
  type                text not null check (type in ('INC','SOL')),
  catalog_id          text references public.catalog_items(id),
  category            text,
  title               text not null,
  description         text not null,
  channel             text not null default 'app' check (channel in ('app','portal','correo')),
  requester_id        uuid references public.profiles(id),
  contact             text,
  impact              text not null check (impact in ('alto','medio','bajo')),
  urgency             text not null check (urgency in ('alta','media','baja')),
  priority            int  not null check (priority between 1 and 4),
  status              text not null default 'nuevo'
                      check (status in ('nuevo','en_aprobacion','en_proceso','resuelto','cerrado')),
  ci_code             text references public.ci_assets(code),
  prerequisites       text,
  assigned_to         uuid references public.profiles(id),
  support_level       text not null default 'N1' check (support_level in ('N1','N2','N3')),
  payload             jsonb,                     -- datos de la solicitud (p. ej. cambio de paraderos)
  sla_start           timestamptz not null,
  first_response_due  timestamptz not null,
  resolution_due      timestamptz not null,
  first_response_at   timestamptz,
  resolved_at         timestamptz,
  closed_at           timestamptz,
  resolution          text,
  kb_code             text references public.kb_articles(code),
  close_reason        text,
  approved_by         uuid references public.profiles(id),
  approved_at         timestamptz,
  rating              int check (rating between 1 and 5),
  rating_comment      text,
  sla_alerted         boolean not null default false,
  reopened_count      int not null default 0,
  change_applied_at   timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists tickets_requester_idx on public.tickets(requester_id);
create index if not exists tickets_status_idx    on public.tickets(status);
create index if not exists tickets_ci_idx        on public.tickets(ci_code, created_at);

create table if not exists public.ticket_events (
  id           bigint generated always as identity primary key,
  ticket_id    uuid not null references public.tickets(id) on delete cascade,
  actor_id     uuid references public.profiles(id),
  kind         text not null,     -- creado, asignado, nota, escalado, resuelto, cerrado, reabierto, aprobado, rechazado, alerta_sla, cambio_aplicado, cierre_automatico
  message      text,
  from_status  text,
  to_status    text,
  created_at   timestamptz not null default now()
);
create index if not exists ticket_events_ticket_idx on public.ticket_events(ticket_id, created_at);

create table if not exists public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  body        text,
  ticket_id   uuid references public.tickets(id) on delete cascade,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

create table if not exists public.problems (
  id           bigint generated always as identity primary key,
  code         text not null unique,              -- PRB-2026-001
  ci_code      text references public.ci_assets(code),
  title        text not null,
  status       text not null default 'abierto' check (status in ('abierto','en_analisis','resuelto')),
  incident_count int not null default 0,
  root_cause   text,
  actions      text,
  owner_id     uuid references public.profiles(id),
  created_at   timestamptz not null default now(),
  closed_at    timestamptz
);

-- Avisos masivos a estudiantes (contingencias)
create table if not exists public.alerts (
  id          bigint generated always as identity primary key,
  route_id    text references public.routes(id),  -- null = todas las rutas
  message     text not null,
  level       text not null default 'info' check (level in ('info','alerta','critica')),
  created_by  uuid references public.profiles(id),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. FUNCIONES AUXILIARES
-- ---------------------------------------------------------------------

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  -- Nunca devuelve NULL: así las comprobaciones de permisos fallan de forma segura
  select coalesce((select role from public.profiles where id = auth.uid()), 'anonimo')
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('mesa_ayuda','resolutor','product_owner'), false)
$$;

-- Matriz impacto x urgencia (Tabla 9 del informe)
create or replace function public.calc_priority(p_impact text, p_urgency text) returns int
language sql immutable as $$
  select case p_impact
    when 'alto'  then case p_urgency when 'alta' then 1 when 'media' then 2 else 3 end
    when 'medio' then case p_urgency when 'alta' then 2 when 'media' then 3 else 4 end
    else              case p_urgency when 'alta' then 3 else 4 end
  end
$$;

-- Tiempos SLA en minutos (Tabla 10)
create or replace function public.sla_first_min(p int) returns int language sql immutable as $$
  select case p when 1 then 5 when 2 then 10 when 3 then 15 else 30 end $$;
create or replace function public.sla_res_min(p int) returns int language sql immutable as $$
  select case p when 1 then 15 when 2 then 20 when 3 then 120 else 1440 end $$;

-- Horario de circulación: lunes a sábado, 06:00–21:00 (hora de Lima).
-- Un P3/P4 registrado fuera de ese horario empieza a contar al inicio de la siguiente jornada.
create or replace function public.sla_start_at(p_ts timestamptz, p_priority int) returns timestamptz
language plpgsql stable as $$
declare
  v_local timestamp := p_ts at time zone 'America/Lima';
  v_day   date;
begin
  if p_priority <= 2 then return p_ts; end if;
  if extract(dow from v_local) between 1 and 6
     and v_local::time >= time '06:00' and v_local::time < time '21:00' then
    return p_ts;
  end if;
  v_day := v_local::date;
  if not (extract(dow from v_local) between 1 and 6 and v_local::time < time '06:00') then
    v_day := v_day + 1;
  end if;
  while extract(dow from v_day) = 0 loop v_day := v_day + 1; end loop;
  return (v_day + time '06:00') at time zone 'America/Lima';
end $$;

create or replace function public.notify_user(p_user uuid, p_title text, p_body text, p_ticket uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, title, body, ticket_id)
  select p_user, p_title, p_body, p_ticket where p_user is not null
$$;

create or replace function public.notify_role(p_role text, p_title text, p_body text, p_ticket uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, title, body, ticket_id)
  select id, p_title, p_body, p_ticket from public.profiles where role = p_role
$$;

create or replace function public.log_event(p_ticket uuid, p_kind text, p_msg text, p_from text default null, p_to text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.ticket_events(ticket_id, actor_id, kind, message, from_status, to_status)
  values (p_ticket, auth.uid(), p_kind, p_msg, p_from, p_to)
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists tickets_touch on public.tickets;
create trigger tickets_touch before update on public.tickets
  for each row execute function public.touch_updated_at();
drop trigger if exists buses_touch on public.buses;
create trigger buses_touch before update on public.buses
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4. ALTA DE USUARIOS: solo correo institucional
-- ---------------------------------------------------------------------

create or replace function public.enforce_untels_domain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or lower(new.email) not like '%@untels.edu.pe' then
    raise exception 'Solo se permite el correo institucional @untels.edu.pe';
  end if;
  return new;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Todo usuario nuevo entra como estudiante. Los demás roles los asigna la Mesa de Ayuda.
  insert into public.profiles(id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), 'estudiante')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists untels_domain_check on auth.users;
create trigger untels_domain_check before insert on auth.users
  for each row execute function public.enforce_untels_domain();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 5. RPC: CICLO DE VIDA DEL TICKET
-- ---------------------------------------------------------------------

create or replace function public.create_ticket(
  p_catalog_id    text,
  p_description   text,
  p_impact        text default null,
  p_urgency       text default 'media',
  p_channel       text default 'app',
  p_ci_code       text default null,
  p_payload       jsonb default null,
  p_prerequisites text default null
) returns public.tickets
language plpgsql security definer set search_path = public as $$
declare
  v_role   text := public.my_role();
  v_me     public.profiles;
  v_cat    public.catalog_items;
  v_t      public.tickets;
  v_ci     text;
  v_impact text;
  v_prio   int;
  v_start  timestamptz;
  v_num    int;
  v_status text;
  v_cnt    int;
  v_owner  uuid;
  v_pnum   int;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into v_me from public.profiles where id = auth.uid();
  select * into v_cat from public.catalog_items where id = p_catalog_id;
  if not found then raise exception 'El servicio no existe en el catálogo'; end if;
  if not v_cat.in_scope then
    raise exception 'Servicio fuera del alcance de la Mesa de Ayuda TI. Derivar a: %', v_cat.out_of_scope_area;
  end if;
  if v_cat.profile <> v_role and v_role not in ('mesa_ayuda','product_owner') then
    raise exception 'Este servicio no está habilitado para tu perfil';
  end if;
  if coalesce(trim(p_description), '') = '' then raise exception 'La descripción es obligatoria'; end if;
  if p_urgency not in ('alta','media','baja') then raise exception 'Urgencia no válida'; end if;

  v_ci := p_ci_code;
  if v_ci is null and v_cat.id = 'CON-01' and v_me.bus_id is not null then
    select gps_ci into v_ci from public.buses where id = v_me.bus_id;
  end if;
  v_ci := coalesce(v_ci, v_cat.ci_code);

  v_impact := coalesce(p_impact, v_cat.default_impact);
  v_prio   := public.calc_priority(v_impact, p_urgency);
  v_start  := public.sla_start_at(now(), v_prio);
  v_status := case when v_cat.type = 'SOL' and v_cat.requires_approval then 'en_aprobacion' else 'nuevo' end;

  perform pg_advisory_xact_lock(hashtext('ticket_num_' || v_cat.type));
  select coalesce(max(num), 0) + 1 into v_num from public.tickets
   where type = v_cat.type
     and extract(year from created_at at time zone 'America/Lima') = extract(year from now() at time zone 'America/Lima');

  insert into public.tickets(code, num, type, catalog_id, category, title, description, channel,
    requester_id, contact, impact, urgency, priority, status, ci_code, prerequisites, payload,
    sla_start, first_response_due, resolution_due, kb_code)
  values (
    v_cat.type || '-UBT-' || to_char(now() at time zone 'America/Lima', 'YYYY') || '-' || lpad(v_num::text, 3, '0'),
    v_num, v_cat.type, v_cat.id, v_cat.category, v_cat.name, trim(p_description), coalesce(p_channel, 'app'),
    auth.uid(), v_me.email, v_impact, p_urgency, v_prio, v_status, v_ci, p_prerequisites, p_payload,
    v_start, v_start + make_interval(mins => public.sla_first_min(v_prio)),
    v_start + make_interval(mins => public.sla_res_min(v_prio)), v_cat.kb_code)
  returning * into v_t;

  perform public.log_event(v_t.id, 'creado',
    'Registrado por ' || coalesce(v_me.full_name, v_me.email) || ' vía ' || v_t.channel ||
    '. Prioridad P' || v_prio || ' (impacto ' || v_impact || ', urgencia ' || p_urgency || ').', null, v_status);

  perform public.notify_role('mesa_ayuda', 'Nuevo ticket ' || v_t.code, v_t.title || ' · P' || v_prio, v_t.id);
  if v_status = 'en_aprobacion' then
    perform public.notify_role('transporte', 'Solicitud por aprobar: ' || v_t.code, v_t.title, v_t.id);
  end if;
  perform public.notify_user(auth.uid(), 'Ticket ' || v_t.code || ' registrado',
    case when v_status = 'en_aprobacion' then 'Tu solicitud espera aprobación de la Unidad de Transporte.'
         else 'La Mesa de Ayuda ya lo recibió. SLA de resolución: ' ||
              case when v_prio <= 2 then public.sla_res_min(v_prio) || ' min' else (public.sla_res_min(v_prio)/60) || ' h' end || '.' end,
    v_t.id);

  -- Escalamiento jerárquico: todo P1 se comunica de inmediato al Product Owner y a Transporte
  if v_prio = 1 then
    perform public.notify_role('product_owner', 'P1 crítico: ' || v_t.code, v_t.title, v_t.id);
    perform public.notify_role('transporte',    'P1 crítico: ' || v_t.code, v_t.title, v_t.id);
  end if;

  -- Registro de problema: 3 o más incidentes sobre el mismo CI en los últimos 30 días
  if v_t.type = 'INC' and v_ci is not null then
    select count(*) into v_cnt from public.tickets
     where type = 'INC' and ci_code = v_ci and created_at >= now() - interval '30 days';
    if v_cnt >= 3 and not exists (select 1 from public.problems where ci_code = v_ci and status <> 'resuelto') then
      select id into v_owner from public.profiles where role = 'resolutor' and title ilike '%problem%' limit 1;
      select coalesce(max(substring(code from '\d+$')::int), 0) + 1 into v_pnum from public.problems;
      insert into public.problems(code, ci_code, title, incident_count, owner_id)
      values ('PRB-' || to_char(now(), 'YYYY') || '-' || lpad(v_pnum::text, 3, '0'), v_ci,
              'Incidentes recurrentes en ' || v_ci, v_cnt, v_owner);
      perform public.log_event(v_t.id, 'problema', v_cnt || ' incidentes en ' || v_ci || ' en 30 días: se abrió un registro de problema para análisis de causa raíz.');
      perform public.notify_user(v_owner, 'Nuevo problema en ' || v_ci, v_cnt || ' incidentes en 30 días. Inicia el análisis de causa raíz.', v_t.id);
      perform public.notify_role('product_owner', 'Problema registrado en ' || v_ci, v_cnt || ' incidentes en 30 días.', v_t.id);
    elsif v_cnt >= 3 then
      update public.problems set incident_count = v_cnt where ci_code = v_ci and status <> 'resuelto';
    end if;
  end if;

  return v_t;
end $$;

-- Priorizar y asignar (Mesa de Ayuda). También sirve para re-categorizar impacto/urgencia.
create or replace function public.assign_ticket(
  p_ticket uuid, p_assignee uuid, p_impact text default null, p_urgency text default null, p_level text default null
) returns public.tickets
language plpgsql security definer set search_path = public as $$
declare v_t public.tickets; v_a public.profiles; v_prio int; v_old text;
begin
  if public.my_role() not in ('mesa_ayuda','product_owner') then raise exception 'Solo la Mesa de Ayuda asigna tickets'; end if;
  select * into v_t from public.tickets where id = p_ticket for update;
  if not found then raise exception 'Ticket no encontrado'; end if;
  if v_t.status not in ('nuevo','en_proceso') then raise exception 'El ticket está en estado % y no se puede asignar', v_t.status; end if;
  select * into v_a from public.profiles where id = p_assignee;
  if not found or v_a.role not in ('mesa_ayuda','resolutor','product_owner') then raise exception 'Responsable no válido'; end if;
  v_old := v_t.status;
  v_prio := public.calc_priority(coalesce(p_impact, v_t.impact), coalesce(p_urgency, v_t.urgency));
  update public.tickets set
    assigned_to = p_assignee,
    status = 'en_proceso',
    impact = coalesce(p_impact, impact),
    urgency = coalesce(p_urgency, urgency),
    priority = v_prio,
    first_response_due = sla_start + make_interval(mins => public.sla_first_min(v_prio)),
    resolution_due     = sla_start + make_interval(mins => public.sla_res_min(v_prio)),
    support_level = coalesce(p_level, case when v_a.role = 'resolutor' then 'N2' else 'N1' end),
    first_response_at = coalesce(first_response_at, now())
  where id = p_ticket returning * into v_t;
  perform public.log_event(p_ticket, 'asignado',
    'Asignado a ' || v_a.full_name || ' (' || v_t.support_level || '). Prioridad P' || v_prio || '.', v_old, 'en_proceso');
  perform public.notify_user(p_assignee, 'Te asignaron ' || v_t.code, v_t.title || ' · P' || v_prio, p_ticket);
  perform public.notify_user(v_t.requester_id, v_t.code || ' en proceso', 'Lo atiende ' || v_a.full_name || '.', p_ticket);
  if v_prio = 1 and v_t.priority is distinct from 1 then
    perform public.notify_role('product_owner', 'P1 crítico: ' || v_t.code, v_t.title, p_ticket);
  end if;
  return v_t;
end $$;

-- Escalamiento funcional N1 -> N2 -> N3
create or replace function public.escalate_ticket(p_ticket uuid, p_level text, p_reason text, p_assignee uuid default null)
returns public.tickets language plpgsql security definer set search_path = public as $$
declare v_t public.tickets;
begin
  if not public.is_staff() then raise exception 'Solo el equipo de TI escala tickets'; end if;
  if p_level not in ('N2','N3') then raise exception 'Nivel no válido'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'Registra el motivo del escalamiento'; end if;
  update public.tickets set support_level = p_level, assigned_to = coalesce(p_assignee, assigned_to),
         status = case when status = 'nuevo' then 'en_proceso' else status end,
         first_response_at = coalesce(first_response_at, now())
   where id = p_ticket and status in ('nuevo','en_proceso') returning * into v_t;
  if not found then raise exception 'El ticket no se puede escalar en su estado actual'; end if;
  perform public.log_event(p_ticket, 'escalado', 'Escalado a ' || p_level ||
    case when p_level = 'N3' then ' (proveedor externo)' else '' end || '. Motivo: ' || p_reason);
  if p_assignee is not null then
    perform public.notify_user(p_assignee, 'Escalado a ti: ' || v_t.code, p_reason, p_ticket);
  end if;
  return v_t;
end $$;

create or replace function public.add_ticket_note(p_ticket uuid, p_message text)
returns void language plpgsql security definer set search_path = public as $$
declare v_t public.tickets;
begin
  select * into v_t from public.tickets where id = p_ticket;
  if not found then raise exception 'Ticket no encontrado'; end if;
  if not (v_t.requester_id = auth.uid() or public.is_staff() or public.my_role() = 'transporte') then
    raise exception 'Sin permiso sobre este ticket';
  end if;
  if coalesce(trim(p_message),'') = '' then raise exception 'La nota está vacía'; end if;
  perform public.log_event(p_ticket, 'nota', trim(p_message));
  if auth.uid() = v_t.requester_id then
    perform public.notify_user(v_t.assigned_to, 'Nueva nota en ' || v_t.code, left(p_message, 120), p_ticket);
  else
    perform public.notify_user(v_t.requester_id, 'Actualización en ' || v_t.code, left(p_message, 120), p_ticket);
  end if;
end $$;

create or replace function public.resolve_ticket(p_ticket uuid, p_resolution text, p_kb_code text default null)
returns public.tickets language plpgsql security definer set search_path = public as $$
declare v_t public.tickets; v_old text;
begin
  if not public.is_staff() then raise exception 'Solo el equipo de TI resuelve tickets'; end if;
  if coalesce(trim(p_resolution),'') = '' then raise exception 'Describe la acción realizada'; end if;
  select status into v_old from public.tickets where id = p_ticket;
  update public.tickets set status = 'resuelto', resolved_at = now(), resolution = trim(p_resolution),
         kb_code = coalesce(p_kb_code, kb_code), first_response_at = coalesce(first_response_at, now()),
         assigned_to = coalesce(assigned_to, auth.uid())
   where id = p_ticket and status in ('nuevo','en_proceso') returning * into v_t;
  if not found then raise exception 'Solo se resuelven tickets Nuevos o En proceso'; end if;
  perform public.log_event(p_ticket, 'resuelto', trim(p_resolution) ||
    coalesce(' (guía ' || p_kb_code || ')', ''), v_old, 'resuelto');
  perform public.notify_user(v_t.requester_id, v_t.code || ' resuelto',
    'Acción realizada: ' || left(trim(p_resolution), 140) || '. Confirma y califica la atención.', p_ticket);
  return v_t;
end $$;

-- El solicitante confirma, califica y cierra
create or replace function public.confirm_close(p_ticket uuid, p_rating int, p_comment text default null)
returns public.tickets language plpgsql security definer set search_path = public as $$
declare v_t public.tickets;
begin
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'La calificación va de 1 a 5'; end if;
  update public.tickets set status = 'cerrado', closed_at = now(), rating = p_rating, rating_comment = nullif(trim(p_comment), '')
   where id = p_ticket and requester_id = auth.uid() and status = 'resuelto' returning * into v_t;
  if not found then raise exception 'Solo el solicitante puede cerrar un ticket Resuelto'; end if;
  perform public.log_event(p_ticket, 'cerrado', 'Confirmado por el solicitante. Calificación: ' || p_rating || '/5' ||
    coalesce('. Comentario: ' || nullif(trim(p_comment), ''), ''), 'resuelto', 'cerrado');
  perform public.notify_user(v_t.assigned_to, v_t.code || ' cerrado', 'Calificación ' || p_rating || '/5', p_ticket);
  return v_t;
end $$;

-- Reapertura: el problema persiste antes del cierre
create or replace function public.reopen_ticket(p_ticket uuid, p_reason text)
returns public.tickets language plpgsql security definer set search_path = public as $$
declare v_t public.tickets;
begin
  if coalesce(trim(p_reason),'') = '' then raise exception 'Indica qué sigue fallando'; end if;
  update public.tickets set status = 'en_proceso', resolved_at = null, reopened_count = reopened_count + 1
   where id = p_ticket and requester_id = auth.uid() and status = 'resuelto' returning * into v_t;
  if not found then raise exception 'Solo se reabre un ticket Resuelto propio'; end if;
  perform public.log_event(p_ticket, 'reabierto', 'El solicitante indica que persiste: ' || trim(p_reason), 'resuelto', 'en_proceso');
  perform public.notify_user(v_t.assigned_to, v_t.code || ' reabierto', trim(p_reason), p_ticket);
  perform public.notify_role('mesa_ayuda', v_t.code || ' reabierto', trim(p_reason), p_ticket);
  return v_t;
end $$;

-- Aprobación condicional (Unidad de Transporte)
create or replace function public.approve_ticket(p_ticket uuid, p_approve boolean, p_reason text default null)
returns public.tickets language plpgsql security definer set search_path = public as $$
declare v_t public.tickets;
begin
  if public.my_role() <> 'transporte' then raise exception 'Solo la Unidad de Transporte aprueba solicitudes'; end if;
  if not p_approve and coalesce(trim(p_reason),'') = '' then raise exception 'Indica el motivo del rechazo'; end if;
  if p_approve then
    update public.tickets set status = 'nuevo', approved_by = auth.uid(), approved_at = now()
     where id = p_ticket and status = 'en_aprobacion' returning * into v_t;
  else
    update public.tickets set status = 'cerrado', closed_at = now(),
           close_reason = 'Rechazado por la Unidad de Transporte: ' || trim(p_reason)
     where id = p_ticket and status = 'en_aprobacion' returning * into v_t;
  end if;
  if not found then raise exception 'El ticket no está pendiente de aprobación'; end if;
  perform public.log_event(p_ticket, case when p_approve then 'aprobado' else 'rechazado' end,
    case when p_approve then 'Aprobado por la Unidad de Transporte' || coalesce('. ' || nullif(trim(p_reason),''), '')
         else 'Rechazado: ' || trim(p_reason) end,
    'en_aprobacion', v_t.status);
  perform public.notify_user(v_t.requester_id, v_t.code || case when p_approve then ' aprobado' else ' rechazado' end,
    coalesce(nullif(trim(p_reason),''), 'Pasa a la Mesa de Ayuda para su ejecución.'), p_ticket);
  if p_approve then
    perform public.notify_role('mesa_ayuda', v_t.code || ' aprobado', 'Listo para priorizar y asignar.', p_ticket);
  end if;
  return v_t;
end $$;

-- Cierre administrativo (fuera de alcance / derivación formal)
create or replace function public.close_ticket(p_ticket uuid, p_reason text)
returns public.tickets language plpgsql security definer set search_path = public as $$
declare v_t public.tickets; v_old text;
begin
  if public.my_role() not in ('mesa_ayuda','product_owner') then raise exception 'Solo la Mesa de Ayuda cierra administrativamente'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'Indica el motivo del cierre'; end if;
  select status into v_old from public.tickets where id = p_ticket;
  update public.tickets set status = 'cerrado', closed_at = now(), close_reason = trim(p_reason)
   where id = p_ticket and status <> 'cerrado' returning * into v_t;
  if not found then raise exception 'El ticket ya está cerrado'; end if;
  perform public.log_event(p_ticket, 'cerrado', 'Cierre administrativo: ' || trim(p_reason), v_old, 'cerrado');
  perform public.notify_user(v_t.requester_id, v_t.code || ' cerrado', trim(p_reason), p_ticket);
  return v_t;
end $$;

-- Cierre automático a las 48 h de Resuelto sin confirmación
create or replace function public.auto_close_tickets() returns int
language plpgsql security definer set search_path = public as $$
declare v_n int := 0; r record;
begin
  for r in select id, code, requester_id from public.tickets
            where status = 'resuelto' and resolved_at < now() - interval '48 hours' for update loop
    update public.tickets set status = 'cerrado', closed_at = now(),
           close_reason = 'Cierre automático: sin confirmación en 48 h' where id = r.id;
    insert into public.ticket_events(ticket_id, kind, message, from_status, to_status)
    values (r.id, 'cierre_automatico', 'Cerrado por la Mesa de Ayuda: sin confirmación del solicitante en 48 h.', 'resuelto', 'cerrado');
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- Alerta jerárquica al consumir el 75 % del SLA sin solución
create or replace function public.check_sla_alerts() returns int
language plpgsql security definer set search_path = public as $$
declare v_n int := 0; r record;
begin
  for r in select id, code, title, priority from public.tickets
            where status in ('nuevo','en_proceso') and not sla_alerted
              and now() >= sla_start + (resolution_due - sla_start) * 0.75 for update loop
    update public.tickets set sla_alerted = true where id = r.id;
    insert into public.ticket_events(ticket_id, kind, message)
    values (r.id, 'alerta_sla', 'Se consumió el 75 % del SLA sin solución. Se alertó al Product Owner.');
    perform public.notify_role('product_owner', '75 % de SLA consumido: ' || r.code, r.title || ' · P' || r.priority, r.id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ---------------------------------------------------------------------
-- 6. RPC: RUTAS, BUSES Y SIMULADOR
-- ---------------------------------------------------------------------

-- Aplica una solicitud TRA-01 aprobada (Change & Release Manager)
create or replace function public.apply_route_change(p_ticket uuid)
returns public.tickets language plpgsql security definer set search_path = public as $$
declare v_t public.tickets; v_route text; v_n int; v_old text;
begin
  if public.my_role() not in ('resolutor','product_owner') then
    raise exception 'Solo el Change & Release Manager aplica cambios de rutas';
  end if;
  select * into v_t from public.tickets where id = p_ticket for update;
  if not found or v_t.catalog_id <> 'TRA-01' or v_t.payload is null then raise exception 'No es una solicitud de cambio de ruta'; end if;
  if v_t.approved_at is null then raise exception 'La solicitud aún no está aprobada por la Unidad de Transporte'; end if;
  if v_t.change_applied_at is not null then raise exception 'El cambio ya fue aplicado'; end if;
  if v_t.status not in ('nuevo','en_proceso') then raise exception 'El ticket no está activo'; end if;
  v_route := v_t.payload->>'route_id';
  if not exists (select 1 from public.routes where id = v_route) then raise exception 'Ruta no válida'; end if;
  select count(*) into v_n from jsonb_array_elements(v_t.payload->'stops');
  if v_n < 2 then raise exception 'Una ruta necesita al menos 2 paraderos'; end if;

  delete from public.stops where route_id = v_route;
  insert into public.stops(route_id, seq, name, scheduled_time, lat, lng)
  select v_route, ord::int, s->>'name', (s->>'scheduled_time')::time, (s->>'lat')::float8, (s->>'lng')::float8
    from jsonb_array_elements(v_t.payload->'stops') with ordinality as x(s, ord);
  update public.routes set geometry = null, updated_at = now() where id = v_route;

  v_old := v_t.status;
  update public.tickets set status = 'resuelto', resolved_at = now(), change_applied_at = now(),
         assigned_to = coalesce(assigned_to, auth.uid()), first_response_at = coalesce(first_response_at, now()),
         resolution = 'Cambio aplicado en la Ruta ' || v_route || ' (' || v_n || ' paraderos). Publicado en la app.'
   where id = p_ticket returning * into v_t;
  perform public.log_event(p_ticket, 'cambio_aplicado', v_t.resolution, v_old, 'resuelto');
  perform public.notify_user(v_t.requester_id, v_t.code || ' aplicado', v_t.resolution, p_ticket);
  insert into public.alerts(route_id, message, level, created_by)
  values (v_route, 'La Ruta ' || v_route || ' tiene paraderos actualizados. Revisa el mapa antes de salir.', 'info', auth.uid());
  return v_t;
end $$;

-- Guarda el trazado por calles calculado en el cliente (solo si aún no existe)
create or replace function public.save_route_geometry(p_route text, p_geometry jsonb)
returns void language sql security definer set search_path = public as $$
  update public.routes set geometry = p_geometry
   where id = p_route and geometry is null and auth.uid() is not null
     and jsonb_typeof(p_geometry) = 'array' and jsonb_array_length(p_geometry) >= 2
$$;

-- Acciones del conductor / panel sobre una unidad
create or replace function public.update_bus(
  p_bus text, p_status text default null, p_occupancy text default null,
  p_gps_source text default null, p_signal_lost boolean default null,
  p_notice text default null, p_clear_notice boolean default false
) returns public.buses
language plpgsql security definer set search_path = public as $$
declare v_role text := public.my_role(); v_b public.buses; v_first public.stops;
begin
  if not (public.is_staff() or v_role = 'transporte'
          or (v_role = 'conductor' and exists (select 1 from public.profiles where id = auth.uid() and bus_id = p_bus))) then
    raise exception 'Sin permiso sobre esta unidad';
  end if;
  select * into v_b from public.buses where id = p_bus for update;
  if not found then raise exception 'Unidad no encontrada'; end if;
  select * into v_first from public.stops where route_id = v_b.route_id order by seq limit 1;

  if p_status = 'en_ruta' and v_b.status <> 'en_ruta' then
    update public.buses set status = 'en_ruta', started_at = now(), progress_m = 0, progress_at = now(),
           lat = v_first.lat, lng = v_first.lng, last_seen = now(), occupancy = 'disponible'
     where id = p_bus;
  elsif p_status = 'finalizada' then
    update public.buses set status = 'finalizada', last_seen = now() where id = p_bus;
  elsif p_status = 'sin_iniciar' then
    update public.buses set status = 'sin_iniciar', started_at = null, progress_m = 0, progress_at = null,
           lat = v_first.lat, lng = v_first.lng, gps_source = 'modulo', signal_lost = false, notice = null
     where id = p_bus;
  end if;

  update public.buses set
    occupancy   = coalesce(p_occupancy, occupancy),
    gps_source  = coalesce(p_gps_source, gps_source),
    signal_lost = coalesce(p_signal_lost, signal_lost),
    notice      = case when p_clear_notice then null else coalesce(p_notice, notice) end,
    last_seen   = case when p_gps_source = 'respaldo' then now() else last_seen end
  where id = p_bus returning * into v_b;
  return v_b;
end $$;

-- Cambia la velocidad del simulador conservando el avance actual
create or replace function public.set_sim_speed(p_bus text, p_speed numeric, p_progress double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_staff() or public.my_role() = 'transporte') then raise exception 'Sin permiso'; end if;
  update public.buses set sim_speed = greatest(1, least(p_speed, 60)),
         progress_m = greatest(0, p_progress), progress_at = now() where id = p_bus;
end $$;

-- Telemetría simulada: [{id, lat, lng, done}]. Se ignora si el módulo GPS está "caído".
create or replace function public.sim_tick(p_updates jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare v_role text := public.my_role(); u jsonb; v_n int := 0; v_my_bus text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select bus_id into v_my_bus from public.profiles where id = auth.uid();
  for u in select * from jsonb_array_elements(p_updates) loop
    if public.is_staff() or v_role = 'transporte' or (v_role = 'conductor' and v_my_bus = u->>'id') then
      update public.buses set
        lat = (u->>'lat')::float8, lng = (u->>'lng')::float8, last_seen = now(),
        status = case when coalesce((u->>'done')::boolean, false) then 'finalizada' else status end
      where id = u->>'id' and status = 'en_ruta' and not (signal_lost and gps_source = 'modulo');
      if found then v_n := v_n + 1; end if;
    end if;
  end loop;
  return v_n;
end $$;

create or replace function public.publish_alert(p_route text, p_message text, p_level text default 'info')
returns public.alerts language plpgsql security definer set search_path = public as $$
declare v_a public.alerts;
begin
  if not (public.is_staff() or public.my_role() in ('transporte','conductor')) then raise exception 'Sin permiso'; end if;
  if coalesce(trim(p_message),'') = '' then raise exception 'El aviso está vacío'; end if;
  insert into public.alerts(route_id, message, level, created_by)
  values (nullif(p_route, ''), trim(p_message), coalesce(p_level, 'info'), auth.uid()) returning * into v_a;
  return v_a;
end $$;

create or replace function public.dismiss_alert(p_alert bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_staff() or public.my_role() = 'transporte') then raise exception 'Sin permiso'; end if;
  update public.alerts set active = false where id = p_alert;
end $$;

-- ---------------------------------------------------------------------
-- 7. RPC: USUARIOS Y PROBLEMAS
-- ---------------------------------------------------------------------

create or replace function public.set_user_role(p_user uuid, p_role text, p_bus text default null, p_title text default null)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v_p public.profiles;
begin
  if public.my_role() not in ('mesa_ayuda','product_owner') then raise exception 'Solo la Mesa de Ayuda gestiona perfiles'; end if;
  if p_role not in ('estudiante','conductor','transporte','mesa_ayuda','resolutor','product_owner') then raise exception 'Rol no válido'; end if;
  if p_role = 'conductor' and p_bus is null then raise exception 'Un conductor necesita una unidad asignada'; end if;
  update public.profiles set role = p_role,
         bus_id = case when p_role = 'conductor' then p_bus else null end,
         title  = coalesce(p_title, title)
   where id = p_user returning * into v_p;
  if not found then raise exception 'Usuario no encontrado'; end if;
  perform public.notify_user(p_user, 'Tu perfil cambió', 'Ahora tienes el perfil: ' || replace(p_role, '_', ' ') || '.');
  return v_p;
end $$;

create or replace function public.update_problem(p_problem bigint, p_status text, p_root_cause text default null, p_actions text default null)
returns public.problems language plpgsql security definer set search_path = public as $$
declare v_p public.problems;
begin
  if not public.is_staff() then raise exception 'Sin permiso'; end if;
  if p_status not in ('abierto','en_analisis','resuelto') then raise exception 'Estado no válido'; end if;
  update public.problems set status = p_status,
         root_cause = coalesce(nullif(trim(p_root_cause),''), root_cause),
         actions = coalesce(nullif(trim(p_actions),''), actions),
         owner_id = coalesce(owner_id, auth.uid()),
         closed_at = case when p_status = 'resuelto' then now() else null end
   where id = p_problem returning * into v_p;
  return v_p;
end $$;

-- ---------------------------------------------------------------------
-- 8. SEGURIDAD: ROW LEVEL SECURITY
-- ---------------------------------------------------------------------

alter table public.routes        enable row level security;
alter table public.stops         enable row level security;
alter table public.ci_assets     enable row level security;
alter table public.buses         enable row level security;
alter table public.profiles      enable row level security;
alter table public.kb_articles   enable row level security;
alter table public.catalog_items enable row level security;
alter table public.tickets       enable row level security;
alter table public.ticket_events enable row level security;
alter table public.notifications enable row level security;
alter table public.problems      enable row level security;
alter table public.alerts        enable row level security;

-- Lectura general para usuarios autenticados (datos operativos públicos dentro de la UNTELS)
drop policy if exists read_routes on public.routes;        create policy read_routes on public.routes        for select to authenticated using (true);
drop policy if exists read_stops on public.stops;          create policy read_stops on public.stops          for select to authenticated using (true);
drop policy if exists read_ci on public.ci_assets;         create policy read_ci on public.ci_assets         for select to authenticated using (true);
drop policy if exists read_buses on public.buses;          create policy read_buses on public.buses          for select to authenticated using (true);
drop policy if exists read_kb on public.kb_articles;       create policy read_kb on public.kb_articles       for select to authenticated using (true);
drop policy if exists read_catalog on public.catalog_items; create policy read_catalog on public.catalog_items for select to authenticated using (true);
drop policy if exists read_alerts on public.alerts;        create policy read_alerts on public.alerts        for select to authenticated using (true);

-- Perfiles: el propio, el equipo de TI y Transporte ven todos; cualquiera ve al personal (nombres de quien atiende)
drop policy if exists read_profiles on public.profiles;
create policy read_profiles on public.profiles for select to authenticated using (
  id = auth.uid() or public.is_staff() or public.my_role() = 'transporte'
  or role in ('mesa_ayuda','resolutor','product_owner','transporte')
);

-- Tickets: el solicitante ve los suyos; TI ve todos; Transporte ve los que requieren su aprobación y los suyos
drop policy if exists read_tickets on public.tickets;
create policy read_tickets on public.tickets for select to authenticated using (
  requester_id = auth.uid()
  or public.is_staff()
  or (public.my_role() = 'transporte' and exists (
        select 1 from public.catalog_items c where c.id = tickets.catalog_id and c.requires_approval))
);

drop policy if exists read_events on public.ticket_events;
create policy read_events on public.ticket_events for select to authenticated using (
  exists (select 1 from public.tickets t where t.id = ticket_events.ticket_id)
);

drop policy if exists read_own_notifications on public.notifications;
create policy read_own_notifications on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists update_own_notifications on public.notifications;
create policy update_own_notifications on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists read_problems on public.problems;
create policy read_problems on public.problems for select to authenticated using (
  public.is_staff() or public.my_role() = 'transporte'
);

-- Permisos: lectura vía RLS; toda escritura pasa por las funciones RPC
grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
grant update (read) on public.notifications to authenticated;
revoke all on all tables in schema public from anon;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- Los triggers no deben invocarse por RPC
revoke execute on function public.enforce_untels_domain() from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.touch_updated_at() from authenticated;
revoke execute on function public.notify_user(uuid, text, text, uuid) from authenticated;
revoke execute on function public.notify_role(text, text, text, uuid) from authenticated;
revoke execute on function public.log_event(uuid, text, text, text, text) from authenticated;

-- ---------------------------------------------------------------------
-- 9. TIEMPO REAL
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['buses','tickets','ticket_events','notifications','alerts','stops','routes','problems','profiles'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
