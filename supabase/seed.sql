-- =====================================================================
--  UntelsBus Tracker — Datos iniciales
--  Ejecutar DESPUÉS de schema.sql (SQL Editor > New query > Run).
--  Crea rutas, paraderos, CMDB, KB, catálogo, usuarios demo y tickets de historial.
--  Contraseña de todas las cuentas demo: UntelsBus2026!
-- =====================================================================

-- ---------------------------------------------------------------------
-- Rutas y paraderos (turno mañana). Coordenadas aproximadas: ajustarlas
-- desde el editor de rutas del panel de Transporte si alguna queda corrida.
-- ---------------------------------------------------------------------
insert into public.routes(id, name, shift, color) values
  ('A', 'Trébol de Javier Prado – UNTELS', 'Mañana', '#4F46E5'),
  ('B', 'Mercado de Lurín – UNTELS',       'Mañana', '#0EA5E9')
on conflict (id) do update set name = excluded.name, shift = excluded.shift, color = excluded.color;

delete from public.stops where route_id in ('A','B');
insert into public.stops(route_id, seq, name, scheduled_time, lat, lng) values
  ('A', 1,  'Trébol de Javier Prado (paradero Evitamiento)', '06:50', -12.08720, -76.97960),
  ('A', 2,  'Puente Primavera (antes del paradero)',         '06:57', -12.10950, -76.99020),
  ('A', 3,  'Puente Benavides (antes del paradero)',         '07:05', -12.12800, -76.98980),
  ('A', 4,  'Puente Atocongo (paradero arriba)',             '07:17', -12.14900, -76.98050),
  ('A', 5,  'Paradero San Juan',                             '07:22', -12.15620, -76.97280),
  ('A', 6,  'Paradero María Auxiliadora',                    '07:30', -12.16480, -76.96580),
  ('A', 7,  'Paradero Pesquero',                             '07:35', -12.17780, -76.95520),
  ('A', 8,  'Paradero entrada a Villa El Salvador',          '07:40', -12.19020, -76.94600),
  ('A', 9,  'SENATI',                                        '07:47', -12.20480, -76.93520),
  ('A', 10, 'UNTELS',                                        '07:55', -12.21350, -76.93300),
  ('B', 1,  'Mercado de Lurín (V. de la Merced)',            '07:00', -12.27450, -76.87050),
  ('B', 2,  'Cruce entrada de Pachacámac',                   '07:10', -12.26400, -76.87900),
  ('B', 3,  'Paradero de Chicharronería',                    '07:20', -12.25600, -76.89000),
  ('B', 4,  'Óvalo Chepén (cruzando)',                       '07:30', -12.24600, -76.90500),
  ('B', 5,  'María Reiche con Revolución',                   '07:35', -12.23800, -76.90800),
  ('B', 6,  'Óvalo de las Palomas',                          '07:40', -12.23000, -76.91800),
  ('B', 7,  'Revolución con Av. Mariátegui',                 '07:45', -12.22200, -76.92600),
  ('B', 8,  'UNTELS',                                        '07:50', -12.21350, -76.93300);
update public.routes set geometry = null where id in ('A','B');

-- ---------------------------------------------------------------------
-- CMDB (Tabla 11)
-- ---------------------------------------------------------------------
insert into public.ci_assets(code, name, type, owner_name, description) values
  ('GPS-BUS-01',    'Módulo GPS embarcado · Unidad A',        'Hardware / Telemetría', 'Oscar Nuñez',       'Rastreador de la unidad de la Ruta A. Envía coordenadas cada 5 s.'),
  ('GPS-BUS-02',    'Módulo GPS embarcado · Unidad B',        'Hardware / Telemetría', 'Oscar Nuñez',       'Rastreador de la unidad de la Ruta B. Envía coordenadas cada 5 s.'),
  ('APP-MOVIL-EST', 'App Móvil UntelsBus (Modo Estudiante)',  'Software Móvil',        'Cristian Diaz',     'Mapa en tiempo real, ETA, semáforo de aforo y alertas.'),
  ('APP-MOVIL-CON', 'App Móvil UntelsBus (Modo Conductor)',   'Software Móvil',        'Cristian Diaz',     'Inicio/fin de ruta y estado de ocupación.'),
  ('SRV-CLOUD-01',  'Servidor Cloud y Base de Datos GPS',     'Infraestructura Cloud', 'Oliver Cusihuamán', 'Backend, base de datos y tiempo real.'),
  ('PANEL-WEB-01',  'Panel Administrativo de Transporte',     'Aplicación Web',        'Jose Luis Alfaro',  'Supervisión, rutas, paraderos y Mesa de Ayuda.')
