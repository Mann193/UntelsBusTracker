import { useTickets, useNow } from '../../lib/live'
import TicketList from '../../components/TicketList'
import { Spinner } from '../../components/ui'

export default function Approvals() {
  const { tickets, loading } = useTickets()
  const now = useNow(5000)
  const pending = tickets.filter((t) => t.status === 'en_aprobacion')
  const history = tickets.filter((t) => t.status !== 'en_aprobacion')
  return (
    <div className="max-w-3xl space-y-5">
      <div><h1 className="text-2xl font-extrabold">Aprobaciones</h1><p className="text-slate-500">Solicitudes que alteran la operación oficial: cambios de paraderos y altas o bajas de conductores.</p></div>
      {loading ? <Spinner /> : (
        <>
          <section><h2 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Pendientes ({pending.length})</h2>
            <TicketList tickets={pending} linkBase="/panel/tickets" now={now} emptyText="No hay solicitudes por aprobar." /></section>
          <section><h2 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-2">Historial</h2>
            <TicketList tickets={history} linkBase="/panel/tickets" now={now} emptyText="Sin historial." /></section>
        </>
      )}
    </div>
  )
}
