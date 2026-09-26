import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Spinner, Input } from '../components/ui'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuth()
  const navigate = useNavigate()

  const submit = async (e) => {
    e?.preventDefault()
    setLoading(true); setError('')
    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err.message)
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#050a0f] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-brand-400/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-64 h-64 bg-violet-500/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-sm relative z-10">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex w-16 h-16 bg-brand-400 rounded-2xl items-center justify-center text-black font-black text-3xl mb-5 glow-cyan">C</div>
          <h1 className="text-3xl font-black text-white tracking-tighter">Canditra</h1>
          <p className="text-slate-400 mt-1.5 text-sm">Autonomous AI HR Platform</p>
        </div>

        {/* Form */}
        <div className="glass rounded-2xl p-7">
          <form onSubmit={submit} className="space-y-4">
            <Input label="Email" value={email} onChange={setEmail} type="email" placeholder="name@company.com" required />
            <Input label="Password" value={password} onChange={setPassword} type="password" placeholder="••••••••" required />

            {error && (
              <div className="text-red-300 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading}
              className="w-full bg-brand-400 hover:bg-brand-500 disabled:opacity-50 text-black font-black py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2 mt-2">
              {loading ? <><Spinner size={16} color="#000" /> Signing in...</> : 'Sign In →'}
            </button>
          </form>
        </div>

      </div>
    </div>
  )
}
