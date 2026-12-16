import { Link } from 'react-router-dom'
import { Printer, ChevronLeft, Bus } from 'lucide-react'
import { useRoutes } from '../lib/live'
import { useAuth } from '../lib/auth'
import { hhmm } from '../lib/format'
import { Spinner } from '../components/ui'
import { isMobileRole } from '../lib/constants'

// Guía de paraderos y horarios: "Descargar PDF" usa la impresión del navegador (Guardar como PDF)
export default function Guide() {
  const { routes, loading } = useRoutes()
  const { profile } = useAuth()
  const back = isMobileRole(profile?.role) ? '/app' : '/panel'
  return (
    <div className="min-h-full bg-white">
      <div className="max-w-3xl mx-auto p-6">
        <div className="no-print flex items-center justify-between mb-6">
          <Link to={back} className="text-sm font-semibold text-slate-500 flex items-center gap-1"><ChevronLeft className="w-4 h-4" /> Volver</Link>
          <button onClick={() => window.print()} className="btn-primary"><Printer className="w-4 h-4" /> Descargar PDF</button>
        </div>
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-brand-600 text-white grid place-items-center"><Bus className="w-5 h-5" /></div>
          <div>
            <h1 className="text-2xl font-extrabold">Guía de paraderos y horarios</h1>
            <p className="text-sm text-slate-500">Transporte universitario UNTELS · Turno mañana</p>
          </div>
        </div>
        {loading ? <div className="py-10 grid place-items-center"><Spinner /></div> : routes.map((r) => (
          <section key={r.id} className="mt-8 break-inside-avoid">
            <h2 className="font-extrabold text-lg flex items-center gap-2"><span className="w-3 h-3 rounded-full" style={{ background: r.color }} /> Ruta {r.id} · {r.name}</h2>
            <table className="w-full mt-3 text-sm border border-slate-200">
              <thead className="bg-slate-50"><tr><th className="text-left p-2 w-12">N.º</th><th className="text-left p-2">Paradero</th><th className="text-right p-2 w-24">Hora</th></tr></thead>
              <tbody>{r.stops.map((s) => (
                <tr key={s.id} className="border-t border-slate-100"><td className="p-2 font-mono">{String(s.seq).padStart(2, '0')}</td><td className="p-2">{s.name}</td><td className="p-2 text-right font-mono">{hhmm(s.scheduled_time)}</td></tr>
              ))}</tbody>
            </table>
            <p className="text-xs text-slate-500 mt-2">Duración aproximada: {Math.round(r.durationSec / 60)} min · {(r.path.total / 1000).toFixed(1)} km</p>
          </section>
        ))}
        <p className="text-xs text-slate-400 mt-10">Horarios referenciales. Consulta la ubicación en tiempo real en la app UntelsBus. Soporte: botón Soporte de la app o Mesa de Ayuda TI.</p>
      </div>
    </div>
  )
}
