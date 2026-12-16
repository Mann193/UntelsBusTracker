import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Marker, Polyline } from 'react-leaflet'
import L from 'leaflet'
import { ArrowUp, ArrowDown, Trash2, PlusCircle, Send, RotateCcw, MousePointerClick } from 'lucide-react'
import { useRoutes } from '../../lib/live'
import { rpc } from '../../lib/supabase'
import { useToast } from '../../lib/toast'
import { hhmm } from '../../lib/format'
import { URGENCY } from '../../lib/constants'
import BusMap from '../../components/BusMap'
import { Spinner } from '../../components/ui'

const numIcon = (n, color, active) => L.divIcon({
  className: '', iconSize: [28, 28], iconAnchor: [14, 14],
  html: `<div style="width:28px;height:28px;border-radius:99px;background:${active ? '#120F3D' : color};color:#fff;font-weight:800;font-size:12px;display:grid;place-items:center;border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,.3)">${n}</div>`,
})

export default function RouteEditor() {
  const { routes, loading } = useRoutes()
  const toast = useToast()
  const nav = useNavigate()
  const [routeId, setRouteId] = useState('A')
  const [stops, setStops] = useState([])
  const [adding, setAdding] = useState(false)
  const [sel, setSel] = useState(null)
  const [reason, setReason] = useState('')
  const [urgency, setUrgency] = useState('media')
  const [busy, setBusy] = useState(false)
  const route = routes.find((r) => r.id === routeId)

  const reset = () => { if (route) setStops(route.stops.map((s) => ({ name: s.name, scheduled_time: hhmm(s.scheduled_time), lat: s.lat, lng: s.lng }))); setSel(null) }
  useEffect(reset, [routeId, route?.stops.length, route?.updated_at]) // eslint-disable-line

  const changes = useMemo(() => {
    if (!route) return 0
    const orig = route.stops
    if (orig.length !== stops.length) return Math.abs(orig.length - stops.length) || 1
    return stops.filter((s, i) => s.name !== orig[i].name || s.scheduled_time !== hhmm(orig[i].scheduled_time) || Math.abs(s.lat - orig[i].lat) > 1e-6 || Math.abs(s.lng - orig[i].lng) > 1e-6).length
  }, [stops, route])

  const update = (i, patch) => setStops((xs) => xs.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i, d) => setStops((xs) => { const c = [...xs]; const j = i + d; if (j < 0 || j >= c.length) return c; [c[i], c[j]] = [c[j], c[i]]; return c })
  const remove = (i) => setStops((xs) => xs.filter((_, j) => j !== i))
  const addAt = ([lat, lng]) => {
    if (!adding) return
    const insertAt = Math.max(0, stops.length - 1) // antes del destino final (UNTELS)
    const prevT = stops[insertAt - 1]?.scheduled_time || '07:00'
    setStops((xs) => [...xs.slice(0, insertAt), { name: 'Nuevo paradero', scheduled_time: prevT, lat: +lat.toFixed(5), lng: +lng.toFixed(5) }, ...xs.slice(insertAt)])
    setSel(insertAt); setAdding(false)
  }

  const submit = async () => {
    setBusy(true)
    try {
      const t = await rpc('create_ticket', {
        p_catalog_id: 'TRA-01',
        p_description: `${reason.trim()}\n\nRuta ${routeId}: ${stops.length} paraderos propuestos (${changes} cambio${changes === 1 ? '' : 's'}).`,
        p_impact: 'medio', p_urgency: urgency, p_channel: 'portal',
        p_payload: { route_id: routeId, reason: reason.trim(), stops: stops.map((s) => ({ ...s, scheduled_time: s.scheduled_time.length === 5 ? `${s.scheduled_time}:00` : s.scheduled_time })) },
      })
      toast(`${t.code} enviada. Queda pendiente de aprobación.`, 'ok', 'Solicitud de cambio creada')
      nav(`/panel/tickets/${t.id}`)
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  if (loading || !route) return <div className="grid place-items-center py-20"><Spinner className="w-8 h-8" /></div>

  return (
    <div className="max-w-7xl space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><h1 className="text-2xl font-extrabold">Editor de rutas y paraderos</h1>
          <p className="text-slate-500">Los cambios no se publican directo: generan una solicitud TRA-01 que se aprueba y luego aplica el Change & Release Manager.</p></div>
        <div className="ml-auto flex bg-white rounded-xl border border-slate-200 p-1">
          {routes.map((r) => <button key={r.id} onClick={() => setRouteId(r.id)} className={`px-3 py-1.5 rounded-lg text-sm font-bold ${r.id === routeId ? 'text-white' : 'text-slate-500'}`} style={r.id === routeId ? { background: r.color } : {}}>Ruta {r.id}</button>)}
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_420px] gap-4">
        <div className={`card overflow-hidden h-[520px] lg:h-[680px] relative ${adding ? 'ring-4 ring-lime-400' : ''}`}>
          <BusMap routes={[route]} focus={route.id} showStops={false} onMapClick={addAt}>
            <Polyline positions={stops.map((s) => [s.lat, s.lng])} pathOptions={{ color: '#120F3D', weight: 2, dashArray: '6 6' }} />
            {stops.map((s, i) => (
              <Marker key={`${i}-${s.lat}-${s.lng}`} position={[s.lat, s.lng]} draggable icon={numIcon(i + 1, route.color, sel === i)}
                eventHandlers={{ click: () => setSel(i), dragend: (e) => { const p = e.target.getLatLng(); update(i, { lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) }); setSel(i) } }} />
            ))}
          </BusMap>
          <div className="absolute bottom-3 left-3 z-[500] bg-white rounded-xl shadow-card px-3 py-2 text-xs text-slate-600 flex items-center gap-2">
            <MousePointerClick className="w-4 h-4" />{adding ? 'Haz clic en el mapa para ubicar el nuevo paradero' : 'Arrastra un paradero para moverlo'}
          </div>
        </div>

        <div className="space-y-3">
          <div className="card p-4">
            <div className="flex items-center gap-2 mb-3">
              <b>Paraderos ({stops.length})</b>
              {changes > 0 && <span className="chip bg-amber-100 text-amber-800">{changes} cambio{changes === 1 ? '' : 's'}</span>}
              <button className="ml-auto text-xs font-semibold text-slate-500 flex items-center gap-1" onClick={reset}><RotateCcw className="w-3.5 h-3.5" /> Descartar</button>
            </div>
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
              {stops.map((s, i) => (
                <div key={i} onClick={() => setSel(i)} className={`rounded-xl border p-2 flex items-center gap-2 ${sel === i ? 'border-brand-400 bg-brand-50' : 'border-slate-100'}`}>
                  <span className="w-6 h-6 rounded-full text-white text-[11px] font-bold grid place-items-center shrink-0" style={{ background: route.color }}>{i + 1}</span>
                  <input className="flex-1 min-w-0 bg-transparent text-sm outline-none" value={s.name} onChange={(e) => update(i, { name: e.target.value })} />
                  <input type="time" className="text-xs bg-slate-100 rounded-lg px-1.5 py-1" value={s.scheduled_time} onChange={(e) => update(i, { scheduled_time: e.target.value })} />
                  <button onClick={(e) => { e.stopPropagation(); move(i, -1) }} className="text-slate-400 hover:text-slate-700"><ArrowUp className="w-4 h-4" /></button>
                  <button onClick={(e) => { e.stopPropagation(); move(i, 1) }} className="text-slate-400 hover:text-slate-700"><ArrowDown className="w-4 h-4" /></button>
                  <button onClick={(e) => { e.stopPropagation(); remove(i) }} className="text-slate-400 hover:text-red-600" disabled={stops.length <= 2}><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
            <button onClick={() => setAdding(!adding)} className={`mt-3 w-full ${adding ? 'btn-lime' : 'btn-ghost'}`}><PlusCircle className="w-4 h-4" /> {adding ? 'Elige el punto en el mapa…' : 'Agregar paradero'}</button>
          </div>

          <div className="card p-4 space-y-3">
            <div><label className="label">Motivo del cambio *</label>
              <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej.: Obras en la Antigua Panamericana. Desvío temporal del paradero Chicharronería por 2 semanas." /></div>
            <div><label className="label">Urgencia</label>
              <select className="input" value={urgency} onChange={(e) => setUrgency(e.target.value)}>{URGENCY.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}</select></div>
            <button className="btn-primary w-full" disabled={busy || !changes || !reason.trim() || stops.some((s) => !s.name.trim())} onClick={submit}><Send className="w-4 h-4" /> Enviar solicitud de cambio</button>
          </div>
        </div>
      </div>
    </div>
  )
}
