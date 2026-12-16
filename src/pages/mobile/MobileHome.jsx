import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bus, Clock, MapPin, Megaphone, Navigation, SatelliteDish, Users, Play, Square, RotateCcw,
  AlertTriangle, Smartphone, LifeBuoy, Bell, CheckCircle2, Zap,
} from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useAlerts, useBuses, useNow, useRoutes, useSimulator } from '../../lib/live'
import { busSignal, distanceAlong } from '../../lib/geo'
import { rpc } from '../../lib/supabase'
import { useToast } from '../../lib/toast'
import { systemNotify, notifPermission, enableNotifications } from '../../lib/notify'
import { hhmm, fmtDur, timeAgo } from '../../lib/format'
import BusMap from '../../components/BusMap'
import { Spinner } from '../../components/ui'

export default function MobileHome() {
  const { profile } = useAuth()
  return profile.role === 'conductor' ? <DriverHome /> : <StudentHome />
}

const store = {
  get: (k, d) => { try { return localStorage.getItem(k) ?? d } catch { return d } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch { /* sin almacenamiento */ } },
}

// Posición del bus sobre la ruta y ETA a un paradero
function busMetrics(bus, route, stop) {
  if (!bus || !route) return {}
  const busDist = bus.lat != null ? distanceAlong(route.path, [bus.lat, bus.lng]) : 0
  const factor = route.speed * Number(bus.sim_speed || 1)
  const next = route.stops.find((s) => s.dist > busDist + 30)
  const out = { busDist, next, pct: route.path.total ? Math.min(1, busDist / route.path.total) : 0 }
  if (stop) {
    const remaining = stop.dist - busDist
    out.passed = remaining < -40
    out.etaSec = Math.max(0, remaining / factor)
  }
  return out
}

