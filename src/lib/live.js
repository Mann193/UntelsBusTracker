import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { supabase, rpc } from './supabase'
import { enrichRoute, fetchRoadGeometry, pointAt, simProgress } from './geo'

let chanSeq = 0
const chanName = (n) => `${n}-${++chanSeq}`

export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

// Suscripción genérica a cambios de una o varias tablas
export function useRealtime(tables, onChange, deps = []) {
  const cb = useRef(onChange)
  cb.current = onChange
  useEffect(() => {
    const ch = supabase.channel(chanName('rt'))
    for (const t of [].concat(tables)) {
      const [table, filter] = t.split('|')
      ch.on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, (p) => cb.current(p, table))
    }
    ch.subscribe()
    return () => { supabase.removeChannel(ch) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

// Rutas + paraderos + trazado por calles (cacheado en la base)
const geomCache = {}
export function useRoutes() {
  const [raw, setRaw] = useState({ routes: [], stops: [] })
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    const [{ data: routes }, { data: stops }] = await Promise.all([
      supabase.from('routes').select('*').order('id'),
      supabase.from('stops').select('*').order('seq'),
    ])
    const rs = routes || []
    // Completar trazados faltantes con OSRM
    await Promise.all(rs.filter((r) => !r.geometry).map(async (r) => {
      const st = (stops || []).filter((s) => s.route_id === r.id).sort((a, b) => a.seq - b.seq)
      if (st.length < 2) return
      const key = r.id + ':' + st.map((s) => `${s.lat},${s.lng}`).join('|')
      if (!geomCache[key]) {
        geomCache[key] = fetchRoadGeometry(st).then(async (g) => {
          if (g.road) { try { await rpc('save_route_geometry', { p_route: r.id, p_geometry: g.geometry }) } catch { /* sin permiso: solo en memoria */ } }
          return g.geometry
        })
      }
      r.geometry = await geomCache[key]
    }))
    setRaw({ routes: rs, stops: stops || [] })
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])
  const tRef = useRef()
  useRealtime(['routes', 'stops'], () => { clearTimeout(tRef.current); tRef.current = setTimeout(load, 600) })
  const routes = useMemo(() => raw.routes.map((r) => enrichRoute(r, raw.stops.filter((s) => s.route_id === r.id))), [raw])
  return { routes, loading, reload: load }
}

export function useBuses(routes) {
  const [buses, setBuses] = useState([])
  const load = useCallback(async () => {
    const { data } = await supabase.from('buses').select('*').order('id')
    setBuses(data || [])
  }, [])
  useEffect(() => { load() }, [load])
  useRealtime('buses', (p) => {
    if (p.eventType === 'DELETE') return load()
    setBuses((xs) => {
      const i = xs.findIndex((b) => b.id === p.new.id)
      if (i < 0) return [...xs, p.new]
      const c = [...xs]; c[i] = p.new; return c
    })
  })
  // Adjuntar velocidad de la ruta para el modelo del simulador
  return useMemo(() => buses.map((b) => {
    const r = routes.find((x) => x.id === b.route_id)
    return { ...b, _speed: r?.speed || 5, _route: r }
  }), [buses, routes])
}

export function useAlerts() {
  const [alerts, setAlerts] = useState([])
  const load = useCallback(async () => {
    const { data } = await supabase.from('alerts').select('*').eq('active', true).order('created_at', { ascending: false }).limit(20)
    setAlerts(data || [])
  }, [])
  useEffect(() => { load() }, [load])
  useRealtime('alerts', load)
  return alerts
}

// Simulador de telemetría: mueve las unidades en ruta y envía su posición cada 5 s.
// Es determinista (depende de la hora de inicio y la velocidad), así que varias pestañas pueden correrlo a la vez.
export function useSimulator(buses, { enabled = true, onlyBus = null } = {}) {
  const ref = useRef(buses)
  ref.current = buses
  useEffect(() => {
    if (!enabled) return
    const tick = async () => {
      const updates = []
      for (const b of ref.current) {
        if (b.status !== 'en_ruta' || !b._route || (onlyBus && b.id !== onlyBus)) continue
        if (b.signal_lost && b.gps_source === 'modulo') continue // módulo caído: no hay telemetría
        const path = b._route.path
        const d = simProgress(b)
        const p = pointAt(path, d)
        if (!p) continue
        updates.push({ id: b.id, lat: p[0], lng: p[1], done: d >= path.total })
      }
      if (updates.length) { try { await rpc('sim_tick', { p_updates: updates }) } catch { /* reintenta en el próximo tick */ } }
    }
    tick()
    const t = setInterval(tick, 5000)
    return () => clearInterval(t)
  }, [enabled, onlyBus])
}

export function useNotifications(userId, onNew) {
  const [items, setItems] = useState([])
  const cb = useRef(onNew); cb.current = onNew
  const load = useCallback(async () => {
    if (!userId) return
    const { data } = await supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(40)
    setItems(data || [])
  }, [userId])
  useEffect(() => { load() }, [load])
  useRealtime(`notifications|user_id=eq.${userId}`, (p) => {
    if (p.eventType === 'INSERT') { setItems((x) => [p.new, ...x]); cb.current?.(p.new) } else load()
  }, [userId])
  const markAll = async () => {
    const ids = items.filter((n) => !n.read).map((n) => n.id)
    if (!ids.length) return
    setItems((x) => x.map((n) => ({ ...n, read: true })))
    await supabase.from('notifications').update({ read: true }).in('id', ids)
  }
  return { items, unread: items.filter((n) => !n.read).length, markAll }
}

export function useTickets(filter = null) {
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    let q = supabase.from('tickets').select('*').order('created_at', { ascending: false }).limit(500)
    if (filter?.requester) q = q.eq('requester_id', filter.requester)
    const { data } = await q
    setTickets(data || [])
    setLoading(false)
  }, [filter?.requester])
  useEffect(() => { load() }, [load])
  const tRef = useRef()
  useRealtime('tickets', () => { clearTimeout(tRef.current); tRef.current = setTimeout(load, 300) }, [load])
  return { tickets, loading, reload: load }
}

export function useTable(table, order = 'id', deps = []) {
  const [rows, setRows] = useState([])
  const load = useCallback(async () => {
    const { data } = await supabase.from(table).select('*').order(order)
    setRows(data || [])
  }, [table, order])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load, ...deps])
  return [rows, load]
}

export function useStaff() {
  const [staff, setStaff] = useState([])
  useEffect(() => {
    supabase.from('profiles').select('id, full_name, role, title').in('role', ['mesa_ayuda', 'resolutor', 'product_owner'])
      .order('full_name').then(({ data }) => setStaff(data || []))
  }, [])
  return staff
}
