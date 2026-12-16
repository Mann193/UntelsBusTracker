import { Navigate, Route, Routes, useParams, useNavigate } from 'react-router-dom'
import { configured } from './lib/supabase'
import { AuthProvider, useAuth } from './lib/auth'
import { ToastProvider } from './lib/toast'
import { isMobileRole, isStaff } from './lib/constants'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import Guide from './pages/Guide'
import MobileShell from './pages/mobile/MobileShell'
import MobileHome from './pages/mobile/MobileHome'
import { SupportList, SupportNew, SupportDetail } from './pages/mobile/Support'
import Inbox from './pages/mobile/Inbox'
import PanelShell from './pages/panel/PanelShell'
import Dashboard from './pages/panel/Dashboard'
import Tickets from './pages/panel/Tickets'
import LiveMap from './pages/panel/LiveMap'
import Problems from './pages/panel/Problems'
import Cmdb from './pages/panel/Cmdb'
import Kb from './pages/panel/Kb'
import Catalog from './pages/panel/Catalog'
import Users from './pages/panel/Users'
import Approvals from './pages/panel/Approvals'
import RouteEditor from './pages/panel/RouteEditor'
import MyRequests from './pages/panel/MyRequests'
import TicketDetail from './components/TicketDetail'
import NewTicketForm from './components/NewTicketForm'

export default function App() {
  if (!configured) return <NotConfigured />
  return (
    <ToastProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ToastProvider>
  )
}

function AppRoutes() {
  const { session, profile, loading } = useAuth()
  if (loading) return <div className="h-full grid place-items-center"><Spinner className="w-8 h-8" /></div>
  if (!session) return <Routes><Route path="*" element={<Login />} /></Routes>
  if (!profile) return <div className="h-full grid place-items-center"><Spinner className="w-8 h-8" /></div>

  const home = isMobileRole(profile.role) ? '/app' : profile.role === 'transporte' ? '/panel/mapa' : '/panel'
  return (
    <Routes>
      <Route path="/" element={<Navigate to={home} replace />} />
      <Route path="/guia" element={<Guide />} />
      {isMobileRole(profile.role) && (
        <Route path="/app" element={<MobileShell />}>
          <Route index element={<MobileHome />} />
          <Route path="soporte" element={<SupportList />} />
          <Route path="soporte/nuevo" element={<SupportNew />} />
          <Route path="soporte/:id" element={<SupportDetail />} />
          <Route path="avisos" element={<Inbox />} />
        </Route>
      )}
      {!isMobileRole(profile.role) && (
        <Route path="/panel" element={<PanelShell />}>
          <Route index element={isStaff(profile.role) ? <Dashboard /> : <Navigate to="/panel/mapa" replace />} />
          <Route path="tickets" element={<Tickets />} />
          <Route path="tickets/:id" element={<PanelTicket />} />
          <Route path="nuevo" element={<PanelNew />} />
          <Route path="mapa" element={<LiveMap />} />
          <Route path="problemas" element={<Problems />} />
          <Route path="cmdb" element={<Cmdb />} />
          <Route path="kb" element={<Kb />} />
          <Route path="catalogo" element={<Catalog />} />
          <Route path="usuarios" element={<Users />} />
          <Route path="aprobaciones" element={<Approvals />} />
          <Route path="rutas" element={<RouteEditor />} />
          <Route path="mis" element={<MyRequests />} />
        </Route>
      )}
      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  )
}

function PanelTicket() {
  const { id } = useParams()
  return <TicketDetail ticketId={id} />
}
function PanelNew() {
  const nav = useNavigate()
  const { profile } = useAuth()
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-extrabold mb-1">{profile.role === 'transporte' ? 'Nueva solicitud' : 'Registrar ticket'}</h1>
      <p className="text-slate-500 mb-5">{profile.role === 'transporte' ? 'Para cambios de paraderos usa el Editor de rutas.' : 'Para casos que llegan por correo o portal web.'}</p>
      <NewTicketForm channelDefault="portal" exclude={profile.role === 'transporte' ? ['TRA-01'] : []} onCreated={(t) => nav(`/panel/tickets/${t.id}`)} />
    </div>
  )
}

function NotConfigured() {
  return (
    <div className="h-full grid place-items-center p-6">
      <div className="card p-8 max-w-lg">
        <h1 className="text-xl font-extrabold mb-2">Falta conectar Supabase</h1>
        <p className="text-slate-600 text-sm">Crea un archivo <code className="bg-slate-100 px-1 rounded">.env.local</code> (o configura las variables en Vercel) con:</p>
        <pre className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs mt-3 overflow-x-auto">VITE_SUPABASE_URL=https://tu-proyecto.supabase.co{'\n'}VITE_SUPABASE_ANON_KEY=tu-anon-key</pre>
        <p className="text-slate-500 text-sm mt-3">Los pasos completos están en el README del repositorio.</p>
      </div>
    </div>
  )
}
