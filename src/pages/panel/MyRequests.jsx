import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { useTickets, useNow } from '../../lib/live'
import TicketList from '../../components/TicketList'

export default function MyRequests() {
  const { profile } = useAuth()
  const { tickets } = useTickets({ requester: profile.id })
  const now = useNow(5000)
  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-end gap-3"><div><h1 className="text-2xl font-extrabold">Mis solicitudes</h1><p className="text-slate-500">Lo que la Unidad de Transporte pidió a la Mesa de Ayuda.</p></div>
        <Link to="/panel/nuevo" className="btn-primary ml-auto">Nueva solicitud</Link></div>
      <TicketList tickets={tickets} linkBase="/panel/tickets" now={now} />
    </div>
  )
}
