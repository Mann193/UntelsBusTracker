import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, ChevronLeft } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useNow, useTickets } from '../../lib/live'
import { OPEN_STATUSES } from '../../lib/constants'
import TicketList from '../../components/TicketList'
import NewTicketForm from '../../components/NewTicketForm'
import TicketDetail from '../../components/TicketDetail'
import { Spinner } from '../../components/ui'

export function SupportList() {
  const { profile } = useAuth()
  const now = useNow(5000)
  const { tickets, loading } = useTickets({ requester: profile.id })
  const open = tickets.filter((t) => OPEN_STATUSES.includes(t.status) || t.status === 'resuelto')
  const closed = tickets.filter((t) => t.status === 'cerrado')
  return (
    <div className="p-4 space-y-5">
      <header className="flex items-center justify-between pt-2">
        <div><h1 className="text-2xl font-extrabold">Soporte</h1><p className="text-sm text-slate-500">Mesa de Ayuda TI · UntelsBus</p></div>
        <Link to="/app/soporte/nuevo" className="btn-primary"><Plus className="w-4 h-4" /> Reportar</Link>
      </header>
      {loading ? <div className="grid place-items-center py-10"><Spinner /></div> : (
        <>
          <section><h2 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Activos ({open.length})</h2>
            <TicketList tickets={open} linkBase="/app/soporte" now={now} emptyText="No tienes casos abiertos." /></section>
          {closed.length > 0 && <section><h2 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Historial</h2>
            <TicketList tickets={closed} linkBase="/app/soporte" now={now} /></section>}
        </>
      )}
    </div>
  )
}

export function SupportNew() {
  const nav = useNavigate()
  return (
    <div className="p-4">
      <Link to="/app/soporte" className="text-sm font-semibold text-slate-500 flex items-center gap-1 mb-3"><ChevronLeft className="w-4 h-4" /> Soporte</Link>
      <NewTicketForm onCreated={(t) => nav(`/app/soporte/${t.id}`, { replace: true })} />
    </div>
  )
}

export function SupportDetail() {
  const { id } = useParams()
  return (
    <div className="p-4">
      <Link to="/app/soporte" className="text-sm font-semibold text-slate-500 flex items-center gap-1 mb-3"><ChevronLeft className="w-4 h-4" /> Soporte</Link>
      <TicketDetail ticketId={id} mobile />
    </div>
  )
}
