import { useEffect, useState } from 'react'
import { Save, Search } from 'lucide-react'
import { supabase, rpc } from '../../lib/supabase'
import { useTable } from '../../lib/live'
import { useToast } from '../../lib/toast'
import { ROLE } from '../../lib/constants'

export default function Users() {
  const [users, setUsers] = useState([])
  const [buses] = useTable('buses', 'id')
  const [q, setQ] = useState('')
  const load = async () => { const { data } = await supabase.from('profiles').select('*').order('role').order('full_name'); setUsers(data || []) }
  useEffect(() => { load() }, [])
  const rows = users.filter((u) => `${u.full_name} ${u.email}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="max-w-5xl space-y-4">
      <div><h1 className="text-2xl font-extrabold">Usuarios y perfiles</h1>
        <p className="text-slate-500">Toda cuenta nueva entra como Estudiante. Aquí se ejecutan las altas de conductores aprobadas por Transporte.</p></div>
      <div className="relative"><Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" /><input className="input pl-9" placeholder="Buscar por nombre o correo" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="card divide-y divide-slate-100">
        {rows.map((u) => <UserRow key={u.id} u={u} buses={buses} onSaved={load} />)}
      </div>
    </div>
  )
}

function UserRow({ u, buses, onSaved }) {
  const toast = useToast()
  const [role, setRole] = useState(u.role)
  const [bus, setBus] = useState(u.bus_id || '')
  const [title, setTitle] = useState(u.title || '')
  const dirty = role !== u.role || (bus || null) !== (u.bus_id || null) || title !== (u.title || '')
  const save = async () => {
    try { await rpc('set_user_role', { p_user: u.id, p_role: role, p_bus: role === 'conductor' ? bus || null : null, p_title: title || null }); toast('Perfil actualizado'); onSaved() }
    catch (e) { toast(e.message, 'error') }
  }
  return (
    <div className="p-4 grid md:grid-cols-[1fr_170px_120px_170px_auto] gap-2 items-center">
      <div className="min-w-0"><div className="font-semibold truncate">{u.full_name}</div><div className="text-xs text-slate-500 truncate">{u.email}</div></div>
      <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>{Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <select className="input" value={bus} disabled={role !== 'conductor'} onChange={(e) => setBus(e.target.value)}><option value="">Unidad</option>{buses.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select>
      <input className="input" placeholder="Cargo" value={title} onChange={(e) => setTitle(e.target.value)} />
      <button className="btn-primary" disabled={!dirty || (role === 'conductor' && !bus)} onClick={save}><Save className="w-4 h-4" /></button>
    </div>
  )
}
