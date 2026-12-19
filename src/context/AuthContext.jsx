import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]             = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const request = React.useRef(0)

  const fetchProfile = React.useCallback(async (userId, email) => {
    const id = ++request.current
    try {
      const read = () => supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      let { data, error } = await read()
      if (error) throw error
      if (id !== request.current) return
      if (!data) {
        const created = await supabase.from('profiles')
          .insert({ id: userId, email: email ?? '', plan_active: true }).select().single()
        if (created.error?.code === '23505') data = (await read()).data
        else if (created.error) throw created.error
        else data = created.data
      }
      if (!data) throw new Error('Perfil indisponível')
      if (id === request.current) setResult({ userId, data })
    } catch (error) {
      if (id === request.current) setResult({ userId, error })
    }
  }, [])

  useEffect(() => {
    if (user) fetchProfile(user.id, user.email)
    else setResult(null)
    return () => { ++request.current }
  }, [user?.id, user?.email, fetchProfile])

  const current = user && result?.userId === user.id ? result : null
  const profile = current?.data ?? null
  const profileError = current?.error

  useEffect(() => {
    let sub

    const init = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        if (error) {
          console.error('[auth] getSession error:', error.message)
          setLoading(false)
          return
        }
        setUser(session?.user ?? null)
      } catch (e) {
        console.error('[auth] init exception:', e.message)
      } finally {
        setLoading(false)
      }
    }

    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(prev => {
        const next = session?.user ?? null
        if (prev?.id && next?.id && prev.id === next.id) return prev
        return next
      })
    })
    sub = subscription

    return () => sub?.unsubscribe()
  }, [])

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const refreshProfile = () => user && fetchProfile(user.id, user.email)

  const OWNER_ACCESS = user?.email === 'regeditelite@gmail.com'

  const isAdmin   = OWNER_ACCESS || profile?.is_admin === true
  const planActive = OWNER_ACCESS || isAdmin || (
    profile?.plan_active === true &&
    (!profile?.plan_expires_at || new Date(profile.plan_expires_at) > new Date())
  )

  return (
    <AuthContext.Provider value={{ user, profile, profileError, loading: loading || (!!user && !current), isAdmin, planActive, signIn, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
