import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase, cleanError } from './supabase'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (uid) => {
    if (!uid) { setProfile(null); return }
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).single()
    setProfile(data || null)
  }, [])

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      await loadProfile(data.session?.user?.id)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setTimeout(() => loadProfile(s?.user?.id), 0)
    })
    return () => { active = false; sub.subscription.unsubscribe() }
  }, [loadProfile])

  // El perfil cambia en vivo (p. ej. la Mesa de Ayuda asigna un rol)
  useEffect(() => {
    if (!session?.user?.id) return
    const ch = supabase.channel('my-profile')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${session.user.id}` },
        (p) => setProfile(p.new))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [session?.user?.id])

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(cleanError(error.message))
  }
  const signUp = async (email, password, fullName) => {
    if (!email.toLowerCase().endsWith('@untels.edu.pe')) throw new Error('Usa tu correo institucional @untels.edu.pe')
    const { data, error } = await supabase.auth.signUp({
      email, password, options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin },
    })
    if (error) throw new Error(cleanError(error.message))
    return data
  }
  const signOut = async () => { await supabase.auth.signOut(); setProfile(null) }

  return (
    <AuthCtx.Provider value={{ session, user: session?.user, profile, loading, signIn, signUp, signOut, reloadProfile: () => loadProfile(session?.user?.id) }}>
      {children}
    </AuthCtx.Provider>
  )
}
