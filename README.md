# UntelsBus Tracker · Service Desk ITIL 4

App del transporte universitario de la UNTELS. Une en un solo producto la **app de transporte** (mapa en tiempo real, ETA, semáforo de aforo, avisos y Modo Conductor) con la **Mesa de Ayuda ITIL 4** (tickets, catálogo por perfil, SLA, KPIs, CMDB, base de conocimiento, problemas y cambios de rutas con aprobación).

- **Frontend:** React 18 + Vite + Tailwind + Leaflet (PWA instalable)
- **Backend:** Supabase (Postgres, Auth, Realtime, RLS)
- **GPS:** simulador de telemetría sobre las rutas A y B del turno mañana

---

## 1. Montaje en 15 minutos

### 1.1 Supabase

1. Crea el proyecto en Supabase. La configuración por defecto sirve. Marca **Enable RLS on new tables automatically**.
2. Abre **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y ejecútalo.
3. En otra query, pega [`supabase/seed.sql`](supabase/seed.sql) y ejecútalo. Esto crea las rutas, los paraderos, la CMDB, la base de conocimiento, el catálogo, las 8 cuentas demo y el historial de tickets.
4. Copia la **URL del proyecto** y la clave pública (**anon** o **publishable key**). Están en la sección de API keys / Connect del proyecto. **No uses la `service_role`/secret key en el frontend.**

### 1.2 Local

```bash
npm install
cp .env.example .env.local      # y pega tu URL y tu clave pública
npm run dev
```

### 1.3 GitHub + Vercel

1. Sube este código al repo (`git push`).
2. En Vercel: **Add New → Project →** importa el repo. Framework: Vite (lo detecta solo).
3. Agrega las variables de entorno `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DEMO_MODE=true` y `VITE_DEMO_PASSWORD=UntelsBus2026!`.
4. Despliega. Luego, en Supabase → **Authentication → URL Configuration**, pon la URL de Vercel como *Site URL* (para los correos de confirmación de cuentas nuevas).

---

## 2. Cuentas demo

Contraseña de todas: `UntelsBus2026!` (también hay botones de acceso rápido en el login).

| Perfil | Correo | Qué ve |
|---|---|---|
| Estudiante | demo.estudiante@untels.edu.pe | Mapa, ETA a su paradero, aforo, avisos, soporte |
| Conductor Unidad A | demo.conductor.a@untels.edu.pe | Modo Conductor de la Ruta A |
| Conductor Unidad B | demo.conductor.b@untels.edu.pe | Modo Conductor de la Ruta B (GPS-BUS-02) |
| Unidad de Transporte | demo.transporte@untels.edu.pe | Aprobaciones, editor de rutas, mapa, solicitudes |
| Mesa de Ayuda | demo.mesa@untels.edu.pe | Jose Luis Alfaro · Service Desk & Incident Manager |
| Change & Release | demo.cambios@untels.edu.pe | Cristian Diaz · aplica cambios de rutas |
| Problem Manager | demo.problemas@untels.edu.pe | Oscar Nuñez · GPS y RCA |
| Product Owner | demo.po@untels.edu.pe | Oliver Cusihuamán · KPIs y alertas de SLA |

Las cuentas reales se crean con **Crear cuenta** y solo aceptan `@untels.edu.pe` (lo valida la base de datos). Toda cuenta nueva entra como Estudiante y la Mesa de Ayuda le asigna otro perfil en **Usuarios**.

**Para reiniciar la demo** vuelve a ejecutar `seed.sql`: borra los tickets y deja el historial inicial.

---

## 3. Guion de la demostración (caso INC-UBT-2026-009)

Abre el **Conductor Unidad B** en el celular y la **Mesa de Ayuda** en la laptop (y si puedes, el **Estudiante** en otra pestaña).

