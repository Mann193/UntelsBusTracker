import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Map, LifeBuoy, Bell, FileText, LogOut } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useNotifications } from '../../lib/live'
import { useToast } from '../../lib/toast'
import { systemNotify } from '../../lib/notify'

export default function MobileShell() {
  const { profile, signOut } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const notif = useNotifications(profile.id, (n) => {
    toast(n.body, 'info', n.title)
    systemNotify(n.title, n.body, n.ticket_id ? `/app/soporte/${n.ticket_id}` : '/app/avisos')
  })
  const items = [
    { to: '/app', end: true, icon: Map, label: profile.role === 'conductor' ? 'Mi unidad' : 'Mapa' },
    { to: '/app/soporte', icon: LifeBuoy, label: 'Soporte' },
    { to: '/app/avisos', icon: Bell, label: 'Avisos', badge: notif.unread },
    ...(profile.role === 'estudiante' ? [{ to: '/guia', icon: FileText, label: 'Guía' }] : []),
  ]
  return (
    <div className="h-full bg-slate-100">
      <div className="h-full max-w-md mx-auto bg-slate-50 flex flex-col relative shadow-xl">
        <main className="flex-1 min-h-0 overflow-y-auto pb-[76px]"><Outlet context={{ notif }} /></main>
        <nav className="absolute bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-slate-200 px-2 pb-[env(safe-area-inset-bottom)] z-[1000]">
          <div className="flex">
            {items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end}
                className={({ isActive }) => `flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold relative ${isActive ? 'text-brand-700' : 'text-slate-400'}`}>
                <i.icon className="w-5 h-5" />
                {i.label}
                {i.badge > 0 && <span className="absolute top-1.5 left-1/2 ml-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] grid place-items-center">{i.badge}</span>}
              </NavLink>
            ))}
            <button onClick={async () => { await signOut(); nav('/') }} className="flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-slate-400">
              <LogOut className="w-5 h-5" /> Salir
            </button>
          </div>
        </nav>
      </div>
    </div>
  )
}
