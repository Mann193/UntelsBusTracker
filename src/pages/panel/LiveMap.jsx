import { useState } from 'react'
import { Play, Square, RotateCcw, SatelliteDish, Smartphone, Megaphone, Zap, WifiOff, Wifi, Users, Radio, X } from 'lucide-react'
import { useAlerts, useBuses, useNow, useRoutes, useSimulator } from '../../lib/live'
import { busSignal, distanceAlong, simProgress } from '../../lib/geo'
import { rpc } from '../../lib/supabase'
import { useToast } from '../../lib/toast'
import { useAuth } from '../../lib/auth'
import { isStaff } from '../../lib/constants'
import { fmtDur, hhmm, timeAgo } from '../../lib/format'
import BusMap from '../../components/BusMap'
import { Spinner } from '../../components/ui'

export default function LiveMap() {
  const { profile } = useAuth()
  const { routes, loading } = useRoutes()
  const buses = useBuses(routes)
  const alerts = useAlerts()
  const now = useNow(2000)
  const toast = useToast()
  const [simOn, setSimOn] = useState(true)
  const [focus, setFocus] = useState(null)
  useSimulator(buses, { enabled: simOn })

  const act = async (fn, args, msg) => {
    try { await rpc(fn, args); if (msg) toast(msg) } catch (e) { toast(e.message, 'error') }
  }

  if (loading) return <div className="grid place-items-center py-20"><Spinner className="w-8 h-8" /></div>

  return (
    <div className="max-w-7xl space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><h1 className="text-2xl font-extrabold">Mapa en vivo</h1><p className="text-slate-500">Telemetría de las unidades cada 5 segundos.</p></div>
        <label className="ml-auto flex items-center gap-2 text-sm font-semibold bg-white border border-slate-200 rounded-xl px-3 py-2 cursor-pointer">
          <input type="checkbox" checked={simOn} onChange={(e) => setSimOn(e.target.checked)} className="accent-brand-600" />
          <Radio className="w-4 h-4 text-brand-600" /> Simulador GPS activo en esta pestaña
        </label>
      </div>

      <div className="grid lg:grid-cols-[1fr_380px] gap-4">
        <div className="card overflow-hidden h-[460px] lg:h-[640px] relative">
          <BusMap routes={routes} buses={buses} focus={focus} now={now} />
          <div className="absolute top-3 left-3 z-[500] flex bg-white rounded-xl shadow-card p-1 text-sm font-semibold">
            <button onClick={() => setFocus(null)} className={`px-3 py-1 rounded-lg ${!focus ? 'bg-brand-600 text-white' : 'text-slate-500'}`}>Todas</button>
            {routes.map((r) => <button key={r.id} onClick={() => setFocus(r.id)} className={`px-3 py-1 rounded-lg ${focus === r.id ? 'text-white' : 'text-slate-500'}`} style={focus === r.id ? { background: r.color } : {}}>Ruta {r.id}</button>)}
          </div>
        </div>

        <div className="space-y-3">
          {buses.map((b) => <BusCard key={b.id} b={b} now={now} act={act} canSim={isStaff(profile.role) || profile.role === 'transporte'} />)}
          <AlertBox routes={routes} alerts={alerts} act={act} />
        </div>
      </div>
    </div>
  )
}

