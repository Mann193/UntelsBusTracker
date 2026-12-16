import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Clock, Cpu, BookOpen, User, UserCheck, Layers, MessageSquare, ArrowUpRight, CheckCircle2, XCircle,
  RotateCcw, Send, MapPin, Wrench, ShieldCheck, Ban,
} from 'lucide-react'
import { supabase, rpc } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useNow, useRealtime, useStaff } from '../lib/live'
import { useToast } from '../lib/toast'
import { CHANNEL, EVENT_LABEL, IMPACT, PRIORITY, URGENCY, isStaff } from '../lib/constants'
import { fmtDateTime, fmtTime, hhmm, slaInfo } from '../lib/format'
import { PriorityBadge, SlaBadge, SlaBar, StatusBadge, StatusFlow, Stars, Spinner } from './ui'

export default function TicketDetail({ ticketId, mobile = false, backTo }) {
  const { profile } = useAuth()
  const toast = useToast()
  const now = useNow(1000)
  const staff = useStaff()
  const [t, setT] = useState(null)
  const [events, setEvents] = useState([])
  const [people, setPeople] = useState({})
  const [kbs, setKbs] = useState([])
  const [ci, setCi] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data: tk } = await supabase.from('tickets').select('*').eq('id', ticketId).single()
    if (!tk) { setT(false); return }
    setT(tk)
    const [{ data: ev }, { data: kb }, { data: c }] = await Promise.all([
      supabase.from('ticket_events').select('*').eq('ticket_id', ticketId).order('created_at'),
      supabase.from('kb_articles').select('code,title,summary,steps').order('code'),
      tk.ci_code ? supabase.from('ci_assets').select('*').eq('code', tk.ci_code).single() : Promise.resolve({ data: null }),
    ])
    setEvents(ev || []); setKbs(kb || []); setCi(c)
    const ids = [...new Set([tk.requester_id, tk.assigned_to, ...(ev || []).map((e) => e.actor_id)].filter(Boolean))]
    if (ids.length) {
      const { data: ps } = await supabase.from('profiles').select('id, full_name, role, title').in('id', ids)
      setPeople(Object.fromEntries((ps || []).map((p) => [p.id, p])))
    }
  }, [ticketId])
  useEffect(() => { load() }, [load])
  useRealtime([`tickets|id=eq.${ticketId}`, `ticket_events|ticket_id=eq.${ticketId}`], () => load(), [ticketId])

  const run = async (fn, args, okMsg) => {
    setBusy(true)
    try { await rpc(fn, args); toast(okMsg); await load(); return true }
    catch (e) { toast(e.message, 'error'); return false }
    finally { setBusy(false) }
  }

  if (t === null) return <div className="p-10 grid place-items-center"><Spinner /></div>
  if (t === false) return <div className="p-10 text-center text-slate-500">No encontramos este ticket o no tienes acceso.</div>

  const role = profile?.role
  const mine = t.requester_id === profile?.id
  const staffUser = isStaff(role)
  const canAssign = ['mesa_ayuda', 'product_owner'].includes(role) && ['nuevo', 'en_proceso'].includes(t.status)
  const canResolve = staffUser && ['nuevo', 'en_proceso'].includes(t.status) && t.catalog_id !== 'TRA-01'
  const canApprove = role === 'transporte' && t.status === 'en_aprobacion'
  const canApply = ['resolutor', 'product_owner'].includes(role) && t.catalog_id === 'TRA-01' && t.approved_at && !t.change_applied_at && ['nuevo', 'en_proceso'].includes(t.status)
  const canConfirm = mine && t.status === 'resuelto'
  const kb = kbs.find((k) => k.code === t.kb_code)
  const sla = slaInfo(t, now)
  const assignee = people[t.assigned_to]
  const requester = people[t.requester_id]

  return (
    <div className={`space-y-4 ${mobile ? '' : 'max-w-5xl'}`}>
      {/* Encabezado */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="font-mono text-sm font-bold text-brand-700">{t.code}</span>
          <StatusBadge status={t.status} />
          <PriorityBadge p={t.priority} long />
          <span className="chip bg-slate-100 text-slate-600">{t.type === 'INC' ? 'Incidente' : 'Solicitud'}</span>
          <span className="chip bg-slate-100 text-slate-600">{t.support_level}</span>
        </div>
        <h1 className="text-xl font-extrabold leading-snug">{t.title}</h1>
        <p className="text-slate-600 mt-1.5 whitespace-pre-line">{t.description}</p>
        <div className="mt-5"><StatusFlow ticket={t} /></div>
        {t.close_reason && <div className="mt-4 text-sm rounded-xl bg-slate-50 border border-slate-200 p-3"><b>Motivo de cierre:</b> {t.close_reason}</div>}
        {t.resolution && <div className="mt-4 text-sm rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-900"><b>Acción realizada:</b> {t.resolution}</div>}
      </div>

      <div className={`grid gap-4 ${mobile ? '' : 'lg:grid-cols-[1fr_340px]'}`}>
        <div className="space-y-4">
          {/* Acciones según rol */}
          {canApprove && <ApproveBox busy={busy} onDo={(ok, reason) => run('approve_ticket', { p_ticket: t.id, p_approve: ok, p_reason: reason }, ok ? 'Solicitud aprobada' : 'Solicitud rechazada')} />}
          {t.catalog_id === 'TRA-01' && t.payload && <RouteChangePreview payload={t.payload} canApply={canApply} applied={t.change_applied_at} busy={busy}
            onApply={() => run('apply_route_change', { p_ticket: t.id }, 'Cambio aplicado y publicado en la app')} approved={!!t.approved_at} />}
          {canAssign && <AssignBox t={t} staff={staff} busy={busy} onDo={(a) => run('assign_ticket', a, 'Ticket asignado')} />}
          {canResolve && <ResolveBox t={t} kbs={kbs} staff={staff} role={role} busy={busy}
            onResolve={(res, kb) => run('resolve_ticket', { p_ticket: t.id, p_resolution: res, p_kb_code: kb || null }, 'Ticket resuelto. Se notificó al solicitante.')}
            onEscalate={(lvl, reason, who) => run('escalate_ticket', { p_ticket: t.id, p_level: lvl, p_reason: reason, p_assignee: who || null }, `Escalado a ${lvl}`)}
            onClose={(reason) => run('close_ticket', { p_ticket: t.id, p_reason: reason }, 'Ticket cerrado')} />}
          {canConfirm && <ConfirmBox busy={busy}
            onClose={(r, c) => run('confirm_close', { p_ticket: t.id, p_rating: r, p_comment: c }, '¡Gracias por calificar!')}
            onReopen={(reason) => run('reopen_ticket', { p_ticket: t.id, p_reason: reason }, 'Ticket reabierto')} />}
          {t.rating && (
            <div className="card p-4 flex items-center gap-3">
              <Stars value={t.rating} size="w-5 h-5" />
              <span className="text-sm text-slate-600">{t.rating_comment || 'Sin comentario'}</span>
            </div>
          )}

          {/* Bitácora */}
          <div className="card p-5">
            <h3 className="font-bold mb-4 flex items-center gap-2"><MessageSquare className="w-4 h-4" /> Bitácora del ticket</h3>
            <ol className="relative border-l-2 border-slate-100 ml-2 space-y-4">
              {events.map((e) => (
                <li key={e.id} className="ml-4">
                  <span className={`absolute -left-[7px] w-3 h-3 rounded-full border-2 border-white ${e.kind === 'alerta_sla' || e.kind === 'rechazado' ? 'bg-red-500' : e.kind === 'resuelto' || e.kind === 'cerrado' || e.kind === 'cambio_aplicado' ? 'bg-emerald-500' : e.kind === 'problema' ? 'bg-violet-500' : 'bg-brand-500'}`} />
                  <div className="text-xs text-slate-500">{fmtDateTime(e.created_at)} · <b className="text-slate-700">{EVENT_LABEL[e.kind] || e.kind}</b>{e.actor_id && people[e.actor_id] ? ` · ${people[e.actor_id].full_name}` : ''}</div>
                  <div className="text-sm mt-0.5">{e.message}</div>
                </li>
              ))}
            </ol>
            {t.status !== 'cerrado' && (mine || staffUser || role === 'transporte') && (
              <NoteBox busy={busy} onSend={(m) => run('add_ticket_note', { p_ticket: t.id, p_message: m }, 'Nota agregada')} />
            )}
          </div>
        </div>

        {/* Ficha lateral */}
        <div className="space-y-4">
          <div className="card p-5 space-y-3">
            <h3 className="font-bold flex items-center gap-2"><Clock className="w-4 h-4" /> SLA</h3>
            <SlaBadge t={t} now={now} />
            <SlaBar t={t} now={now} />
            {sla.firstLabel && <div className="text-xs text-slate-500">{sla.firstLabel}</div>}
            <dl className="text-sm grid grid-cols-2 gap-y-1.5">
              <dt className="text-slate-500">1ra respuesta</dt><dd className="text-right">{t.first_response_at ? fmtTime(t.first_response_at) : `antes de ${fmtTime(t.first_response_due)}`}</dd>
              <dt className="text-slate-500">Resolver antes de</dt><dd className="text-right">{fmtDateTime(t.resolution_due)}</dd>
              <dt className="text-slate-500">Workaround</dt><dd className="text-right text-xs">{PRIORITY[t.priority].workaround.split('(')[0]}</dd>
            </dl>
          </div>
          <div className="card p-5">
            <dl className="text-sm space-y-2.5">
              <Row icon={User} k="Solicitante" v={requester ? `${requester.full_name}` : t.contact} />
              <Row icon={UserCheck} k="Responsable" v={assignee ? `${assignee.full_name}${assignee.title ? ` · ${assignee.title}` : ''}` : 'Sin asignar'} />
              <Row icon={Layers} k="Categoría" v={t.category} />
              <Row icon={Send} k="Canal" v={CHANNEL[t.channel]} />
              <Row icon={ArrowUpRight} k="Impacto / urgencia" v={`${IMPACT.find((i) => i.value === t.impact)?.label} · ${URGENCY.find((u) => u.value === t.urgency)?.label}`} />
              <Row icon={Cpu} k="Activo de TI (CI)" v={ci ? <span><b className="font-mono">{ci.code}</b> · {ci.name}</span> : '—'} />
              {t.prerequisites && <Row icon={ShieldCheck} k="Requisitos previos" v={t.prerequisites} />}
              <Row icon={Clock} k="Registrado" v={fmtDateTime(t.created_at)} />
            </dl>
          </div>
          {kb && (
            <div className="card p-5">
              <h3 className="font-bold flex items-center gap-2 mb-1"><BookOpen className="w-4 h-4" /> {kb.code}</h3>
              <div className="text-sm font-semibold">{kb.title}</div>
              {staffUser && <ol className="list-decimal ml-5 mt-2 text-sm text-slate-600 space-y-1">{kb.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
              {!staffUser && <p className="text-sm text-slate-600 mt-1">{kb.summary}</p>}
            </div>
          )}
          {backTo && <Link to={backTo} className="btn-ghost w-full">Volver</Link>}
        </div>
      </div>
    </div>
  )
}

const Row = ({ icon: Icon, k, v }) => (
  <div className="flex gap-3"><Icon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
    <div className="min-w-0"><dt className="text-xs text-slate-500">{k}</dt><dd className="font-medium break-words">{v}</dd></div></div>
)

function NoteBox({ onSend, busy }) {
  const [m, setM] = useState('')
  return (
    <form className="mt-5 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await onSend(m)) setM('') }}>
      <input className="input" placeholder="Agregar una nota a la bitácora…" value={m} onChange={(e) => setM(e.target.value)} />
      <button className="btn-dark" disabled={busy || !m.trim()}><Send className="w-4 h-4" /></button>
    </form>
  )
}

function ApproveBox({ onDo, busy }) {
  const [reason, setReason] = useState('')
  return (
    <div className="card p-5 border-violet-200 bg-violet-50/40">
      <h3 className="font-bold mb-1">Aprobación de la Unidad de Transporte</h3>
      <p className="text-sm text-slate-600 mb-3">Esta solicitud altera la operación oficial. Si la apruebas, pasa a la Mesa de Ayuda para su ejecución.</p>
      <textarea className="input" rows={2} placeholder="Comentario (obligatorio si rechazas)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="flex gap-2 mt-3">
        <button className="btn-primary flex-1" disabled={busy} onClick={() => onDo(true, reason)}><CheckCircle2 className="w-4 h-4" /> Aprobar</button>
        <button className="btn-danger flex-1" disabled={busy || !reason.trim()} onClick={() => onDo(false, reason)}><XCircle className="w-4 h-4" /> Rechazar</button>
      </div>
    </div>
  )
}

function AssignBox({ t, staff, onDo, busy }) {
  const [who, setWho] = useState(t.assigned_to || '')
  const [impact, setImpact] = useState(t.impact)
  const [urgency, setUrgency] = useState(t.urgency)
  const suggested = suggestAssignee(t, staff)
  useEffect(() => { if (!who && suggested) setWho(suggested.id) }, [suggested, who])
  return (
    <div className="card p-5">
      <h3 className="font-bold mb-3">Priorizar y asignar</h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <div><label className="label">Impacto</label>
          <select className="input" value={impact} onChange={(e) => setImpact(e.target.value)}>{IMPACT.map((i) => <option key={i.value} value={i.value}>{i.value} · {i.label}</option>)}</select></div>
        <div><label className="label">Urgencia</label>
          <select className="input" value={urgency} onChange={(e) => setUrgency(e.target.value)}>{URGENCY.map((i) => <option key={i.value} value={i.value}>{i.value} · {i.label}</option>)}</select></div>
        <div><label className="label">Responsable</label>
          <select className="input" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Elegir…</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name.split(' ').slice(0, 2).join(' ')} · {s.title}</option>)}
          </select></div>
      </div>
      {suggested && <p className="text-xs text-slate-500 mt-2">Sugerido por el CI <b>{t.ci_code}</b>: {suggested.full_name} ({suggested.title}).</p>}
      <button className="btn-primary mt-3" disabled={busy || !who} onClick={() => onDo({ p_ticket: t.id, p_assignee: who, p_impact: impact, p_urgency: urgency })}>
        <UserCheck className="w-4 h-4" /> {t.assigned_to ? 'Reasignar' : 'Asignar'} (P{calc(impact, urgency)})
      </button>
    </div>
  )
}
const calc = (i, u) => ({ alto: { alta: 1, media: 2, baja: 3 }, medio: { alta: 2, media: 3, baja: 4 }, bajo: { alta: 3, media: 4, baja: 4 } }[i][u])
function suggestAssignee(t, staff) {
  const by = (re) => staff.find((s) => re.test(s.title || ''))
  if (t.ci_code?.startsWith('GPS')) return by(/problem/i)
  if (t.ci_code?.startsWith('APP') || t.catalog_id === 'TRA-01') return by(/change/i)
  if (t.ci_code === 'SRV-CLOUD-01') return by(/owner/i)
  return by(/service desk/i)
}

