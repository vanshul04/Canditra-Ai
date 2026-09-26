import { createContext, useContext, useState, useCallback } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // ── Admin / Recruiter session ────────────────────────────────────────────
  const [token, setToken] = useState(() => localStorage.getItem('canditra_token') || localStorage.getItem('hireos_token'))
  const [role,  setRole]  = useState(() => localStorage.getItem('canditra_role') || localStorage.getItem('hireos_role'))
  const [user,  setUser]  = useState(null)

  // ── Candidate Portal session ─────────────────────────────────────────────
  const [candidateToken,  setCandidateToken]  = useState(() => localStorage.getItem('canditra_candidate_token') || localStorage.getItem('hireos_candidate_token'))
  const [candidateData,   setCandidateData]   = useState(() => {
    try {
      const stored = localStorage.getItem('canditra_candidate_data') || localStorage.getItem('hireos_candidate_data') || 'null'
      return JSON.parse(stored)
    }
    catch { return null }
  })

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('canditra_token', data.access_token)
    localStorage.setItem('canditra_role',  data.role)
    localStorage.setItem('hireos_token', data.access_token)
    localStorage.setItem('hireos_role',  data.role)
    setToken(data.access_token)
    setRole(data.role)
    return data
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('canditra_token')
    localStorage.removeItem('canditra_role')
    localStorage.removeItem('hireos_token')
    localStorage.removeItem('hireos_role')
    setToken(null)
    setRole(null)
    setUser(null)
  }, [])

  const candidateLogin = useCallback(async (email, password) => {
    const { data } = await api.post('/portal/login', { email, password })
    localStorage.setItem('canditra_candidate_token', data.access_token)
    localStorage.setItem('canditra_candidate_data', JSON.stringify(data))
    localStorage.setItem('hireos_candidate_token', data.access_token)
    localStorage.setItem('hireos_candidate_data', JSON.stringify(data))
    setCandidateToken(data.access_token)
    setCandidateData(data)
    return data
  }, [])

  const candidateLogout = useCallback(() => {
    localStorage.removeItem('canditra_candidate_token')
    localStorage.removeItem('canditra_candidate_data')
    localStorage.removeItem('hireos_candidate_token')
    localStorage.removeItem('hireos_candidate_data')
    setCandidateToken(null)
    setCandidateData(null)
  }, [])

  return (
    <AuthContext.Provider value={{
      // Admin
      token, role, user, login, logout, isAuthed: !!token,
      // Candidate
      candidateToken, candidateData, candidateLogin, candidateLogout,
      isCandidate: !!candidateToken,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
