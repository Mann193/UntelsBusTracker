import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SearchCheck, Save } from 'lucide-react'
import { supabase, rpc } from '../../lib/supabase'
import { useRealtime, useTickets } from '../../lib/live'
import { useToast } from '../../lib/toast'
import { useAuth } from '../../lib/auth'
import { isStaff } from '../../lib/constants'
import { fmtDateTime } from '../../lib/format'
import { Empty, PriorityBadge, StatusBadge } from '../../components/ui'

const PSTATUS = { abierto: 'bg-red-100 text-red-700', en_analisis: 'bg-amber-100 text-amber-800', resuelto: 'bg-emerald-100 text-emerald-700' }
const PLABEL = { abierto: 'Abierto', en_analisis: 'En análisis (RCA)', resuelto: 'Resuelto' }

export default function Problems() {
  const [problems, setProblems] = useState([])
  const [owners, setOwners] = useState({})
  const { tickets } = useTickets()
  const load = async () => {
    const { data } = await supabase.from('problems').select('*').order('created_at', { ascending: false })
    setProblems(data || [])
    const ids = [...new Set((data || []).map((p) => p.owner_id).filter(Boolean))]
    if (ids.length) { const { data: ps } = await supabase.from('profiles').select('id, full_name').in('id', ids); setOwners(Object.fromEntries((ps || []).map((p) => [p.id, p.full_name]))) }
  }
  useEffect(() => { load() }, [])
  useRealtime('problems', load)
  return (
    <div className="max-w-5xl space-y-4">
      <div><h1 className="text-2xl font-extrabold">Gestión de problemas</h1>
        <p className="text-slate-500">Se abre un registro automáticamente cuando un mismo CI acumula 3 o más incidentes en 30 días.</p></div>
      {problems.length === 0 ? <div className="card"><Empty icon={SearchCheck} title="Sin problemas registrados">Cuando un CI tenga incidentes recurrentes aparecerá aquí.</Empty></div>
        : problems.map((p) => <ProblemCard key={p.id} p={p} owner={owners[p.owner_id]} incidents={tickets.filter((t) => t.type === 'INC' && t.ci_code === p.ci_code)} onSaved={load} />)}
    </div>
  )
}

function ProblemCard({ p, owner, incidents, onSaved }) {
  const toast = useToast()
  const { profile } = useAuth()
  const [status, setStatus] = useState(p.status)
  const [rc, setRc] = useState(p.root_cause || '')
  const [ac, setAc] = useState(p.actions || '')
  const save = async () => {
    try { await rpc('update_problem', { p_problem: p.id, p_status: status, p_root_cause: rc, p_actions: ac }); toast('Problema actualizado'); onSaved() }
    catch (e) { toast(e.message, 'error') }
  }
  const editable = isStaff(profile.role)
  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono font-bold text-brand-700">{p.code}</span>
        <span className={`chip ${PSTATUS[p.status]}`}>{PLABEL[p.status]}</span>
        <span className="chip bg-slate-100 font-mono">{p.ci_code}</span>
        <span className="text-xs text-slate-500 ml-auto">Abierto {fmtDateTime(p.created_at)} · Responsable: {owner || '—'}</span>
      </div>
      <h3 className="font-bold text-lg mt-2">{p.title}</h3>
      <div className="grid lg:grid-cols-2 gap-4 mt-3">
        <div>
          <div className="label">Incidentes vinculados ({incidents.length})</div>
          <div className="space-y-1.5">
            {incidents.slice(0, 8).map((t) => (
              <Link key={t.id} to={`/panel/tickets/${t.id}`} className="flex items-center gap-2 text-sm rounded-lg bg-slate-50 px-3 py-2 hover:bg-slate-100">
                <span className="font-mono text-xs font-bold text-brand-700">{t.code}</span><PriorityBadge p={t.priority} /><span className="truncate flex-1">{t.description}</span><StatusBadge status={t.status} />
              </Link>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <div><label className="label">Estado</label>
            <select className="input" disabled={!editable} value={status} onChange={(e) => setStatus(e.target.value)}>{Object.entries(PLABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="label">Causa raíz</label><textarea disabled={!editable} className="input" rows={2} value={rc} onChange={(e) => setRc(e.target.value)} placeholder="Ej.: Cobertura del operador de la SIM del módulo en la Antigua Panamericana." /></div>
          <div><label className="label">Acciones (cambio controlado)</label><textarea disabled={!editable} className="input" rows={2} value={ac} onChange={(e) => setAc(e.target.value)} placeholder="Ej.: Caché local en el módulo y evaluación de cambio de operador; despliegue en ventana de domingo." /></div>
          {editable && <button className="btn-primary" onClick={save}><Save className="w-4 h-4" /> Guardar</button>}
        </div>
      </div>
    </div>
  )
}
