import { Link } from 'react-router-dom'
import { Ticket, Activity, CheckCircle2, Star, Timer, Layers3, ShieldCheck, Cpu } from 'lucide-react'
import { useNow, useTickets, useTable } from '../../lib/live'
import { OPEN_STATUSES, STATUS, STATUS_ORDER } from '../../lib/constants'
import { PriorityBadge, SlaBadge, StatusBadge, Spinner } from '../../components/ui'
import { slaInfo } from '../../lib/format'

export default function Dashboard() {
  const { tickets, loading } = useTickets()
  const [cis] = useTable('ci_assets', 'code')
  const now = useNow(5000)
  if (loading) return <div className="grid place-items-center py-20"><Spinner className="w-8 h-8" /></div>

  const active = tickets.filter((t) => OPEN_STATUSES.includes(t.status))
  const done = tickets.filter((t) => ['resuelto', 'cerrado'].includes(t.status))
  const resolved = tickets.filter((t) => t.resolved_at)
  const rated = tickets.filter((t) => t.rating)
  const csat = rated.length ? rated.reduce((a, t) => a + t.rating, 0) / rated.length : null
  const slaOk = resolved.filter((t) => new Date(t.resolved_at) <= new Date(t.resolution_due)).length
  const slaPct = resolved.length ? (slaOk / resolved.length) * 100 : null
  const fcr = resolved.length ? (resolved.filter((t) => t.support_level === 'N1').length / resolved.length) * 100 : null
  const mttr = [1, 2, 3, 4].map((p) => {
    const xs = resolved.filter((t) => t.priority === p)
    return { p, n: xs.length, min: xs.length ? xs.reduce((a, t) => a + (new Date(t.resolved_at) - new Date(t.sla_start)) / 60000, 0) / xs.length : null }
  })
  const since = Date.now() - 30 * 86400000
  const perCi = cis.map((c) => ({ ...c, n: tickets.filter((t) => t.type === 'INC' && t.ci_code === c.code && new Date(t.created_at) > since).length })).sort((a, b) => b.n - a.n)
  const maxCi = Math.max(1, ...perCi.map((c) => c.n))
  const atRisk = active.filter((t) => ['warn', 'breached'].includes(slaInfo(t, now).state))

  return (
    <div className="space-y-6 max-w-7xl">
      <div><h1 className="text-2xl font-extrabold">Indicadores del servicio</h1><p className="text-slate-500">Se actualizan en tiempo real con cada ticket.</p></div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi icon={Ticket} label="Total de tickets" value={tickets.length} />
        <Kpi icon={Activity} label="Activos / en proceso" value={active.length} tone="amber" />
        <Kpi icon={CheckCircle2} label="Resueltos y cerrados" value={done.length} tone="emerald" />
        <Kpi icon={Star} label="Satisfacción promedio" value={csat ? `${csat.toFixed(1)} / 5` : '—'} sub="Meta ≥ 4.5" ok={csat == null ? null : csat >= 4.5} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi icon={ShieldCheck} label="Cumplimiento de SLA" value={pct(slaPct)} sub="Meta ≥ 95 %" ok={slaPct == null ? null : slaPct >= 95} />
        <Kpi icon={Layers3} label="Resolución en N1 (FCR)" value={pct(fcr)} sub="Meta ≥ 70 %" ok={fcr == null ? null : fcr >= 70} />
        <Kpi icon={Timer} label="MTTR P1" value={mttr[0].min != null ? `${Math.round(mttr[0].min)} min` : '—'} sub="Meta ≤ 15 min" ok={mttr[0].min == null ? null : mttr[0].min <= 15} />
        <Kpi icon={Timer} label="MTTR P2" value={mttr[1].min != null ? `${Math.round(mttr[1].min)} min` : '—'} sub="Meta ≤ 20 min" ok={mttr[1].min == null ? null : mttr[1].min <= 20} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card p-5">
          <h3 className="font-bold mb-4">Tickets por estado</h3>
          <div className="space-y-2.5">
            {STATUS_ORDER.map((s) => {
              const n = tickets.filter((t) => t.status === s).length
              return (
                <div key={s} className="flex items-center gap-3 text-sm">
                  <span className="w-28"><StatusBadge status={s} /></span>
                  <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${STATUS[s].dot}`} style={{ width: `${tickets.length ? (n / tickets.length) * 100 : 0}%` }} /></div>
                  <span className="w-6 text-right font-semibold">{n}</span>
                </div>
              )
            })}
          </div>
        </div>
        <div className="card p-5">
          <h3 className="font-bold mb-1 flex items-center gap-2"><Cpu className="w-4 h-4" /> Incidentes por CI (30 días)</h3>
          <p className="text-xs text-slate-500 mb-4">3 o más en un CI abren un registro de problema.</p>
          <div className="space-y-2.5">
            {perCi.map((c) => (
              <div key={c.code} className="flex items-center gap-3 text-sm">
                <span className="w-28 font-mono text-xs">{c.code}</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${c.n >= 3 ? 'bg-red-500' : 'bg-brand-500'}`} style={{ width: `${(c.n / maxCi) * 100}%` }} /></div>
                <span className="w-6 text-right font-semibold">{c.n}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <h3 className="font-bold mb-4">Tiempo medio de resolución</h3>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="pb-2">Prioridad</th><th className="pb-2">Tickets</th><th className="pb-2 text-right">MTTR</th></tr></thead>
            <tbody>{mttr.map((m) => (
              <tr key={m.p} className="border-t border-slate-100"><td className="py-2"><PriorityBadge p={m.p} long /></td><td>{m.n}</td><td className="text-right font-semibold">{m.min != null ? fmtMin(m.min) : '—'}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="font-bold mb-3">Atención inmediata {atRisk.length > 0 && <span className="chip bg-red-100 text-red-700 ml-2">{atRisk.length} con SLA en riesgo</span>}</h3>
        {active.length === 0 ? <p className="text-sm text-slate-500">No hay tickets activos.</p> : (
          <div className="divide-y divide-slate-100">
            {active.slice(0, 8).map((t) => (
              <Link key={t.id} to={`/panel/tickets/${t.id}`} className="flex items-center gap-3 py-2.5 hover:bg-slate-50 -mx-2 px-2 rounded-lg">
                <span className="font-mono text-xs font-bold text-brand-700 w-36">{t.code}</span>
                <PriorityBadge p={t.priority} />
                <span className="flex-1 truncate text-sm">{t.title}</span>
                <StatusBadge status={t.status} />
                <SlaBadge t={t} now={now} />
              </Link>
            ))}
          </div>
        )}
      </div>
      <p className="text-xs text-slate-400">Disponibilidad (meta ≥ 99.5 %) y cambios exitosos (meta ≥ 90 %) se medirán con los datos reales de la ruta piloto.</p>
    </div>
  )
}

const pct = (v) => (v == null ? '—' : `${Math.round(v)} %`)
const fmtMin = (m) => (m < 120 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} h`)

function Kpi({ icon: Icon, label, value, sub, ok, tone }) {
  const toneCls = tone === 'amber' ? 'bg-amber-100 text-amber-700' : tone === 'emerald' ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-100 text-brand-700'
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 mb-2"><div className={`w-8 h-8 rounded-xl grid place-items-center ${toneCls}`}><Icon className="w-4 h-4" /></div><span className="text-xs font-semibold text-slate-500">{label}</span></div>
      <div className="text-2xl font-extrabold">{value}</div>
      {sub && <div className={`text-xs mt-0.5 ${ok == null ? 'text-slate-400' : ok ? 'text-emerald-600' : 'text-red-600'}`}>{sub}{ok != null ? (ok ? ' · cumple' : ' · no cumple') : ''}</div>}
    </div>
  )
}