on conflict (code) do update set name = excluded.name, type = excluded.type, owner_name = excluded.owner_name, description = excluded.description;

insert into public.buses(id, label, route_id, gps_ci, capacity, status, lat, lng) values
  ('BUS-A', 'Unidad A', 'A', 'GPS-BUS-01', 40, 'sin_iniciar', -12.08720, -76.97960),
  ('BUS-B', 'Unidad B', 'B', 'GPS-BUS-02', 40, 'sin_iniciar', -12.27450, -76.87050)
on conflict (id) do update set label = excluded.label, route_id = excluded.route_id, gps_ci = excluded.gps_ci,
  status = 'sin_iniciar', occupancy = 'disponible', gps_source = 'modulo', signal_lost = false, notice = null,
  lat = excluded.lat, lng = excluded.lng, progress_m = 0, progress_at = null, started_at = null;

-- ---------------------------------------------------------------------
-- Base de Conocimiento (KB-001 a KB-004)
-- ---------------------------------------------------------------------
insert into public.kb_articles(code, title, summary, steps, ci_code, priority_hint) values
  ('KB-001', 'Restablecer acceso con correo institucional',
   'Workaround estándar P4: restablecimiento de token de sesión para cuentas @untels.edu.pe.',
   array['Verificar que el correo termine en @untels.edu.pe.',
         'Enviar enlace de restablecimiento de contraseña desde el panel de autenticación.',
         'Pedir al usuario cerrar sesión, borrar datos de la app y volver a ingresar.',
         'Confirmar el acceso con el usuario y resolver el ticket.'], 'APP-MOVIL-EST', 4),
  ('KB-002', 'Activar ubicación de respaldo desde la app del conductor',
   'Workaround estándar P2: cuando el módulo GPS embarcado deja de emitir, se usa el GPS del teléfono del conductor.',
   array['Confirmar en el mapa del panel que la unidad figura "Sin señal".',
         'Pedir al conductor tocar "Activar GPS de respaldo" en el Modo Conductor.',
         'Publicar el aviso "Unidad en ruta" para los estudiantes de esa ruta.',
         'Verificar que la posición vuelve a actualizarse cada 5 s y registrar en la bitácora.',
         'Si el fallo se repite en el mismo tramo, derivar a Problem Management (RCA).'], 'GPS-BUS-02', 2),
  ('KB-003', 'Ajuste manual del indicador de aforo',
   'Workaround estándar P3: corregir desde el panel el semáforo de aforo cuando no coincide con la realidad.',
   array['Contactar al conductor para confirmar la ocupación real.',
         'Cambiar el aforo de la unidad desde el mapa en vivo del panel.',
         'Registrar el desfase en la bitácora para revisión del Change & Release Manager.'], 'APP-MOVIL-CON', 3),
  ('KB-004', 'Reinicio del servicio cloud y notificación masiva',
   'Workaround estándar P1: caída general del servidor o del mapa en hora punta.',
   array['Confirmar la caída desde el monitoreo del proveedor cloud.',
         'Reiniciar el servicio (o escalar a N3 si es falla del proveedor).',
         'Publicar un aviso masivo con la hora de salida confirmada de cada unidad.',
         'Informar de inmediato al Product Owner y a la Unidad de Transporte.'], 'SRV-CLOUD-01', 1)