function ResolveBox({ t, kbs, staff, role, onResolve, onEscalate, onClose, busy }) {
  const [tab, setTab] = useState('resolver')
  const [res, setRes] = useState('')
  const [kb, setKb] = useState(t.kb_code || '')
  const [lvl, setLvl] = useState(t.support_level === 'N1' ? 'N2' : 'N3')
  const [reason, setReason] = useState('')
  const [who, setWho] = useState('')
  const canClose = ['mesa_ayuda', 'product_owner'].includes(role)
  const kbObj = kbs.find((k) => k.code === kb)
  return (
    <div className="card p-5">
      <div className="flex gap-1 mb-4 bg-slate-100 rounded-xl p-1 w-fit">
        {[['resolver', 'Resolver'], ['escalar', 'Escalar'], ...(canClose ? [['cerrar', 'Derivar / cerrar']] : [])].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${tab === k ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}>{l}</button>
        ))}
      </div>
      {tab === 'resolver' && (
        <div className="space-y-3">
          <div><label className="label">Guía de la Base de Conocimiento</label>
            <select className="input" value={kb} onChange={(e) => { setKb(e.target.value); const k = kbs.find((x) => x.code === e.target.value); if (k && !res) setRes(k.summary.split(':').pop().trim()) }}>
              <option value="">Sin guía</option>{kbs.map((k) => <option key={k.code} value={k.code}>{k.code} · {k.title}</option>)}
            </select>
            {kbObj && <p className="text-xs text-slate-500 mt-1.5">{kbObj.summary}</p>}</div>
          <div><label className="label">Acción realizada (se notifica al usuario)</label>
            <textarea className="input" rows={3} value={res} onChange={(e) => setRes(e.target.value)} placeholder="Ej.: Se activó la ubicación de respaldo y se publicó el aviso en ruta." /></div>
          <button className="btn-primary" disabled={busy || !res.trim()} onClick={() => onResolve(res, kb)}><Wrench className="w-4 h-4" /> Marcar como Resuelto</button>
        </div>
      )}
      {tab === 'escalar' && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="label">Nivel</label>
              <select className="input" value={lvl} onChange={(e) => setLvl(e.target.value)}>
                <option value="N2">N2 · Change & Release / Problem Manager</option>
                <option value="N3">N3 · Proveedor externo (cloud, mapas, telecom)</option>
              </select></div>
            <div><label className="label">Responsable (opcional)</label>
              <select className="input" value={who} onChange={(e) => setWho(e.target.value)}>
                <option value="">Mantener</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.full_name.split(' ').slice(0, 2).join(' ')} · {s.title}</option>)}
              </select></div>
          </div>
          <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo del escalamiento (queda en la bitácora)" />
          <button className="btn-dark" disabled={busy || !reason.trim()} onClick={() => onEscalate(lvl, reason, who)}><ArrowUpRight className="w-4 h-4" /> Escalar a {lvl}</button>
        </div>
      )}
      {tab === 'cerrar' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Para casos fuera del catálogo: se cierra el ticket derivándolo formalmente al área competente.</p>
          <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej.: Avería mecánica. Derivado al taller de Servicios Generales." />
          <button className="btn-danger" disabled={busy || !reason.trim()} onClick={() => onClose(reason)}><Ban className="w-4 h-4" /> Cerrar y derivar</button>
        </div>
      )}
    </div>
  )
}

