import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Spinner, Input } from '../components/ui'

export default function UnifiedLogin() {
  const { login, candidateLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Determine initial role from URL if possible (e.g. /portal/login -> candidate)
  const isPortalPath = location.pathname.includes('/portal')
  const [role, setRole] = useState(isPortalPath ? 'candidate' : 'admin')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Set default credentials for easier testing if Admin
  useEffect(() => {
    if (role === 'admin') {
      setEmail('')
      setPassword('')
    } else {
      setEmail('')
      setPassword('')
    }
    setError('')
  }, [role])

  const handleSubmit = async (e) => {
    e?.preventDefault()
    setLoading(true)
    setError('')

    try {
      if (role === 'admin') {
        await login(email, password)
        navigate('/')
      } else {
        await candidateLogin(email, password)
        navigate('/portal')
      }
    } catch (err) {
      console.error("Login error:", err)
      const msg = err.response?.data?.detail || err.message || 'Login failed'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background gradients */}
      <div 
        className="absolute top-0 right-0 w-full h-[500px] bg-gradient-to-b from-indigo-50/50 to-transparent pointer-events-none"
      />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brand-100/50 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-[420px] relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className={`inline-flex w-16 h-16 rounded-2xl items-center justify-center text-white font-black text-3xl mb-5 shadow-lg transition-colors duration-500 ${role === 'admin' ? 'bg-indigo-600' : 'bg-violet-600'}`}>
            C
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tighter mb-1">Canditra</h1>
          <p className="text-slate-500 text-sm font-medium">Autonomous AI HR Platform</p>
        </div>

        {/* Unified Card */}
        <div className="bg-white rounded-[24px] p-8 border border-gray-200 shadow-xl relative overflow-hidden">
        
          <div className="flex p-1 bg-gray-100 rounded-xl mb-8 relative z-10">
            <button
              onClick={() => setRole('admin')}
              className={`flex-1 py-2.5 rounded-lg text-xs font-bold tracking-wider uppercase transition-all ${
                role === 'admin' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Admin
            </button>
            <button
              onClick={() => setRole('candidate')}
              className={`flex-1 py-2.5 rounded-lg text-xs font-bold tracking-wider uppercase transition-all ${
                role === 'candidate' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Candidate
            </button>
          </div>

          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {role === 'admin' ? 'Admin Access' : 'Candidate Portal'}
            </h2>
            <p className="text-slate-500 text-xs leading-relaxed font-medium">
              {role === 'admin' 
                ? 'Sign in to manage candidates, jobs, and recruitment workflows.' 
                : 'Enter the credentials provided to access your assessment or interview session.'
              }
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input 
              label="Email Address" 
              value={email} 
              onChange={setEmail} 
              type="email" 
              placeholder="name@company.com" 
              required 
            />
            <Input 
              label="Password" 
              value={password} 
              onChange={setPassword} 
              type="password" 
              placeholder="••••••••" 
              required 
            />

            {error && (
              <div className="text-red-700 text-[13px] font-semibold bg-red-50 border border-red-200 rounded-xl px-4 py-3 leading-tight">
                {error}
              </div>
            )}

            <button 
              type="submit" 
              disabled={loading}
              className={`w-full py-4 rounded-xl font-black text-[15px] transition-all flex items-center justify-center gap-2 mt-2 shadow-sm border border-transparent hover:-translate-y-0.5 ${
                loading ? 'opacity-50 cursor-wait' : ''
              } ${
                role === 'admin' 
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white' 
                  : 'bg-violet-600 hover:bg-violet-700 text-white'
              }`}
            >
              {loading ? (
                <><Spinner size={18} color="#fff" /> Signing in...</>
              ) : (
                role === 'admin' ? 'Launch Dashboard →' : 'Access Portal →'
              )}
            </button>
          </form>
        </div>

        {/* Footer info */}
        <div className="mt-8 text-center">
            <p className="text-[11px] text-slate-500 font-medium">
                © {new Date().getFullYear()} Canditra AI. All Rights Reserved.
            </p>
        </div>
      </div>
    </div>
  )
}