1. **Conductor** → *Iniciar ruta*. El estudiante recibe "¡Tu bus salió!" y ve el bus moverse, la ETA y el aforo.
2. **Mesa de Ayuda → Mapa en vivo** → en la Unidad B, *Simular falla GPS*. A los 15 s el bus figura **Sin señal** en todas las pantallas.
3. **Conductor** → *Reportar falla* → "Módulo GPS del bus sin señal", urgencia *El bus sale en menos de 30 min*. Se registra **INC-UBT-2026-009**, P2, vinculado a **GPS-BUS-02**, SLA de 20 min. Como es el 3.er incidente del mismo CI en 30 días, **se abre solo un registro de problema** para el Problem Manager.
4. **Mesa de Ayuda → Bandeja** → abre el ticket → *Asignar* (sugiere a Oscar Nuñez por el CI).
5. **Conductor** → *Activar GPS de respaldo* (KB-002). El bus vuelve a moverse y los estudiantes ven el aviso "Unidad en ruta".
6. **Problem Manager** (o la Mesa) → *Resolver* con la guía KB-002. El conductor recibe la notificación.
7. **Conductor** → *Soporte* → abre el ticket → califica con 5 estrellas → **Cerrado**. Los KPIs se actualizan en vivo.
8. Extra: **Problemas (RCA)** muestra el registro del GPS-BUS-02 con sus 3 incidentes.

Flujo con aprobación (opcional): **Transporte → Editor de rutas** → mueve un paradero → *Enviar solicitud* (TRA-01) → *Aprobar* → **Mesa** asigna a Cristian → **Change & Release** → *Aplicar cambio*. El mapa de todos se actualiza y los estudiantes reciben un aviso.

Consejo: en **Mapa en vivo** puedes cambiar la velocidad del simulador (x1 a x40). A x10 la Ruta A dura ~6 min.

---

## 4. Qué implementa del informe

| Informe | En la app |
|---|---|
| Utilidad (mapa, ETA, aforo, alertas) | `/app` del estudiante, avisos y notificaciones |
| Modo Conductor | Inicio/fin de ruta, aforo, GPS de respaldo, reporte de fallas |
| Catálogo filtrado por perfil (Tabla 8) | `catalog_items` + validación en `create_ticket` |
| Fuera de alcance (2.4) | Visible en el catálogo, la BD rechaza su registro |
| Matriz impacto × urgencia y SLA (Tablas 9 y 10) | `calc_priority`, `sla_start_at`, temporizadores en vivo |
| 5 estados / 8 etapas (Tabla 5) | Flujo visual del ticket y RPCs por etapa |
| Aprobación condicional | `approve_ticket` (solo Unidad de Transporte; los incidentes nunca pasan por aprobación) |
| Escalamiento N1/N2/N3, 75 % SLA, P1 inmediato | `escalate_ticket`, `check_sla_alerts`, avisos al PO |
| Reapertura, rechazo, cierre automático 48 h | `reopen_ticket`, `approve_ticket`, `auto_close_tickets` |
| 3 incidentes en un CI → problema | Regla en `create_ticket` + página Problemas |
| CMDB (Tabla 11) y KB-001 a KB-004 | Páginas CMDB y Base de conocimiento |
| KPIs (Tabla 13) | Indicadores: SLA, MTTR, FCR, CSAT, por estado y por CI |
| Change Enablement | Editor de rutas → TRA-01 → aprobación → `apply_route_change` |
| Ley 29733 | Solo correo institucional, no se guarda la ubicación de estudiantes |

## 5. Limitaciones conocidas

- **GPS simulado.** La posición la genera el simulador según la hora de inicio y la velocidad; lo ejecutan la app del conductor y el Mapa en vivo del panel.
- **Notificaciones.** Son notificaciones del sistema mientras la app está abierta o en segundo plano. Para push con la app cerrada falta un servidor Web Push (Edge Function + VAPID). En iPhone solo funcionan con la PWA instalada en la pantalla de inicio.
- **Coordenadas de paraderos aproximadas.** Se corrigen desde el Editor de rutas. El trazado por calles se calcula con el servicio público de OSRM y se guarda en la base.
- **Reloj del SLA simplificado.** Un P3/P4 registrado fuera del horario (lun–sáb, 06:00–21:00) empieza a contar en la siguiente jornada, pero el reloj no se pausa a mitad de un ticket.
- **Cierre automático y alertas de SLA.** Se ejecutan cuando el panel de TI está abierto. Para producción, programarlos con `pg_cron`:
  ```sql
  select cron.schedule('ubt-sla', '* * * * *', 'select public.check_sla_alerts(); select public.auto_close_tickets();');
  ```
- **Modo demo.** Los botones de cuentas demo exponen su contraseña en el frontend. En producción pon `VITE_DEMO_MODE=false` y elimina esas cuentas.