on conflict (code) do update set title = excluded.title, summary = excluded.summary, steps = excluded.steps,
  ci_code = excluded.ci_code, priority_hint = excluded.priority_hint;

-- ---------------------------------------------------------------------
-- Catálogo de servicios filtrado por perfil (Tabla 8) + fuera de alcance (2.4)
-- ---------------------------------------------------------------------
insert into public.catalog_items(id, profile, name, description, type, category, requires_approval, ci_code, default_impact, kb_code, in_scope, out_of_scope_area, sort) values
  ('EST-01', 'estudiante', 'Recuperación de acceso @untels.edu.pe', 'No puedo ingresar a la app con mi correo institucional.', 'SOL', 'Accesos', false, 'APP-MOVIL-EST', 'bajo', 'KB-001', true, null, 1),
  ('EST-02', 'estudiante', 'Error en el mapa o en el aforo', 'El bus no aparece, la ETA no cuadra o el aforo no coincide.', 'INC', 'Mapa y aforo', false, 'APP-MOVIL-EST', 'bajo', 'KB-003', true, null, 2),
  ('EST-03', 'estudiante', 'Guía PDF de paraderos y horarios', 'Solicitar la guía oficial actualizada.', 'SOL', 'Información', false, 'PANEL-WEB-01', 'bajo', null, true, null, 3),
  ('CON-01', 'conductor', 'Módulo GPS del bus sin señal', 'La unidad dejó de actualizar su posición.', 'INC', 'Telemetría GPS', false, null, 'medio', 'KB-002', true, null, 1),
  ('CON-02', 'conductor', 'Soporte de Modo Conductor', 'Problemas para iniciar/finalizar ruta o marcar el aforo.', 'INC', 'App conductor', false, 'APP-MOVIL-CON', 'medio', 'KB-003', true, null, 2),
  ('CON-03', 'conductor', 'Recuperación de cuenta operativa', 'No puedo ingresar con mi cuenta de conductor.', 'SOL', 'Accesos', false, 'APP-MOVIL-CON', 'bajo', 'KB-001', true, null, 3),
  ('TRA-01', 'transporte', 'Modificación temporal de paraderos/rutas', 'Mover, agregar o quitar paraderos. Se arma desde el editor de rutas.', 'SOL', 'Rutas', true, 'PANEL-WEB-01', 'medio', null, true, null, 1),
  ('TRA-02', 'transporte', 'Alta o baja de conductor en la app', 'Habilitar o retirar la cuenta de un conductor y su unidad.', 'SOL', 'Conductores', true, 'APP-MOVIL-CON', 'bajo', null, true, null, 2),
  ('TRA-03', 'transporte', 'Reporte histórico de uso', 'Exportar uso del servicio por ruta y periodo.', 'SOL', 'Reportes', false, 'PANEL-WEB-01', 'bajo', null, true, null, 3),
  ('OUT-01', 'todos', 'Mantenimiento mecánico o averías físicas del bus', null, 'INC', 'Fuera de alcance', false, null, 'bajo', null, false, 'Unidad de Servicios Generales y Transporte (taller)', 10),
  ('OUT-02', 'todos', 'Contratación o sanciones a conductores', null, 'SOL', 'Fuera de alcance', false, null, 'bajo', null, false, 'Unidad de Servicios Generales y Transporte / Recursos Humanos', 11),
  ('OUT-03', 'todos', 'Presupuesto para nueva flota', null, 'SOL', 'Fuera de alcance', false, null, 'bajo', null, false, 'Dirección General de Administración', 12),
  ('OUT-04', 'todos', 'Cobertura del operador celular en teléfonos personales', null, 'INC', 'Fuera de alcance', false, null, 'bajo', null, false, 'Operador de telefonía del usuario', 13)
on conflict (id) do update set profile = excluded.profile, name = excluded.name, description = excluded.description,
  type = excluded.type, category = excluded.category, requires_approval = excluded.requires_approval, ci_code = excluded.ci_code,
  default_impact = excluded.default_impact, kb_code = excluded.kb_code, in_scope = excluded.in_scope,
  out_of_scope_area = excluded.out_of_scope_area, sort = excluded.sort;

