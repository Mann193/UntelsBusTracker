export function fmtDur(ms) {
  const neg = ms < 0
  let m = Math.round(Math.abs(ms) / 60000)
  let out
  if (m < 60) out = `${m} min`
  else if (m < 60 * 24) out = `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
  else out = `${Math.floor(m / 1440)} d${Math.floor((m % 1440) / 60) ? ` ${Math.floor((m % 1440) / 60)} h` : ''}`
  return neg ? `-${out}` : out
}

const tz = 'America/Lima'
export const fmtDateTime = (d) => d ? new Date(d).toLocaleString('es-PE', { timeZone: tz, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
export const fmtTime = (d) => d ? new Date(d).toLocaleTimeString('es-PE', { timeZone: tz, hour: '2-digit', minute: '2-digit' }) : '—'
export const hhmm = (t) => (t || '').slice(0, 5)

export function timeAgo(d) {
  const ms = Date.now() - new Date(d).getTime()
  if (ms < 60000) return 'hace un momento'
  return `hace ${fmtDur(ms)}`
}

// Estado del SLA de resolución de un ticket
export function slaInfo(t, now = Date.now()) {
  const start = new Date(t.sla_start).getTime()
  const due = new Date(t.resolution_due).getTime()
  const firstDue = new Date(t.first_response_due).getTime()
  if (t.status === 'resuelto' || t.status === 'cerrado') {
    if (!t.resolved_at) return { state: 'na', label: 'Sin resolución' }
    const met = new Date(t.resolved_at).getTime() <= due
    const took = new Date(t.resolved_at).getTime() - start
    return { state: met ? 'met' : 'breached', label: met ? `Cumplido (${fmtDur(took)})` : `Vencido (${fmtDur(took)})`, met }
  }
  if (t.status === 'en_aprobacion') return { state: 'paused', label: 'Esperando aprobación' }
  if (now < start) return { state: 'pending', label: `Empieza ${fmtTimeShort(start)}` }
  const pct = (now - start) / (due - start)
  const remaining = due - now
  const firstPending = !t.first_response_at
  return {
    state: pct >= 1 ? 'breached' : pct >= 0.75 ? 'warn' : 'ok',
    pct: Math.min(1, Math.max(0, pct)),
    remaining,
    label: pct >= 1 ? `Vencido hace ${fmtDur(-remaining)}` : `Quedan ${fmtDur(remaining)}`,
    firstLabel: firstPending ? (now > firstDue ? 'Primera respuesta vencida' : `1ra respuesta en ${fmtDur(firstDue - now)}`) : null,
  }
}
function fmtTimeShort(ms) {
  return new Date(ms).toLocaleString('es-PE', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit' })
}
