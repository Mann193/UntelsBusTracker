import { Ban, CheckCircle2 } from 'lucide-react'
import { useTable } from '../../lib/live'

const PROFILES = [['estudiante', 'Estudiante'], ['conductor', 'Conductor'], ['transporte', 'Unidad de Transporte']]

export default function Catalog() {
  const [items] = useTable('catalog_items', 'sort')
  return (
    <div className="max-w-6xl space-y-5">
      <div><h1 className="text-2xl font-extrabold">Catálogo de servicios</h1><p className="text-slate-500">Filtrado por perfil: cada usuario solo ve y registra lo que le corresponde.</p></div>
      <div className="grid lg:grid-cols-3 gap-4">
        {PROFILES.map(([k, l]) => (
          <div key={k} className="card p-5">
            <h3 className="font-bold mb-3">{l}</h3>
            <div className="space-y-2.5">
              {items.filter((i) => i.profile === k).map((i) => (
                <div key={i.id} className="rounded-xl border border-slate-100 p-3">
                  <div className="flex items-center gap-2 text-xs"><span className="font-mono text-slate-400">{i.id}</span>
                    <span className={`chip ${i.type === 'INC' ? 'bg-orange-100 text-orange-700' : 'bg-brand-100 text-brand-700'}`}>{i.type === 'INC' ? 'Incidente' : 'Solicitud'}</span>
                    {i.requires_approval && <span className="chip bg-violet-100 text-violet-700">Con aprobación</span>}</div>
                  <div className="font-semibold text-sm mt-1.5 flex gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />{i.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">CI: {i.ci_code || 'según la unidad'}{i.kb_code ? ` · ${i.kb_code}` : ''}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="card p-5">
        <h3 className="font-bold mb-3">Fuera del alcance de la Mesa de Ayuda TI</h3>
        <div className="grid md:grid-cols-2 gap-2.5">
          {items.filter((i) => !i.in_scope).map((i) => (
            <div key={i.id} className="rounded-xl border border-dashed border-slate-200 p-3 flex gap-3 text-sm"><Ban className="w-4 h-4 text-slate-400 mt-0.5" />
              <div><div className="font-semibold">{i.name}</div><div className="text-xs text-slate-500">Se cierra derivando a: {i.out_of_scope_area}</div></div></div>
          ))}
        </div>
      </div>
    </div>
  )
}
