import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom'
import {
  Bus, Gauge, Inbox, FilePlus2, Map, SearchCheck, Database, BookOpen, LayoutGrid, UserCog, ClipboardCheck,
  Route, ListChecks, Bell, LogOut, Menu, X, FileText,
} from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useNotifications } from '../../lib/live'
import { useToast } from '../../lib/toast'
import { rpc } from '../../lib/supabase'
import { systemNotify } from '../../lib/notify'
import { ROLE, isStaff } from '../../lib/constants'
import { timeAgo } from '../../lib/format'

export default function PanelShell() {
  const { profile, signOut } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [bell, setBell] = useState(false)
  const staff = isStaff(profile.role)
  const notif = useNotifications(profile.id, (n) => {
    toast(n.body, 'info', n.title)
    systemNotify(n.title, n.body, n.ticket_id ? `/panel/tickets/${n.ticket_id}` : '/panel')
  })

  // Reglas automáticas: alerta al 75 % del SLA y cierre a las 48 h
  useEffect(() => {
    if (!staff) return
    const run = () => { rpc('check_sla_alerts').catch(() => {}); }
    rpc('auto_close_tickets').catch(() => {})
    run()
    const t = setInterval(run, 30000)
    return () => clearInterval(t)
  }, [staff])

  const items = staff ? [
    { to: '/panel', end: true, icon: Gauge, label: 'Indicadores' },
    { to: '/panel/tickets', icon: Inbox, label: 'Bandeja de tickets' },
    { to: '/panel/nuevo', icon: FilePlus2, label: 'Registrar ticket' },
    { to: '/panel/mapa', icon: Map, label: 'Mapa en vivo' },
    { to: '/panel/problemas', icon: SearchCheck, label: 'Problemas (RCA)' },
    { to: '/panel/cmdb', icon: Database, label: 'CMDB' },
    { to: '/panel/kb', icon: BookOpen, label: 'Base de conocimiento' },
    { to: '/panel/catalogo', icon: LayoutGrid, label: 'Catálogo' },
    ...(['mesa_ayuda', 'product_owner'].includes(profile.role) ? [{ to: '/panel/usuarios', icon: UserCog, label: 'Usuarios' }] : []),
  ] : [
    { to: '/panel/mapa', icon: Map, label: 'Mapa en vivo' },
    { to: '/panel/aprobaciones', icon: ClipboardCheck, label: 'Aprobaciones' },
    { to: '/panel/rutas', icon: Route, label: 'Editor de rutas' },
    { to: '/panel/mis', icon: ListChecks, label: 'Mis solicitudes' },
    { to: '/panel/nuevo', icon: FilePlus2, label: 'Nueva solicitud' },
    { to: '/panel/catalogo', icon: LayoutGrid, label: 'Catálogo' },
  ]

  const side = (
    <aside className="w-64 shrink-0 bg-brand-950 text-white h-full flex flex-col">
      <div className="p-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-brand-600 grid place-items-center"><Bus className="w-5 h-5" /></div>
        <div><div className="font-extrabold tracking-tight">UntelsBus<span className="text-lime-400">.</span></div><div className="text-[11px] text-brand-300">{staff ? 'Service Desk ITIL 4' : 'Unidad de Transporte'}</div></div>
      </div>
      <nav className="px-3 space-y-0.5 flex-1 overflow-y-auto">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${isActive ? 'bg-white/10 text-white' : 'text-brand-200 hover:bg-white/5 hover:text-white'}`}>
            <i.icon className="w-[18px] h-[18px]" /> {i.label}
          </NavLink>
        ))}
        <Link to="/guia" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-brand-200 hover:bg-white/5"><FileText className="w-[18px] h-[18px]" /> Guía PDF</Link>
      </nav>
      <div className="p-4 border-t border-white/10">
        <div className="text-sm font-semibold truncate">{profile.full_name}</div>
        <div className="text-xs text-brand-300 truncate">{profile.title || ROLE[profile.role]}</div>
        <button onClick={async () => { await signOut(); nav('/') }} className="mt-3 text-xs text-brand-200 hover:text-white flex items-center gap-1.5"><LogOut className="w-3.5 h-3.5" /> Cerrar sesión</button>
      </div>
    </aside>
  )

  return (
    <div className="h-full flex">
      <div className="hidden lg:block">{side}</div>
      {open && <div className="lg:hidden fixed inset-0 z-[1500] flex"><div className="h-full">{side}</div><button className="flex-1 bg-black/40" onClick={() => setOpen(false)} aria-label="Cerrar menú" /></div>}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 shrink-0 bg-white border-b border-slate-200 flex items-center px-4 gap-3">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Menú"><Menu className="w-5 h-5" /></button>
          <span className="chip bg-brand-50 text-brand-700">{ROLE[profile.role]}</span>
          <div className="ml-auto relative">
            <button onClick={() => { setBell(!bell); if (!bell) setTimeout(notif.markAll, 1200) }} className="relative p-2 rounded-xl hover:bg-slate-100" aria-label="Notificaciones">
              <Bell className="w-5 h-5" />
              {notif.unread > 0 && <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] grid place-items-center">{notif.unread}</span>}
            </button>
            {bell && (
              <div className="absolute right-0 top-11 w-80 card z-[1200] max-h-[70vh] overflow-y-auto">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100"><b className="text-sm">Notificaciones</b><button onClick={() => setBell(false)}><X className="w-4 h-4 text-slate-400" /></button></div>
                {notif.items.length === 0 && <div className="p-6 text-sm text-slate-500 text-center">Sin notificaciones</div>}
                {notif.items.map((n) => (
                  <Link key={n.id} onClick={() => setBell(false)} to={n.ticket_id ? `/panel/tickets/${n.ticket_id}` : '#'} className={`block px-4 py-3 border-b border-slate-50 hover:bg-slate-50 ${!n.read ? 'bg-brand-50/50' : ''}`}>
                    <div className="text-sm font-semibold">{n.title}</div>
                    {n.body && <div className="text-xs text-slate-600">{n.body}</div>}
                    <div className="text-[11px] text-slate-400 mt-0.5">{timeAgo(n.created_at)}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </header>
        <main className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-6"><Outlet /></main>
      </div>
    </div>
  )
}
