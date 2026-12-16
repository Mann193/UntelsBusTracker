import { useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Polyline, CircleMarker, Marker, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { busSignal } from '../lib/geo'

const UNTELS = [-12.2135, -76.933]

function busIcon(bus, color, now) {
  const sig = busSignal(bus, now)
  const cls = sig === 'lost' ? 'lost' : bus.status === 'en_ruta' ? 'live' : ''
  const letter = (bus.route_id || '?')
  const full = bus.occupancy === 'lleno'
  return L.divIcon({
    className: 'bus-marker',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    html: `<div class="bus-pin ${cls}" style="background:${color};color:${color}">
      <span style="color:#fff">${letter}</span>
      <span style="position:absolute;right:-6px;bottom:-6px;width:16px;height:16px;border-radius:99px;border:2px solid #fff;background:${full ? '#EF4444' : '#22C55E'}"></span>
    </div>`,
  })
}

function FitTo({ routes, focus }) {
  const map = useMap()
  const key = `${focus || 'all'}:${routes.map((r) => r.id + r.path.pts.length).join(',')}`
  const last = useRef('')
  useEffect(() => {
    if (!routes.length || last.current === key) return
    last.current = key
    const pts = routes.filter((r) => !focus || r.id === focus).flatMap((r) => r.path.pts)
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30] })
  }, [key, map, routes, focus])
  return null
}

function ClickHandler({ onClick }) {
  useMapEvents({ click: (e) => onClick?.([e.latlng.lat, e.latlng.lng]) })
  return null
}

export default function BusMap({ routes = [], buses = [], focus = null, highlightStop = null, onMapClick, now = Date.now(), className = 'h-full', showStops = true, children, hideRoutes = [] }) {
  const visible = useMemo(() => routes.filter((r) => !hideRoutes.includes(r.id)), [routes, hideRoutes])
  return (
    <MapContainer center={UNTELS} zoom={12} className={className} zoomControl={false} attributionControl>
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
      />
      <FitTo routes={visible} focus={focus} />
      {onMapClick && <ClickHandler onClick={onMapClick} />}
      {visible.map((r) => (
        <Polyline key={r.id + '-casing'} positions={r.path.pts} pathOptions={{ color: '#fff', weight: 9, opacity: focus && focus !== r.id ? 0.3 : 0.9 }} />
      ))}
      {visible.map((r) => (
        <Polyline key={r.id} positions={r.path.pts}
          pathOptions={{ color: r.color, weight: 5, opacity: focus && focus !== r.id ? 0.25 : 1 }} />
      ))}
      {showStops && visible.map((r) => r.stops.map((s) => {
        const hi = highlightStop === s.id
        return (
          <CircleMarker key={s.id} center={[s.lat, s.lng]} radius={hi ? 9 : 6}
            pathOptions={{ color: r.color, weight: hi ? 4 : 3, fillColor: '#fff', fillOpacity: 1, opacity: focus && focus !== r.id ? 0.35 : 1 }}>
            <Tooltip direction="top" offset={[0, -6]}>
              <div className="text-xs"><b>{s.seq}. {s.name}</b><br />Ruta {r.id} · {s.scheduled_time.slice(0, 5)}</div>
            </Tooltip>
          </CircleMarker>
        )
      }))}
      {buses.filter((b) => b.lat != null && !hideRoutes.includes(b.route_id)).map((b) => {
        const r = routes.find((x) => x.id === b.route_id)
        return (
          <Marker key={b.id} position={[b.lat, b.lng]} icon={busIcon(b, r?.color || '#4A3FE0', now)} zIndexOffset={1000}>
            <Tooltip direction="top" offset={[0, -18]}>
              <div className="text-xs"><b>{b.label}</b> · Ruta {b.route_id}<br />{b.occupancy === 'lleno' ? 'Lleno' : 'Con asientos'}</div>
            </Tooltip>
          </Marker>
        )
      })}
      {children}
    </MapContainer>
  )
}