function BusCard({ b, now, act, canSim }) {
  const r = b._route
  if (!r) return null
  const sig = busSignal(b, now)
  const dist = b.lat != null ? distanceAlong(r.path, [b.lat, b.lng]) : 0
  const pct = r.path.total ? Math.min(1, dist / r.path.total) : 0
  const next = r.stops.find((s) => s.dist > dist + 30)
  const setSpeed = (v) => act('set_sim_speed', { p_bus: b.id, p_speed: v, p_progress: Math.min(simProgress(b), r.path.total) })
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl grid place-items-center text-white font-extrabold" style={{ background: r.color }}>{r.id}</div>
        <div className="flex-1 min-w-0">
          <div className="font-bold">{b.label} <span className="font-mono text-xs text-slate-400">{b.gps_ci}</span></div>
          <div className="text-xs text-slate-500 truncate">{r.name}</div>
        </div>
        <SignalChip sig={sig} b={b} now={now} />
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs">
        <span className={`chip ${b.status === 'en_ruta' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{{ sin_iniciar: 'Sin iniciar', en_ruta: 'En ruta', finalizada: 'Finalizada' }[b.status]}</span>
        <button onClick={() => act('update_bus', { p_bus: b.id, p_occupancy: b.occupancy === 'lleno' ? 'disponible' : 'lleno' }, 'Aforo ajustado (KB-003)')}
          className={`chip ${b.occupancy === 'lleno' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`} title="Ajuste manual del aforo">
          <Users className="w-3 h-3" />{b.occupancy === 'lleno' ? 'Lleno' : 'Disponible'}
        </button>
        {b.gps_source === 'respaldo' && <span className="chip bg-amber-100 text-amber-800"><Smartphone className="w-3 h-3" />Respaldo</span>}
      </div>
      {b.status === 'en_ruta' && (
        <>
          <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full" style={{ width: `${pct * 100}%`, background: r.color }} /></div>
          <div className="text-xs text-slate-500 mt-1.5">{Math.round(pct * 100)} % · {next ? `próximo: ${next.name} (${hhmm(next.scheduled_time)})` : 'llegando a UNTELS'}</div>
        </>
      )}
      {b.notice && <div className="mt-2 text-xs rounded-lg bg-amber-50 text-amber-900 p-2 flex gap-2"><Megaphone className="w-3.5 h-3.5 shrink-0" /><span className="flex-1">{b.notice}</span><button onClick={() => act('update_bus', { p_bus: b.id, p_clear_notice: true })}><X className="w-3.5 h-3.5" /></button></div>}

      {canSim && (
        <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Controles de demostración</div>
          <div className="flex flex-wrap gap-1.5">
            {b.status !== 'en_ruta'
              ? <button className="btn-lime !py-1.5 !px-3 text-xs" onClick={() => act('update_bus', { p_bus: b.id, p_status: b.status === 'finalizada' ? 'sin_iniciar' : 'en_ruta' }, b.status === 'finalizada' ? 'Unidad reiniciada' : 'Ruta iniciada')}>
                  {b.status === 'finalizada' ? <><RotateCcw className="w-3.5 h-3.5" /> Reiniciar</> : <><Play className="w-3.5 h-3.5" /> Iniciar</>}
                </button>
              : <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => act('update_bus', { p_bus: b.id, p_status: 'sin_iniciar' }, 'Unidad reiniciada')}><Square className="w-3.5 h-3.5" /> Detener y reiniciar</button>}
            {b.status === 'en_ruta' && b.gps_source === 'modulo' && !b.signal_lost && (
              <button className="btn-danger !py-1.5 !px-3 text-xs" onClick={() => act('update_bus', { p_bus: b.id, p_signal_lost: true }, `Falla simulada en ${b.gps_ci}`)}><WifiOff className="w-3.5 h-3.5" /> Simular falla GPS</button>
            )}
            {(b.signal_lost || b.gps_source === 'respaldo') && (
              <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => act('update_bus', { p_bus: b.id, p_signal_lost: false, p_gps_source: 'modulo', p_clear_notice: true }, 'Módulo GPS restablecido')}><Wifi className="w-3.5 h-3.5" /> Restablecer módulo</button>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <Zap className="w-3.5 h-3.5 text-slate-400" /><span className="text-slate-500">Velocidad</span>
            {[1, 5, 10, 20, 40].map((v) => (
              <button key={v} onClick={() => setSpeed(v)} className={`px-2 py-1 rounded-lg font-semibold ${Number(b.sim_speed) === v ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>x{v}</button>
            ))}
          </div>
          <div className="text-[11px] text-slate-400">A x{Number(b.sim_speed)} el recorrido dura ~{Math.max(1, Math.round(r.durationSec / Number(b.sim_speed) / 60))} min.</div>
        </div>
      )}
    </div>
  )
}

function SignalChip({ sig, b, now }) {
  if (sig === 'off') return <span className="chip bg-slate-100 text-slate-500"><SatelliteDish className="w-3 h-3" />Inactivo</span>
  if (sig === 'lost') return <span className="chip bg-red-100 text-red-700"><WifiOff className="w-3 h-3" />Sin señal {b.last_seen ? fmtDur(now - new Date(b.last_seen).getTime()) : ''}</span>
  return <span className="chip bg-emerald-100 text-emerald-700"><SatelliteDish className="w-3 h-3" />{timeAgo(b.last_seen).replace('hace ', '')}</span>
}

function AlertBox({ routes, alerts, act }) {
  const [route, setRoute] = useState('')
  const [msg, setMsg] = useState('')
  const [level, setLevel] = useState('info')
  return (
    <div className="card p-4">
      <div className="font-bold flex items-center gap-2 mb-2"><Megaphone className="w-4 h-4" /> Aviso a estudiantes</div>
      <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); await act('publish_alert', { p_route: route, p_message: msg, p_level: level }, 'Aviso publicado'); setMsg('') }}>
        <div className="grid grid-cols-2 gap-2">
          <select className="input" value={route} onChange={(e) => setRoute(e.target.value)}><option value="">Todas las rutas</option>{routes.map((r) => <option key={r.id} value={r.id}>Ruta {r.id}</option>)}</select>
          <select className="input" value={level} onChange={(e) => setLevel(e.target.value)}><option value="info">Informativo</option><option value="alerta">Alerta</option><option value="critica">Crítico</option></select>
        </div>
        <textarea className="input" rows={2} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Ej.: La Unidad A sale 07:05 por congestión en Javier Prado." />
        <button className="btn-dark w-full" disabled={!msg.trim()}>Publicar aviso</button>
      </form>
      {alerts.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {alerts.slice(0, 4).map((a) => (
            <div key={a.id} className="text-xs flex gap-2 items-start bg-slate-50 rounded-lg p-2">
              <span className="flex-1">{a.route_id ? `[${a.route_id}] ` : ''}{a.message}</span>
              <button onClick={() => act('dismiss_alert', { p_alert: a.id })} title="Retirar aviso"><X className="w-3.5 h-3.5 text-slate-400" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