-- ---------------------------------------------------------------------
-- Usuarios demo (Supabase Auth). Contraseña: UntelsBus2026!
-- ---------------------------------------------------------------------
do $$
declare
  u record;
begin
  for u in select * from (values
    ('00000000-0000-4000-a000-000000000001'::uuid, 'demo.estudiante@untels.edu.pe',  'Estudiante Demo',                  'estudiante',    null::text,                         null::text),
    ('00000000-0000-4000-a000-000000000002'::uuid, 'demo.conductor.a@untels.edu.pe', 'Conductor Ruta A',                 'conductor',     'Conductor · Unidad A',             'BUS-A'),
    ('00000000-0000-4000-a000-000000000003'::uuid, 'demo.conductor.b@untels.edu.pe', 'Conductor Ruta B',                 'conductor',     'Conductor · Unidad B',             'BUS-B'),
    ('00000000-0000-4000-a000-000000000004'::uuid, 'demo.transporte@untels.edu.pe',  'Unidad de Transporte',             'transporte',    'Servicios Generales y Transporte', null),
    ('00000000-0000-4000-a000-000000000005'::uuid, 'demo.mesa@untels.edu.pe',        'Jose Luis Alfaro Mendoza',         'mesa_ayuda',    'Service Desk & Incident Manager',  null),
    ('00000000-0000-4000-a000-000000000006'::uuid, 'demo.cambios@untels.edu.pe',     'Cristian Ismael Diaz Zarate',      'resolutor',     'Change & Release Manager',         null),
    ('00000000-0000-4000-a000-000000000007'::uuid, 'demo.problemas@untels.edu.pe',   'Oscar Manuel Nuñez Bustos',        'resolutor',     'Problem Manager',                  null),
    ('00000000-0000-4000-a000-000000000008'::uuid, 'demo.po@untels.edu.pe',          'Oliver Cusihuamán Sumaria',        'product_owner', 'Product Owner',                    null)
  ) as t(id, email, full_name, role, title, bus) loop
    if not exists (select 1 from auth.users where email = u.email) then
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
        extensions.crypt('UntelsBus2026!', extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', u.full_name),
        now(), now(), '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), u.id, u.id::text,
        jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now());
    end if;
    update public.profiles set full_name = u.full_name, role = u.role, title = u.title, bus_id = u.bus
     where email = u.email;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Historial de tickets (para que los KPIs tengan datos). Se limpia y recrea.
-- Quedan 2 incidentes recientes en GPS-BUS-02: el caso en vivo (INC-UBT-2026-009)
-- será el tercero y abrirá automáticamente un registro de problema.
-- ---------------------------------------------------------------------
delete from public.notifications;
delete from public.problems;
delete from public.tickets;
delete from public.alerts;

create or replace function pg_temp.seed_ticket(
  p_type text, p_num int, p_cat text, p_desc text, p_impact text, p_urgency text,
  p_req text, p_asg text, p_ago interval, p_status text, p_res_min int,
  p_rating int, p_kb text, p_ci text, p_channel text, p_level text, p_resolution text, p_comment text default null
) returns void language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
  v_req uuid; v_asg uuid; v_created timestamptz := now() - p_ago; v_prio int; v_cat public.catalog_items;
  v_res timestamptz; v_closed timestamptz; v_aname text; v_rname text;
