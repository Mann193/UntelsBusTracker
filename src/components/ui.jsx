import { Star, Loader2 } from 'lucide-react'
import { STATUS, PRIORITY, STATUS_ORDER } from '../lib/constants'
import { slaInfo } from '../lib/format'

export const StatusBadge = ({ status }) => (
  <span className={`chip ${STATUS[status]?.cls}`}><span className={`w-1.5 h-1.5 rounded-full ${STATUS[status]?.dot}`} />{STATUS[status]?.label}</span>
)
export const PriorityBadge = ({ p, long }) => (
  <span className={`chip ${PRIORITY[p]?.cls}`}>{long ? PRIORITY[p]?.label : PRIORITY[p]?.short}</span>
)

export function SlaBadge({ t, now }) {
  const s = slaInfo(t, now)
  const cls = {
    ok: 'bg-emerald-50 text-emerald-700', warn: 'bg-amber-100 text-amber-800', breached: 'bg-red-100 text-red-700',
    met: 'bg-emerald-50 text-emerald-700', paused: 'bg-violet-50 text-violet-700', pending: 'bg-slate-100 text-slate-600', na: 'bg-slate-100 text-slate-500',
  }[s.state]
  return <span className={`chip ${cls}`}>{s.state === 'warn' ? '⚠ ' : ''}{s.label}</span>
}

export function SlaBar({ t, now }) {
  const s = slaInfo(t, now)
  if (s.pct == null) return null
  const color = s.state === 'breached' ? 'bg-red-500' : s.state === 'warn' ? 'bg-amber-400' : 'bg-emerald-500'
  return (
    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
      <div className={`h-full ${color} transition-all`} style={{ width: `${Math.round(s.pct * 100)}%` }} />
    </div>
  )
}

// Flujo visual de los 5 estados del ticket
export function StatusFlow({ ticket }) {
  const steps = ticket.type === 'INC' ? STATUS_ORDER.filter((s) => s !== 'en_aprobacion') : STATUS_ORDER
  const rejected = ticket.status === 'cerrado' && ticket.close_reason?.startsWith('Rechazado')
  const idx = steps.indexOf(ticket.status)
  return (
    <div className="flex items-center gap-1 w-full">
      {steps.map((s, i) => {
        const done = i < idx || (i === idx && s === 'cerrado')
        const current = i === idx
        return (
          <div key={s} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
            <div className="flex items-center w-full">
              <div className={`h-1 flex-1 rounded ${i === 0 ? 'invisible' : i <= idx ? 'bg-brand-500' : 'bg-slate-200'}`} />
              <div className={`w-6 h-6 rounded-full grid place-items-center text-[11px] font-bold shrink-0
                ${current ? (rejected ? 'bg-red-500 text-white' : 'bg-brand-600 text-white ring-4 ring-brand-100') : done || i < idx ? 'bg-brand-500 text-white' : 'bg-slate-200 text-slate-500'}`}>
                {i + 1}
              </div>
              <div className={`h-1 flex-1 rounded ${i === steps.length - 1 ? 'invisible' : i < idx ? 'bg-brand-500' : 'bg-slate-200'}`} />
            </div>
            <span className={`text-[11px] text-center leading-tight ${current ? 'font-bold text-slate-900' : 'text-slate-500'}`}>
              {rejected && current ? 'Rechazado' : STATUS[s].label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export function Stars({ value = 0, onChange, size = 'w-8 h-8' }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n)} aria-label={`${n} estrellas`}>
          <Star className={`${size} ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
        </button>
      ))}
    </div>
  )
}

export const Spinner = ({ className = '' }) => <Loader2 className={`w-5 h-5 animate-spin text-brand-600 ${className}`} />

export const Empty = ({ icon: Icon, title, children }) => (
  <div className="text-center py-10 px-4 text-slate-500">
    {Icon && <Icon className="w-10 h-10 mx-auto mb-3 text-slate-300" />}
    <div className="font-semibold text-slate-700">{title}</div>
    {children && <div className="text-sm mt-1">{children}</div>}
  </div>
)

export function Segmented({ options, value, onChange, className = '' }) {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {options.map((o) => (
        <button type="button" key={o.value} onClick={() => onChange(o.value)}
          className={`text-left rounded-xl border px-3.5 py-2.5 text-sm transition ${value === o.value ? 'border-brand-500 bg-brand-50 text-brand-900 font-semibold ring-4 ring-brand-100' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