/* ------------------------------ ESTUDIANTE ------------------------------ */
function StudentHome() {
  const { routes, loading } = useRoutes()
  const buses = useBuses(routes)
  const alerts = useAlerts()
  const toast = useToast()
  const now = useNow(2000)
  const [routeId, setRouteId] = useState(store.get('ubt.route', 'A'))
  const [stopId, setStopId] = useState(store.get('ubt.stop', ''))
  const [perm, setPerm] = useState(notifPermission())

  const route = routes.find((r) => r.id === routeId) || routes[0]
  const bus = buses.find((b) => b.route_id === route?.id)
  const stop = route?.stops.find((s) => String(s.id) === String(stopId))
  const m = busMetrics(bus, route, stop)
  const sig = bus ? busSignal(bus, now) : 'off'
  const routeAlerts = alerts.filter((a) => !a.route_id || a.route_id === route?.id)

  useEffect(() => { store.set('ubt.route', routeId) }, [routeId])
  useEffect(() => { store.set('ubt.stop', stopId) }, [stopId])

  // Avisos al cambiar el estado de las unidades
  const prev = useRef({})
  useEffect(() => {
    for (const b of buses) {
      const p = prev.current[b.id]
      if (p && b.route_id === routeId) {
        if (p.status !== 'en_ruta' && b.status === 'en_ruta') { toast(`La ${b.label} inició la Ruta ${b.route_id}.`, 'info', '¡Tu bus salió!'); systemNotify('¡Tu bus salió!', `La ${b.label} inició la Ruta ${b.route_id}.`, '/app') }
        if (p.occupancy !== 'lleno' && b.occupancy === 'lleno') { toast(`La ${b.label} viene llena.`, 'info', 'Aforo completo'); systemNotify('Aforo completo', `La ${b.label} viene llena.`, '/app') }
        if (!p.notice && b.notice) { toast(b.notice, 'info', b.label); systemNotify(b.label, b.notice, '/app') }
      }
      prev.current[b.id] = { status: b.status, occupancy: b.occupancy, notice: b.notice }
    }
  }, [buses, routeId, toast])
  const seenAlerts = useRef(null)
  useEffect(() => {
    if (seenAlerts.current === null) { seenAlerts.current = new Set(alerts.map((a) => a.id)); return }
    for (const a of alerts) if (!seenAlerts.current.has(a.id)) {
      seenAlerts.current.add(a.id)
      if (!a.route_id || a.route_id === routeId) { toast(a.message, 'info', 'Aviso del transporte'); systemNotify('Aviso del transporte', a.message, '/app/avisos') }
    }
  }, [alerts, routeId, toast])

  if (loading || !route) return <div className="h-full grid place-items-center"><Spinner className="w-8 h-8" /></div>

  return (
    <div className="h-full flex flex-col">
      <div className="relative h-[46vh] min-h-[300px] shrink-0">
        <BusMap routes={routes} buses={buses} focus={route.id} highlightStop={stop?.id} now={now} />
        <div className="absolute top-3 inset-x-3 z-[500] flex items-center gap-2">
          <div className="flex bg-white rounded-2xl shadow-card p-1">
            {routes.map((r) => (
              <button key={r.id} onClick={() => { setRouteId(r.id); setStopId('') }}
                className={`px-3.5 py-1.5 rounded-xl text-sm font-bold ${r.id === route.id ? 'text-white' : 'text-slate-500'}`}
                style={r.id === route.id ? { background: r.color } : {}}>Ruta {r.id}</button>
            ))}
          </div>
          {perm !== 'granted' && perm !== 'unsupported' && (
            <button onClick={async () => setPerm(await enableNotifications())} className="ml-auto bg-white rounded-2xl shadow-card p-2.5" aria-label="Activar notificaciones">
              <Bell className="w-5 h-5 text-brand-600" />
            </button>
          )}
        </div>
      </div>

      <div className="-mt-6 relative z-[600] bg-slate-50 rounded-t-3xl px-4 pt-3 pb-4 space-y-3 flex-1">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 mx-auto" />
        <div>
          <div className="text-xs font-semibold text-slate-500">Ruta {route.id} · Turno {route.shift.toLowerCase()}</div>
          <div className="font-extrabold text-lg leading-tight">{route.name}</div>
        </div>

        {routeAlerts.slice(0, 2).map((a) => (
          <div key={a.id} className={`rounded-2xl p-3 flex gap-2.5 text-sm ${a.level === 'critica' ? 'bg-red-50 text-red-900' : a.level === 'alerta' ? 'bg-amber-50 text-amber-900' : 'bg-brand-50 text-brand-900'}`}>
            <Megaphone className="w-4 h-4 mt-0.5 shrink-0" /><span>{a.message}</span>
          </div>
        ))}
        {bus?.notice && bus.status === 'en_ruta' && (
          <div className="rounded-2xl p-3 flex gap-2.5 text-sm bg-amber-50 text-amber-900"><SatelliteDish className="w-4 h-4 mt-0.5 shrink-0" /><span>{bus.notice}</span></div>
        )}

        {/* Estado de la unidad */}
        <div className="card p-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl grid place-items-center text-white" style={{ background: route.color }}><Bus className="w-5 h-5" /></div>
            <div className="flex-1 min-w-0">
              <div className="font-bold">{bus?.label || 'Sin unidad'}</div>
              <BusStatusLine bus={bus} sig={sig} now={now} route={route} next={m.next} />
            </div>
            <Occupancy bus={bus} />
          </div>
          {bus?.status === 'en_ruta' && (
            <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${m.pct * 100}%`, background: route.color }} /></div>
          )}
        </div>

        {/* Mi paradero */}
        <div className="card p-4">
          <label className="label flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Mi paradero</label>
          <select className="input" value={stopId} onChange={(e) => setStopId(e.target.value)}>
            <option value="">Elige tu paradero…</option>
            {route.stops.map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name} · {hhmm(s.scheduled_time)}</option>)}
          </select>
          {stop && <Eta bus={bus} m={m} stop={stop} sig={sig} />}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Link to="/app/soporte/nuevo" className="card p-3.5 flex items-center gap-2.5 text-sm font-semibold"><LifeBuoy className="w-5 h-5 text-brand-600" /> Reportar un problema</Link>
          <Link to="/guia" className="card p-3.5 flex items-center gap-2.5 text-sm font-semibold"><Clock className="w-5 h-5 text-brand-600" /> Horarios y guía PDF</Link>
        </div>
      </div>
    </div>
  )
}

function BusStatusLine({ bus, sig, now, route, next }) {
  if (!bus) return null
  if (bus.status === 'sin_iniciar') return <div className="text-sm text-slate-500">Aún no inicia · salida {hhmm(route.stops[0]?.scheduled_time)}</div>
  if (bus.status === 'finalizada') return <div className="text-sm text-slate-500">Recorrido finalizado</div>
  if (sig === 'lost') return <div className="text-sm text-red-600 font-semibold flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Sin señal GPS · hace {fmtDur(now - new Date(bus.last_seen).getTime())}</div>
  return (
    <div className="text-sm text-emerald-700 font-semibold flex items-center gap-1.5">
      <span className="relative flex w-2 h-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex rounded-full w-2 h-2 bg-emerald-500" /></span>
      En ruta{next ? ` · próximo: ${next.name.split('(')[0].trim()}` : ''}{sig === 'backup' ? ' · respaldo' : ''}
    </div>
  )
}

function Occupancy({ bus }) {
  if (!bus) return null
  const full = bus.occupancy === 'lleno'
  return (
    <div className={`rounded-2xl px-3 py-2 text-center ${full ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
      <Users className="w-4 h-4 mx-auto" />
      <div className="text-[11px] font-bold mt-0.5">{full ? 'Lleno' : 'Disponible'}</div>
    </div>
  )
}

function Eta({ bus, m, stop, sig }) {
  if (!bus) return null
  let big, small
  if (bus.status === 'sin_iniciar') { big = hhmm(stop.scheduled_time); small = 'Hora programada en tu paradero. Te avisamos cuando salga.' }
  else if (bus.status === 'finalizada') { big = '—'; small = 'La unidad ya terminó el recorrido.' }
  else if (m.passed) { big = 'Ya pasó'; small = 'El bus ya pasó por tu paradero.' }
  else {
    const min = Math.round(m.etaSec / 60)
    big = min <= 0 ? 'Llegando' : `${min} min`
    small = sig === 'lost' ? 'Estimado con la última posición conocida.' : `Programado: ${hhmm(stop.scheduled_time)}`
  }
  return (
    <div className="mt-3 rounded-2xl bg-brand-950 text-white p-4 flex items-center gap-4">
      <Navigation className="w-7 h-7 text-lime-400" />
      <div className="flex-1">
        <div className="text-xs text-brand-200">Llegada estimada (ETA)</div>
        <div className="text-3xl font-extrabold tracking-tight">{big}</div>
        <div className="text-xs text-brand-200 mt-0.5">{small}</div>
      </div>
      {Number(bus.sim_speed) > 1 && bus.status === 'en_ruta' && <span className="chip bg-white/10 text-brand-100"><Zap className="w-3 h-3" />x{Number(bus.sim_speed)}</span>}
    </div>
  )
}

/* ------------------------------ CONDUCTOR ------------------------------ */
function DriverHome() {
  const { profile } = useAuth()
  const { routes, loading } = useRoutes()
  const buses = useBuses(routes)
  const toast = useToast()
  const now = useNow(2000)
  const [busy, setBusy] = useState(false)
  const bus = buses.find((b) => b.id === profile.bus_id)
  const route = routes.find((r) => r.id === bus?.route_id)
  useSimulator(buses, { enabled: !!bus, onlyBus: bus?.id })
  const sig = bus ? busSignal(bus, now) : 'off'
  const m = useMemo(() => busMetrics(bus, route, null), [bus, route])

  const act = async (args, msg) => {
    setBusy(true)
    try { await rpc('update_bus', { p_bus: bus.id, ...args }); if (msg) toast(msg) }
    catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  if (!profile.bus_id) return <div className="p-6 text-center text-slate-500">Tu cuenta de conductor aún no tiene una unidad asignada. Pide el alta a la Unidad de Transporte.</div>
  if (loading || !bus || !route) return <div className="h-full grid place-items-center"><Spinner className="w-8 h-8" /></div>

  const moduleDown = bus.status === 'en_ruta' && bus.gps_source === 'modulo' && (bus.signal_lost || sig === 'lost')

  return (
    <div className="p-4 space-y-3">
      <header className="pt-2 flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl grid place-items-center text-white text-lg font-extrabold" style={{ background: route.color }}>{route.id}</div>
        <div>
          <div className="text-xs font-semibold text-slate-500">Modo Conductor · {profile.full_name}</div>
          <div className="font-extrabold text-lg leading-tight">{bus.label} · Ruta {route.id}</div>
        </div>
      </header>

      <div className="rounded-3xl overflow-hidden h-48 card"><BusMap routes={[route]} buses={[bus]} focus={route.id} now={now} /></div>

      {/* Ruta */}
      <div className="card p-4">
        {bus.status === 'sin_iniciar' && (
          <>
            <div className="text-sm text-slate-500 mb-3">Salida programada {hhmm(route.stops[0].scheduled_time)} desde {route.stops[0].name}.</div>
            <button disabled={busy} onClick={() => act({ p_status: 'en_ruta' }, 'Ruta iniciada. Los estudiantes ya ven tu unidad.')} className="btn-lime w-full py-5 text-lg rounded-2xl"><Play className="w-6 h-6" /> Iniciar ruta</button>
          </>
        )}
        {bus.status === 'en_ruta' && (
          <>
            <div className="flex items-center justify-between text-sm mb-2"><span className="font-semibold">En ruta · {Math.round(m.pct * 100)} %</span><span className="text-slate-500">desde {timeAgo(bus.started_at).replace('hace ', '')}</span></div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-3"><div className="h-full rounded-full" style={{ width: `${m.pct * 100}%`, background: route.color }} /></div>
            {m.next && <div className="text-sm mb-3"><span className="text-slate-500">Próximo paradero:</span> <b>{m.next.name}</b> · {hhmm(m.next.scheduled_time)}</div>}
            <button disabled={busy} onClick={() => act({ p_status: 'finalizada' }, 'Ruta finalizada')} className="btn-dark w-full py-4 rounded-2xl"><Square className="w-5 h-5" /> Finalizar ruta</button>
          </>
        )}
        {bus.status === 'finalizada' && (
          <>
            <div className="flex items-center gap-2 text-emerald-700 font-semibold mb-3"><CheckCircle2 className="w-5 h-5" /> Recorrido finalizado</div>
            <button disabled={busy} onClick={() => act({ p_status: 'sin_iniciar' }, 'Unidad lista para una nueva salida')} className="btn-ghost w-full py-3"><RotateCcw className="w-4 h-4" /> Preparar nueva salida</button>
          </>
        )}
      </div>

      {/* Aforo */}
      <div className="card p-4">
        <div className="label">Estado de ocupación</div>
        <div className="grid grid-cols-2 gap-2">
          <button disabled={busy} onClick={() => act({ p_occupancy: 'disponible' })}
            className={`rounded-2xl py-5 font-extrabold text-lg border-2 transition ${bus.occupancy === 'disponible' ? 'bg-emerald-500 text-white border-emerald-500' : 'border-slate-200 text-slate-400'}`}>Disponible</button>
          <button disabled={busy} onClick={() => act({ p_occupancy: 'lleno' })}
            className={`rounded-2xl py-5 font-extrabold text-lg border-2 transition ${bus.occupancy === 'lleno' ? 'bg-red-500 text-white border-red-500' : 'border-slate-200 text-slate-400'}`}>Lleno</button>
        </div>
      </div>

      {/* GPS */}
      <div className={`card p-4 ${moduleDown ? 'border-red-200 bg-red-50' : ''}`}>
        <div className="flex items-center gap-3">
          {bus.gps_source === 'respaldo' ? <Smartphone className="w-6 h-6 text-amber-600" /> : <SatelliteDish className={`w-6 h-6 ${moduleDown ? 'text-red-600' : 'text-emerald-600'}`} />}
          <div className="flex-1">
            <div className="font-bold">{bus.gps_source === 'respaldo' ? 'GPS de respaldo (teléfono)' : moduleDown ? 'Módulo GPS sin señal' : `Módulo GPS ${bus.gps_ci}`}</div>
            <div className="text-xs text-slate-500">{bus.status !== 'en_ruta' ? 'Se activa al iniciar la ruta' : sig === 'lost' ? 'Los estudiantes no ven tu posición' : `Última posición ${timeAgo(bus.last_seen)}`}</div>
          </div>
        </div>
        {moduleDown && (
          <div className="mt-3 space-y-2">
            <button disabled={busy} onClick={() => act({ p_gps_source: 'respaldo', p_notice: 'Unidad en ruta: el bus sigue su recorrido con ubicación de respaldo.' }, 'Respaldo activado (KB-002)')} className="btn-primary w-full py-3"><Smartphone className="w-4 h-4" /> Activar GPS de respaldo</button>
            <Link to="/app/soporte/nuevo" className="btn-ghost w-full"><LifeBuoy className="w-4 h-4" /> Reportar falla a la Mesa de Ayuda</Link>
          </div>
        )}
      </div>
      {!moduleDown && <Link to="/app/soporte/nuevo" className="btn-ghost w-full py-3"><LifeBuoy className="w-4 h-4" /> Reportar una falla</Link>}
    </div>
  )
}