begin
  select id, full_name into v_req, v_rname from public.profiles where email = p_req;
  select id, full_name into v_asg, v_aname from public.profiles where email = p_asg;
  select * into v_cat from public.catalog_items where id = p_cat;
  v_prio := public.calc_priority(p_impact, p_urgency);
  v_res := case when p_status in ('resuelto','cerrado') then v_created + make_interval(mins => p_res_min) end;
  v_closed := case when p_status = 'cerrado' then v_res + interval '2 hours' end;
  insert into public.tickets(id, code, num, type, catalog_id, category, title, description, channel, requester_id, contact,
    impact, urgency, priority, status, ci_code, assigned_to, support_level, sla_start, first_response_due, resolution_due,
    first_response_at, resolved_at, closed_at, resolution, kb_code, rating, rating_comment, approved_by, approved_at, created_at, updated_at)
  values (v_id, p_type || '-UBT-2026-' || lpad(p_num::text, 3, '0'), p_num, p_type, p_cat, v_cat.category, v_cat.name, p_desc,
    p_channel, v_req, p_req, p_impact, p_urgency, v_prio, p_status, p_ci, v_asg, p_level, v_created,
    v_created + make_interval(mins => public.sla_first_min(v_prio)), v_created + make_interval(mins => public.sla_res_min(v_prio)),
    case when v_asg is not null then v_created + make_interval(mins => greatest(1, public.sla_first_min(v_prio) / 2)) end,
    v_res, v_closed, p_resolution, p_kb, p_rating, p_comment,
    case when v_cat.requires_approval then (select id from public.profiles where role = 'transporte' limit 1) end,
    case when v_cat.requires_approval then v_created + interval '30 minutes' end,
    v_created, coalesce(v_closed, v_res, v_created));

  insert into public.ticket_events(ticket_id, actor_id, kind, message, to_status, created_at)
  values (v_id, v_req, 'creado', 'Registrado por ' || v_rname || ' vía ' || p_channel || '. Prioridad P' || v_prio || '.', 'nuevo', v_created);
  if v_cat.requires_approval then
    insert into public.ticket_events(ticket_id, kind, message, from_status, to_status, created_at)
    values (v_id, 'aprobado', 'Aprobado por la Unidad de Transporte', 'en_aprobacion', 'nuevo', v_created + interval '30 minutes');
  end if;
  if v_asg is not null then
    insert into public.ticket_events(ticket_id, kind, message, from_status, to_status, created_at)
    values (v_id, 'asignado', 'Asignado a ' || v_aname || ' (' || p_level || ').', 'nuevo', 'en_proceso',
            v_created + make_interval(mins => greatest(1, public.sla_first_min(v_prio) / 2)));
  end if;
  if v_res is not null then
    insert into public.ticket_events(ticket_id, actor_id, kind, message, from_status, to_status, created_at)
    values (v_id, v_asg, 'resuelto', p_resolution || coalesce(' (guía ' || p_kb || ')', ''), 'en_proceso', 'resuelto', v_res);
  end if;
  if v_closed is not null then
    insert into public.ticket_events(ticket_id, actor_id, kind, message, from_status, to_status, created_at)
    values (v_id, v_req, 'cerrado', 'Confirmado por el solicitante. Calificación: ' || p_rating || '/5', 'resuelto', 'cerrado', v_closed);
  end if;
end $$;

select pg_temp.seed_ticket('INC', 1, 'EST-02', 'Al abrir la app la Ruta A no cargaba en el mapa.', 'medio', 'media',
  'demo.estudiante@untels.edu.pe', 'demo.cambios@untels.edu.pe', interval '40 days', 'cerrado', 80, 4, null, 'APP-MOVIL-EST', 'app', 'N2',
  'Se corrigió la caché de rutas de la app y se publicó la versión 1.0.1.');
select pg_temp.seed_ticket('INC', 2, 'CON-01', 'La Unidad A dejó de enviar su posición a la altura del Puente Benavides.', 'medio', 'alta',
  'demo.conductor.a@untels.edu.pe', 'demo.problemas@untels.edu.pe', interval '20 days', 'cerrado', 18, 5, 'KB-002', 'GPS-BUS-01', 'app', 'N2',
  'Se activó la ubicación de respaldo y se publicó el aviso "Unidad en ruta".');
select pg_temp.seed_ticket('INC', 3, 'EST-02', 'El aforo marcaba Disponible pero el bus venía lleno.', 'medio', 'media',
  'demo.estudiante@untels.edu.pe', 'demo.mesa@untels.edu.pe', interval '15 days', 'cerrado', 45, 4, 'KB-003', 'APP-MOVIL-EST', 'app', 'N1',
  'Ajuste manual del aforo desde el panel y aviso al conductor.');
