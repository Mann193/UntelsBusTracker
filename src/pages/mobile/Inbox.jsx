import { useEffect } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Bell, Megaphone, BellRing } from 'lucide-react'
import { useAlerts } from '../../lib/live'
import { timeAgo } from '../../lib/format'
import { enableNotifications, notifPermission } from '../../lib/notify'
import { useToast } from '../../lib/toast'
import { useState } from 'react'
import { Empty } from '../../components/ui'

export default function Inbox() {
  const { notif } = useOutletContext()
  const alerts = useAlerts()
  const toast = useToast()
  const [perm, setPerm] = useState(notifPermission())
  useEffect(() => { const t = setTimeout(() => notif.markAll(), 1500); return () => clearTimeout(t) }, [notif.items.length]) // eslint-disable-line
  return (
    <div className="p-4 space-y-5">
      <header className="pt-2"><h1 className="text-2xl font-extrabold">Avisos</h1></header>
      {perm !== 'granted' && perm !== 'unsupported' && (
        <button onClick={async () => { const p = await enableNotifications(); setPerm(p); if (p !== 'granted') toast('Activa las notificaciones desde los ajustes del navegador.', 'error') }}
          className="w-full card p-4 flex items-center gap-3 text-left border-brand-200 bg-brand-50">
          <BellRing className="w-6 h-6 text-brand-600" />
          <div><div className="font-bold">Activar notificaciones</div><div className="text-sm text-slate-600">Te avisamos cuando tu bus inicia ruta y cuando cambian tus tickets.</div></div>
        </button>
      )}
      {alerts.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400">Avisos del transporte</h2>
          {alerts.map((a) => (
            <div key={a.id} className={`card p-4 flex gap-3 ${a.level === 'critica' ? 'border-red-200 bg-red-50' : a.level === 'alerta' ? 'border-amber-200 bg-amber-50' : ''}`}>
              <Megaphone className="w-5 h-5 text-brand-600 shrink-0" />
              <div><div className="text-sm font-medium">{a.message}</div><div className="text-xs text-slate-500 mt-1">{a.route_id ? `Ruta ${a.route_id}` : 'Todas las rutas'} · {timeAgo(a.created_at)}</div></div>
            </div>
          ))}
        </section>
      )}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400">Mis notificaciones</h2>
        {notif.items.length === 0 ? <Empty icon={Bell} title="Nada por ahora" /> : notif.items.map((n) => (
          <Link key={n.id} to={n.ticket_id ? `/app/soporte/${n.ticket_id}` : '#'} className={`card p-4 block ${!n.read ? 'border-brand-200' : ''}`}>
            <div className="flex items-center gap-2">{!n.read && <span className="w-2 h-2 rounded-full bg-brand-600" />}<span className="font-semibold text-sm">{n.title}</span></div>
            {n.body && <div className="text-sm text-slate-600 mt-0.5">{n.body}</div>}
            <div className="text-xs text-slate-400 mt-1">{timeAgo(n.created_at)}</div>
          </Link>
        ))}
      </section>
    </div>
  )
}
