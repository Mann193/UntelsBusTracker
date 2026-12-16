import { useState } from 'react'
import { Bus, GraduationCap, SteeringWheel, Building2, Headset, GitBranch, SearchCheck, Crown, Loader2 } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'

const DEMO = String(import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false'
const DEMO_PW = import.meta.env.VITE_DEMO_PASSWORD || 'UntelsBus2026!'
const DEMO_USERS = [
  { email: 'demo.estudiante@untels.edu.pe',  name: 'Estudiante',           sub: 'Mapa, ETA, aforo y soporte', icon: GraduationCap },
  { email: 'demo.conductor.b@untels.edu.pe', name: 'Conductor · Unidad B', sub: 'Modo Conductor, Ruta B',     icon: SteeringWheel },
  { email: 'demo.conductor.a@untels.edu.pe', name: 'Conductor · Unidad A', sub: 'Modo Conductor, Ruta A',     icon: SteeringWheel },
  { email: 'demo.transporte@untels.edu.pe',  name: 'Unidad de Transporte', sub: 'Aprobaciones y rutas',       icon: Building2 },
  { email: 'demo.mesa@untels.edu.pe',        name: 'Mesa de Ayuda',        sub: 'Jose Luis Alfaro',          icon: Headset },
  { email: 'demo.cambios@untels.edu.pe',     name: 'Change & Release',     sub: 'Cristian Diaz',             icon: GitBranch },
  { email: 'demo.problemas@untels.edu.pe',   name: 'Problem Manager',      sub: 'Oscar Nuñez',               icon: SearchCheck },
  { email: 'demo.po@untels.edu.pe',          name: 'Product Owner',        sub: 'Oliver Cusihuamán',         icon: Crown },
]

export default function Login() {
  const { signIn, signUp } = useAuth()
  const toast = useToast()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setBusy('form')
    try {
      if (mode === 'login') await signIn(email.trim(), pw)
      else {
        const r = await signUp(email.trim(), pw, name.trim())
        if (!r.session) { toast('Te enviamos un enlace de confirmación a tu correo institucional.', 'info', 'Revisa tu correo'); setMode('login') }
      }
    } catch (err) { toast(err.message, 'error') }
    finally { setBusy(null) }
  }
  const demo = async (u) => {
    setBusy(u.email)
    try { await signIn(u.email, DEMO_PW) } catch (err) { toast(err.message, 'error') } finally { setBusy(null) }
  }

  return (
    <div className="min-h-full bg-brand-950 text-white">
      <div className="max-w-6xl mx-auto px-5 py-10 lg:py-16 grid lg:grid-cols-2 gap-10 items-start">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div className="w-11 h-11 rounded-2xl bg-brand-600 grid place-items-center"><Bus className="w-6 h-6" /></div>
            <div className="font-extrabold text-xl tracking-tight">UntelsBus<span className="text-lime-400">.</span></div>
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold leading-[1.05] tracking-tight">Sabe dónde viene tu bus<br /><span className="text-lime-400">antes de salir.</span></h1>
          <p className="text-brand-200 mt-4 max-w-md">Ubicación en tiempo real, hora estimada de llegada y aforo del transporte de la UNTELS, con una Mesa de Ayuda ITIL 4 que responde con plazos.</p>

          <form onSubmit={submit} className="mt-8 bg-white text-slate-900 rounded-3xl p-6 max-w-md space-y-3">
            <div className="flex gap-1 bg-slate-100 rounded-xl p-1 mb-2">
              {[['login', 'Ingresar'], ['signup', 'Crear cuenta']].map(([k, l]) => (
                <button type="button" key={k} onClick={() => setMode(k)} className={`flex-1 py-2 rounded-lg text-sm font-semibold ${mode === k ? 'bg-white shadow' : 'text-slate-500'}`}>{l}</button>
              ))}
            </div>
            {mode === 'signup' && <div><label className="label">Nombre completo</label><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>}
            <div><label className="label">Correo institucional</label><input className="input" type="email" required placeholder="usuario@untels.edu.pe" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div><label className="label">Contraseña</label><input className="input" type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
            <button className="btn-primary w-full py-3" disabled={!!busy}>{busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : mode === 'login' ? 'Ingresar' : 'Crear cuenta'}</button>
            <p className="text-xs text-slate-500">Solo correos @untels.edu.pe. Tratamos tus datos según la Ley N.º 29733; no guardamos tu ubicación personal.</p>
          </form>
        </div>

        {DEMO && (
          <div className="lg:pt-20">
            <div className="text-sm font-semibold text-brand-300 uppercase tracking-wider mb-3">Modo demostración · elige un perfil</div>
            <div className="grid sm:grid-cols-2 gap-3">
              {DEMO_USERS.map((u) => (
                <button key={u.email} onClick={() => demo(u)} disabled={!!busy}
                  className="text-left rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 p-4 flex gap-3 items-center transition disabled:opacity-60">
                  <div className="w-10 h-10 rounded-xl bg-brand-600/40 grid place-items-center shrink-0">
                    {busy === u.email ? <Loader2 className="w-5 h-5 animate-spin" /> : <u.icon className="w-5 h-5 text-lime-400" />}
                  </div>
                  <div><div className="font-bold">{u.name}</div><div className="text-xs text-brand-200">{u.sub}</div></div>
                </button>
              ))}
            </div>
            <p className="text-xs text-brand-300 mt-4">Tip para la exposición: abre el Conductor en el celular y la Mesa de Ayuda en la laptop.</p>
          </div>
        )}
      </div>
    </div>
  )
}