select pg_temp.seed_ticket('INC', 4, 'CON-01', 'La Unidad B perdió señal GPS en la Antigua Panamericana Sur.', 'medio', 'alta',
  'demo.conductor.b@untels.edu.pe', 'demo.problemas@untels.edu.pe', interval '12 days', 'cerrado', 17, 5, 'KB-002', 'GPS-BUS-02', 'app', 'N2',
  'Ubicación de respaldo activada desde la app del conductor.');
select pg_temp.seed_ticket('INC', 5, 'EST-02', 'El mapa no carga para nadie en hora punta.', 'alto', 'alta',
  'demo.estudiante@untels.edu.pe', 'demo.po@untels.edu.pe', interval '9 days', 'cerrado', 14, 5, 'KB-004', 'SRV-CLOUD-01', 'correo', 'N2',
  'Reinicio del servicio cloud y aviso masivo con hora de salida confirmada.');
select pg_temp.seed_ticket('INC', 6, 'CON-01', 'Otra vez sin señal GPS en la Unidad B, cerca del Óvalo Chepén.', 'medio', 'alta',
  'demo.conductor.b@untels.edu.pe', 'demo.problemas@untels.edu.pe', interval '5 days', 'cerrado', 23, 4, 'KB-002', 'GPS-BUS-02', 'app', 'N2',
  'Respaldo activado. Se tardó más de lo previsto en contactar al conductor.', 'Funcionó, pero demoró un poco.');
select pg_temp.seed_ticket('INC', 7, 'CON-02', 'El botón "Iniciar ruta" no respondía al primer toque.', 'bajo', 'alta',
  'demo.conductor.a@untels.edu.pe', 'demo.cambios@untels.edu.pe', interval '26 hours', 'resuelto', 40, null, null, 'APP-MOVIL-CON', 'app', 'N2',
  'Se ajustó el área táctil del botón en la versión 1.0.2.');
select pg_temp.seed_ticket('INC', 8, 'EST-02', 'La ETA del paradero San Juan sale 5 minutos adelantada.', 'bajo', 'media',
  'demo.estudiante@untels.edu.pe', 'demo.mesa@untels.edu.pe', interval '3 hours', 'en_proceso', null, null, null, 'APP-MOVIL-EST', 'app', 'N1', null);

select pg_temp.seed_ticket('SOL', 1, 'TRA-02', 'Alta del conductor de la Unidad B en la app.', 'bajo', 'media',
  'demo.transporte@untels.edu.pe', 'demo.mesa@untels.edu.pe', interval '25 days', 'cerrado', 180, 5, null, 'APP-MOVIL-CON', 'portal', 'N1',
  'Cuenta de conductor creada y vinculada a la Unidad B.');
select pg_temp.seed_ticket('SOL', 2, 'EST-01', 'No puedo entrar con mi correo institucional.', 'bajo', 'media',
  'demo.estudiante@untels.edu.pe', 'demo.mesa@untels.edu.pe', interval '18 days', 'cerrado', 25, 5, 'KB-001', 'APP-MOVIL-EST', 'app', 'N1',
  'Restablecimiento de token según KB-001.');
select pg_temp.seed_ticket('SOL', 3, 'EST-03', 'Necesito la guía de paraderos del turno mañana.', 'bajo', 'baja',
  'demo.estudiante@untels.edu.pe', 'demo.mesa@untels.edu.pe', interval '10 days', 'cerrado', 15, 5, null, 'PANEL-WEB-01', 'app', 'N1',
  'Se envió la guía PDF actualizada.');
select pg_temp.seed_ticket('SOL', 4, 'TRA-03', 'Reporte de uso de noviembre por ruta.', 'bajo', 'baja',
  'demo.transporte@untels.edu.pe', null, interval '2 hours', 'nuevo', null, null, null, 'PANEL-WEB-01', 'portal', 'N1', null);
