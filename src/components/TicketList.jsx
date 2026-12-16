import { Link } from 'react-router-dom'
import { Inbox } from 'lucide-react'
import { PriorityBadge, SlaBadge, StatusBadge, Empty } from './ui'
import { timeAgo } from '../lib/format'

export default function TicketList({ tickets, linkBase, now, emptyText = 'Aún no tienes tickets.' }) {
  if (!tickets.length) return <Empty icon={Inbox} title="Sin tickets">{emptyText}</Empty>
  return (
    <div className="grid gap-2.5">
      {tickets.map((t) => (
        <Link key={t.id} to={`${linkBase}/${t.id}`} className="card p-4 block hover:border-brand-200 transition">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono text-xs font-bold text-brand-700">{t.code}</span>
            <PriorityBadge p={t.priority} />
            <span className="ml-auto"><StatusBadge status={t.status} /></span>
          </div>
          <div className="font-semibold leading-snug">{t.title}</div>
          <div className="text-sm text-slate-500 line-clamp-1">{t.description}</div>
          <div className="flex items-center gap-2 mt-2 text-xs text-slate-400">
            <span>{timeAgo(t.created_at)}</span>
            <span className="ml-auto"><SlaBadge t={t} now={now} /></span>
          </div>
        </Link>
      ))}
    </div>
  )
}