function ConfirmBox({ onClose, onReopen, busy }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [reopen, setReopen] = useState(false)
  const [reason, setReason] = useState('')
  return (
    <div className="card p-5 border-emerald-200">
      <h3 className="font-bold">¿Se solucionó tu caso?</h3>
      {!reopen ? (
        <>
          <p className="text-sm text-slate-600 mb-3">Califica la atención para cerrar el ticket. Si no respondes en 48 h, la Mesa de Ayuda lo cierra automáticamente.</p>
          <Stars value={rating} onChange={setRating} />
          <textarea className="input mt-3" rows={2} placeholder="Comentario (opcional)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex gap-2 mt-3">
            <button className="btn-primary flex-1" disabled={busy || !rating} onClick={() => onClose(rating, comment)}><CheckCircle2 className="w-4 h-4" /> Confirmar y cerrar</button>
            <button className="btn-ghost" onClick={() => setReopen(true)}><RotateCcw className="w-4 h-4" /> Sigue fallando</button>
          </div>
        </>
      ) : (
        <>
          <textarea className="input mt-3" rows={2} placeholder="¿Qué sigue fallando?" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-2 mt-3">
            <button className="btn-dark flex-1" disabled={busy || !reason.trim()} onClick={() => onReopen(reason)}><RotateCcw className="w-4 h-4" /> Reabrir ticket</button>
            <button className="btn-ghost" onClick={() => setReopen(false)}>Cancelar</button>
          </div>
        </>
      )}
    </div>
  )
}

