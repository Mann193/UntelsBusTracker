import { BookOpen } from 'lucide-react'
import { useTable } from '../../lib/live'
import { PriorityBadge } from '../../components/ui'

export default function Kb() {
  const [kb] = useTable('kb_articles', 'code')
  return (
    <div className="max-w-4xl space-y-4">
      <div><h1 className="text-2xl font-extrabold">Base de conocimiento</h1><p className="text-slate-500">Workarounds documentados para restaurar el servicio dentro del SLA.</p></div>
      {kb.map((k) => (
        <div key={k.code} className="card p-5">
          <div className="flex items-center gap-2"><BookOpen className="w-4 h-4 text-brand-600" /><span className="font-mono font-bold">{k.code}</span>{k.priority_hint && <PriorityBadge p={k.priority_hint} long />}<span className="chip bg-slate-100 font-mono ml-auto">{k.ci_code}</span></div>
          <h3 className="font-bold text-lg mt-1">{k.title}</h3>
          <p className="text-sm text-slate-600">{k.summary}</p>
          <ol className="mt-3 space-y-1.5">{k.steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-sm"><span className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 text-xs font-bold grid place-items-center shrink-0">{i + 1}</span><span className="pt-0.5">{s}</span></li>
          ))}</ol>
        </div>
      ))}
    </div>
  )
}
