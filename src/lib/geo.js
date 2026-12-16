const R = 6371000
const toRad = (d) => (d * Math.PI) / 180

export function haversine(a, b) {
  const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1])
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

// Polilínea con distancias acumuladas
export function buildPath(pts) {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + haversine(pts[i - 1], pts[i]))
  return { pts, cum, total: cum[cum.length - 1] || 0 }
}

export function pointAt(path, d) {
  const { pts, cum, total } = path
  if (!pts.length) return null
  if (d <= 0) return pts[0]
  if (d >= total) return pts[pts.length - 1]
  let lo = 0, hi = cum.length - 1
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid }
  const seg = cum[hi] - cum[lo] || 1
  const f = (d - cum[lo]) / seg
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f]
}

// Distancia a lo largo de la ruta del punto más cercano de la polilínea
export function distanceAlong(path, p, hint = null) {
  const { pts, cum } = path
  let best = Infinity, bestD = 0
  const cosLat = Math.cos(toRad(p[0]))
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const ax = a[1] * cosLat, ay = a[0], bx = b[1] * cosLat, by = b[0], px = p[1] * cosLat, py = p[0]
    const dx = bx - ax, dy = by - ay
    const len2 = dx * dx + dy * dy || 1e-12
    let t = ((px - ax) * dx + (py - ay) * dy) / len2
    t = Math.max(0, Math.min(1, t))
    const qx = ax + t * dx, qy = ay + t * dy
    let dist = (px - qx) ** 2 + (py - qy) ** 2
    const along = cum[i - 1] + t * (cum[i] - cum[i - 1])
    if (hint != null) dist += ((along - hint) / 111000) ** 2 * 0.01 // desempate en rutas que se cruzan
    if (dist < best) { best = dist; bestD = along }
  }
  return bestD
}

const timeToSec = (t) => { const [h, m] = t.split(':').map(Number); return h * 3600 + m * 60 }

// Trazado por calles con OSRM (servicio público). Si falla, líneas rectas entre paraderos.
export async function fetchRoadGeometry(stops) {
  const coords = stops.map((s) => `${s.lng},${s.lat}`).join(';')
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`, { signal: ctrl.signal })
    clearTimeout(timer)
    const json = await res.json()
    if (json.code === 'Ok' && json.routes?.[0]) {
      return { geometry: json.routes[0].geometry.coordinates.map(([lng, lat]) => [round(lat), round(lng)]), road: true }
    }
  } catch { /* sin red o servicio caído */ }
  return { geometry: stops.map((s) => [s.lat, s.lng]), road: false }
}
const round = (n) => Math.round(n * 1e5) / 1e5

// Enriquecer una ruta: polilínea, distancia de cada paradero y velocidad promedio según horario
export function enrichRoute(route, stops) {
  const sorted = [...stops].sort((a, b) => a.seq - b.seq)
  const geom = route.geometry?.length >= 2 ? route.geometry : sorted.map((s) => [s.lat, s.lng])
  const path = buildPath(geom)
  let hint = 0
  const stopsDist = sorted.map((s) => { const d = distanceAlong(path, [s.lat, s.lng], hint); hint = d; return { ...s, dist: d } })
  const dur = sorted.length > 1 ? timeToSec(sorted[sorted.length - 1].scheduled_time) - timeToSec(sorted[0].scheduled_time) : 3600
  const speed = path.total / Math.max(60, dur) // m/s a escala real
  return { ...route, stops: stopsDist, path, speed, durationSec: dur }
}

// Avance teórico del bus según el modelo del simulador
export function simProgress(bus, now = Date.now()) {
  if (bus.status !== 'en_ruta' || !bus.progress_at) return bus.status === 'finalizada' ? Infinity : 0
  return (bus.progress_m || 0) + ((now - new Date(bus.progress_at).getTime()) / 1000) * bus._speed * Number(bus.sim_speed || 1)
}

export const SIGNAL_TIMEOUT_MS = 15000
export function busSignal(bus, now = Date.now()) {
  if (bus.status !== 'en_ruta') return 'off'
  if (!bus.last_seen || now - new Date(bus.last_seen).getTime() > SIGNAL_TIMEOUT_MS) return 'lost'
  return bus.gps_source === 'respaldo' ? 'backup' : 'ok'
}