function RouteChangePreview({ payload, canApply, applied, onApply, busy, approved }) {
  return (
    <div className="card p-5">
      <h3 className="font-bold flex items-center gap-2 mb-1"><MapPin className="w-4 h-4" /> Cambio propuesto · Ruta {payload.route_id}</h3>
      {payload.reason && <p className="text-sm text-slate-600 mb-2">{payload.reason}</p>}
      <ol className="text-sm divide-y divide-slate-100 border border-slate-100 rounded-xl">
        {payload.stops.map((s, i) => (
          <li key={i} className="flex justify-between px-3 py-1.5"><span>{i + 1}. {s.name}</span><span className="text-slate-500 font-mono">{hhmm(s.scheduled_time)}</span></li>
        ))}
      </ol>
      {applied ? <p className="text-sm text-emerald-700 font-semibold mt-3">Aplicado el {fmtDateTime(applied)}.</p>
        : !approved ? <p className="text-sm text-violet-700 mt-3">Esperando aprobación de la Unidad de Transporte.</p>
        : canApply ? <button className="btn-primary mt-3" disabled={busy} onClick={onApply}><Wrench className="w-4 h-4" /> Aplicar cambio (Change Enablement)</button>
        : <p className="text-sm text-slate-500 mt-3">Aprobado. Lo aplica el Change & Release Manager.</p>}
    </div>
  )
}
