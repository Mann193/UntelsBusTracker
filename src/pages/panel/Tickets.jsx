import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useNow, useTickets, useStaff } from '../../lib/live'
import { STATUS, STATUS_ORDER, CHANNEL } from '../../lib/constants'
import { PriorityBadge, SlaBadge, SlaBar, StatusBadge, Spinner } from '../../components/ui'
import { fmtDateTime } from '../../lib/format'

export default function Tickets() {
  const { tickets, loading } = useTickets()
  const staff = useStaff()
  const now = useNow(1000)
  const nav = useNavigate()
  const [tab, setTab] = useState('activos')
  const [q, setQ] = useState('')
  const [prio, setPrio] = useState('')
  const name = (id) => staff.find((s) => s.id === id)?.full_name?.split(' ').slice(0, 2).join(' ') || '—'

  const rows = useMemo(() => tickets.filter((t) => {
    if (tab === 'activos' && !['nuevo', 'en_aprobacion', 'en_proceso'].includes(t.status)) return false
    if (STATUS[tab] && t.status !== tab) return false
    if (prio && String(t.priority) !== prio) return false
    if (q && !`${t.code} ${t.title} ${t.description} ${t.ci_code}`.toLowerCase().includes(q.toLowerCase())) return false
    return true
  }).sort((a, b) => tab === 'activos' ? (a.priority - b.priority) || (new Date(a.resolution_due) - new Date(b.resolution_due)) : 0), [tickets, tab, q, prio])

  return (
    <div className="space-y-4 max-w-7xl">
      <div className="flex flex-wrap items-end gap-3">
        <div><h1 className="text-2xl font-extrabold">Bandeja de tickets</h1><p className="text-slate-500">Ordenada por prioridad y vencimiento del SLA.</p></div>
        <Link to="/panel/nuevo" className="btn-primary ml-auto">Registrar ticket</Link>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex gap-1 bg-white rounded-xl p-1 border border-slate-200 overflow-x-auto">
          {[['activos', 'Activos'], ...STATUS_ORDER.map((s) => [s, STATUS[s].label]), ['todos', 'Todos']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap ${tab === k ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {l} <span className="opacity-70">{k === 'activos' ? tickets.filter((t) => ['nuevo', 'en_aprobacion', 'en_proceso'].includes(t.status)).length : k === 'todos' ? tickets.length : tickets.filter((t) => t.status === k).length}</span>
            </button>
          ))}
        </div>
        <select className="input w-auto" value={prio} onChange={(e) => setPrio(e.target.value)}><option value="">Toda prioridad</option>{[1, 2, 3, 4].map((p) => <option key={p} value={p}>P{p}</option>)}</select>
        <div className="relative flex-1 min-w-[200px]"><Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" /><input className="input pl-9" placeholder="Buscar por código, texto o CI" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      <div className="card overflow-x-auto">
        {loading ? <div className="py-16 grid place-items-center"><Spinner /></div> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 text-left">
              <tr><th className="p-3">Código</th><th className="p-3">Asunto</th><th className="p-3">Prioridad</th><th className="p-3">Estado</th><th className="p-3">CI</th><th className="p-3">Responsable</th><th className="p-3 min-w-[160px]">SLA</th><th className="p-3">Registro</th></tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} onClick={() => nav(`/panel/tickets/${t.id}`)} className="border-t border-slate-100 hover:bg-brand-50/40 cursor-pointer">
                  <td className="p-3 font-mono text-xs font-bold text-brand-700 whitespace-nowrap">{t.code}</td>
                  <td className="p-3 max-w-[280px]"><div className="font-semibold truncate">{t.title}</div><div className="text-xs text-slate-500 truncate">{t.description}</div></td>
                  <td className="p-3"><PriorityBadge p={t.priority} /></td>
                  <td className="p-3"><StatusBadge status={t.status} /></td>
                  <td className="p-3 font-mono text-xs">{t.ci_code || '—'}</td>
                  <td className="p-3 whitespace-nowrap">{t.assigned_to ? name(t.assigned_to) : <span className="text-slate-400">Sin asignar</span>} <span className="text-xs text-slate-400">{t.support_level}</span></td>
                  <td className="p-3"><SlaBadge t={t} now={now} /><div className="mt-1.5"><SlaBar t={t} now={now} /></div></td>
                  <td className="p-3 text-xs text-slate-500 whitespace-nowrap">{fmtDateTime(t.created_at)}<div>{CHANNEL[t.channel]}</div></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={8} className="p-10 text-center text-slate-500">No hay tickets con este filtro.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
