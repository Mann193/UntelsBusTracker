import { useEffect, useState } from 'react'
import { ChevronLeft, Ban, AlertCircle, FileText, ArrowRight } from 'lucide-react'
import { supabase, rpc } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { IMPACT, URGENCY, PRIORITY, SLA_MIN, isStaff } from '../lib/constants'
import { Segmented } from './ui'

// Registro de ticket: catálogo filtrado por perfil -> datos obligatorios -> create_ticket
export default function NewTicketForm({ onCreated, channelDefault = 'app', exclude = [] }) {
  const { profile } = useAuth()
  const toast = useToast()
  const [catalog, setCatalog] = useState([])
  const [item, setItem] = useState(null)
  const [desc, setDesc] = useState('')
  const [impact, setImpact] = useState('bajo')
  const [urgency, setUrgency] = useState('media')
  const [channel, setChannel] = useState(channelDefault)
  const [prereq, setPrereq] = useState('')
  const [busy, setBusy] = useState(false)
  const staff = isStaff(profile?.role)

  useEffect(() => {
    supabase.from('catalog_items').select('*').order('sort').then(({ data }) => setCatalog(data || []))
  }, [])

  const mineScope = catalog.filter((c) => c.in_scope && !exclude.includes(c.id) && (staff || c.profile === profile?.role))
  const outScope = catalog.filter((c) => !c.in_scope)
  const prio = { alto: { alta: 1, media: 2, baja: 3 }, medio: { alta: 2, media: 3, baja: 4 }, bajo: { alta: 3, media: 4, baja: 4 } }[impact][urgency]

  const choose = (c) => { setItem(c); setImpact(c.default_impact); setUrgency(c.type === 'INC' ? 'alta' : 'media') }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const t = await rpc('create_ticket', {
        p_catalog_id: item.id, p_description: desc, p_impact: impact, p_urgency: urgency,
        p_channel: channel, p_prerequisites: prereq || null,
      })
      toast(`Se registró ${t.code}`, 'ok', 'Ticket creado')
      onCreated?.(t)
    } catch (err) { toast(err.message, 'error') }
    finally { setBusy(false) }
  }

  if (!item) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="font-extrabold text-lg">¿Qué necesitas reportar?</h2>
          <p className="text-sm text-slate-500">Solo ves los servicios habilitados para tu perfil.</p>
        </div>
        <div className="grid gap-2.5">
          {mineScope.map((c) => (
            <button key={c.id} onClick={() => choose(c)} className="card p-4 text-left flex gap-3 items-center hover:border-brand-300 transition">
              <div className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${c.type === 'INC' ? 'bg-orange-100 text-orange-600' : 'bg-brand-100 text-brand-700'}`}>
                {c.type === 'INC' ? <AlertCircle className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold">{c.name}</div>
                <div className="text-xs text-slate-500">{c.type === 'INC' ? 'Incidente' : 'Solicitud'}{c.requires_approval ? ' · requiere aprobación de Transporte' : ''}{staff ? ` · perfil ${c.profile}` : ''}</div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </button>
          ))}
        </div>
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Fuera del alcance de la Mesa de Ayuda TI</h3>
          <div className="grid gap-2">
            {outScope.map((c) => (
              <div key={c.id} className="rounded-xl border border-dashed border-slate-200 p-3 flex gap-3 items-start text-sm text-slate-500">
                <Ban className="w-4 h-4 mt-0.5 shrink-0" />
                <div><div className="font-medium text-slate-600">{c.name}</div><div className="text-xs">Corresponde a: {c.out_of_scope_area}</div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <button type="button" onClick={() => setItem(null)} className="text-sm font-semibold text-brand-700 flex items-center gap-1"><ChevronLeft className="w-4 h-4" /> Cambiar servicio</button>
      <div className="card p-4">
        <div className="text-xs text-slate-500 font-mono">{item.id} · {item.type === 'INC' ? 'Incidente' : 'Solicitud'}</div>
        <div className="font-bold">{item.name}</div>
        <div className="text-sm text-slate-500">{item.description}</div>
      </div>
      <div>
        <label className="label">Describe lo que pasa *</label>
        <textarea required className="input" rows={4} value={desc} onChange={(e) => setDesc(e.target.value)}
          placeholder={item.type === 'INC' ? 'Ej.: El bus de la Ruta B no aparece en el mapa desde el paradero Chicharronería.' : 'Detalle de tu solicitud'} />
      </div>
      <div>
        <label className="label">¿Qué tan pronto afecta?</label>
        <Segmented options={URGENCY} value={urgency} onChange={setUrgency} />
      </div>
      <div>
        <label className="label">¿A quiénes afecta?</label>
        <Segmented options={IMPACT} value={impact} onChange={setImpact} />
      </div>
      {staff && (
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Canal de entrada</label>
            <select className="input" value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="portal">Portal web</option><option value="correo">Correo institucional</option><option value="app">App móvil</option>
            </select></div>
          <div><label className="label">Requisitos previos</label>
            <input className="input" value={prereq} onChange={(e) => setPrereq(e.target.value)} placeholder="Opcional" /></div>
        </div>
      )}
      <div className="rounded-xl bg-brand-50 border border-brand-100 p-3.5 text-sm">
        <div className="flex items-center gap-2"><span className={`chip ${PRIORITY[prio].cls}`}>{PRIORITY[prio].label}</span>
          <span className="text-slate-600">Respuesta &lt; {SLA_MIN[prio][0]} min · Resolución &lt; {SLA_MIN[prio][1] >= 60 ? `${SLA_MIN[prio][1] / 60} h` : `${SLA_MIN[prio][1]} min`}</span></div>
        {item.requires_approval && <p className="text-violet-700 mt-2">Primero la revisa la Unidad de Transporte.</p>}
      </div>
      <button className="btn-primary w-full py-3" disabled={busy || !desc.trim()}>{busy ? 'Registrando…' : 'Registrar ticket'}</button>
    </form>
  )
}
