import { Link } from 'react-router-dom'
import { Cpu, HardDrive, Smartphone, Cloud, Monitor } from 'lucide-react'
import { useTable, useTickets } from '../../lib/live'
import { StatusBadge } from '../../components/ui'

const ICON = { 'Hardware / Telemetría': HardDrive, 'Software Móvil': Smartphone, 'Infraestructura Cloud': Cloud, 'Aplicación Web': Monitor }

export default function Cmdb() {
  const [cis] = useTable('ci_assets', 'code')
  const [buses] = useTable('buses', 'id')
  const { tickets } = useTickets()
  const since = Date.now() - 30 * 86400000
  return (
    <div className="max-w-6xl space-y-4">
      <div><h1 className="text-2xl font-extrabold">CMDB · Activos de TI</h1><p className="text-slate-500">Cada ticket se vincula a un elemento de configuración para diagnosticar y detectar recurrencias.</p></div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {cis.map((c) => {
          const inc = tickets.filter((t) => t.ci_code === c.code && t.type === 'INC')
          const open = tickets.filter((t) => t.ci_code === c.code && !['resuelto', 'cerrado'].includes(t.status))
          const recent = inc.filter((t) => new Date(t.created_at) > since).length
          const bus = buses.find((b) => b.gps_ci === c.code)
          const Icon = ICON[c.type] || Cpu
          return (
            <div key={c.code} className={`card p-5 ${recent >= 3 ? 'border-red-200' : ''}`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-100 text-brand-700 grid place-items-center"><Icon className="w-5 h-5" /></div>
                <div><div className="font-mono font-bold">{c.code}</div><div className="text-xs text-slate-500">{c.type}</div></div>
              </div>
              <div className="font-semibold mt-3">{c.name}</div>
              <div className="text-sm text-slate-500">{c.description}</div>
              {bus && <div className="text-xs text-slate-500 mt-1">Instalado en {bus.label} · Ruta {bus.route_id}</div>}
              <div className="text-xs text-slate-500 mt-1">Responsable técnico: <b className="text-slate-700">{c.owner_name}</b></div>
              <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                <Stat n={inc.length} l="Incidentes" />
                <Stat n={recent} l="Últ. 30 días" hot={recent >= 3} />
                <Stat n={open.length} l="Abiertos" />
              </div>
              {open.length > 0 && <div className="mt-3 space-y-1">{open.map((t) => (
                <Link key={t.id} to={`/panel/tickets/${t.id}`} className="flex items-center gap-2 text-xs bg-slate-50 rounded-lg px-2 py-1.5"><span className="font-mono font-bold text-brand-700">{t.code}</span><span className="ml-auto"><StatusBadge status={t.status} /></span></Link>
              ))}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
const Stat = ({ n, l, hot }) => <div className={`rounded-xl py-2 ${hot ? 'bg-red-50 text-red-700' : 'bg-slate-50'}`}><div className="text-lg font-extrabold">{n}</div><div className="text-[10px] uppercase tracking-wide text-slate-500">{l}</div></div>
