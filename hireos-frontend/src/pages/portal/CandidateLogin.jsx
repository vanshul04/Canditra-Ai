import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function CandidateLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { candidateLogin } = useAuth()
  const navigate = useNavigate()

  const submit = async (e) => {
    e?.preventDefault()
    setLoading(true); setError('')
    try {
      await candidateLogin(email, password)
      navigate('/portal')
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Login failed')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: 'radial-gradient(ellipse at 60% 20%, #001a2e 0%, #050a0f 60%)' }}>
      {/* Animated background orbs */}
      <div style={{ position:'absolute', top:'15%', left:'50%', transform:'translateX(-50%)', width:'500px', height:'500px', background:'radial-gradient(circle, rgba(0,212,255,0.06) 0%, transparent 70%)', borderRadius:'50%', pointerEvents:'none' }} />
      <div style={{ position:'absolute', bottom:'20%', right:'10%', width:'300px', height:'300px', background:'radial-gradient(circle, rgba(139,92,246,0.05) 0%, transparent 70%)', borderRadius:'50%', pointerEvents:'none' }} />

      <div style={{ width:'100%', maxWidth:'420px', padding:'24px', position:'relative', zIndex:10 }}>
        {/* Header */}
        <div style={{ textAlign:'center', marginBottom:'40px' }}>
          <div style={{ display:'inline-flex', width:'68px', height:'68px', background:'linear-gradient(135deg,#00d4ff,#0099cc)', borderRadius:'20px', alignItems:'center', justifyContent:'center', fontSize:'32px', fontWeight:900, color:'#000', marginBottom:'20px', boxShadow:'0 0 40px rgba(0,212,255,0.3)' }}>C</div>
          <h1 style={{ fontSize:'28px', fontWeight:900, color:'#fff', margin:'0 0 6px', letterSpacing:'-0.5px' }}>Candidate Portal</h1>
          <p style={{ color:'#64748b', fontSize:'14px', margin:0 }}>Canditra — AI-Powered Assessment Platform</p>
        </div>

        {/* Login Card */}
        <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'20px', padding:'32px', backdropFilter:'blur(12px)' }}>
          <p style={{ color:'#94a3b8', fontSize:'13px', textAlign:'center', marginBottom:'24px', lineHeight:1.5 }}>
            Enter your credentials sent by the HR team to access your assessment or interview.
          </p>
          <form onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:'16px' }}>
            <div>
              <label style={{ display:'block', fontSize:'11px', fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'1px', marginBottom:'8px' }}>Email Address</label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)} required
                placeholder="your@email.com"
                style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'12px', padding:'12px 16px', color:'#fff', fontSize:'14px', outline:'none', boxSizing:'border-box', transition:'border-color 0.2s' }}
                onFocus={e => e.target.style.borderColor='rgba(0,212,255,0.4)'}
                onBlur={e => e.target.style.borderColor='rgba(255,255,255,0.1)'}
              />
            </div>
            <div>
              <label style={{ display:'block', fontSize:'11px', fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'1px', marginBottom:'8px' }}>Password</label>
              <input
                type="password" value={password} onChange={e => setPassword(e.target.value)} required
                placeholder="••••••••"
                style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'12px', padding:'12px 16px', color:'#fff', fontSize:'14px', outline:'none', boxSizing:'border-box', transition:'border-color 0.2s' }}
                onFocus={e => e.target.style.borderColor='rgba(0,212,255,0.4)'}
                onBlur={e => e.target.style.borderColor='rgba(255,255,255,0.1)'}
              />
            </div>

            {error && (
              <div style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.2)', borderRadius:'10px', padding:'12px 16px', color:'#fca5a5', fontSize:'13px' }}>
                {error}
              </div>
            )}

            <button type="submit" disabled={loading}
              style={{ background: loading ? 'rgba(0,212,255,0.5)' : 'linear-gradient(135deg,#00d4ff,#009fcf)', border:'none', borderRadius:'12px', padding:'14px', color:'#000', fontWeight:900, fontSize:'15px', cursor: loading ? 'not-allowed' : 'pointer', marginTop:'4px', transition:'all 0.2s', boxShadow: loading ? 'none' : '0 4px 20px rgba(0,212,255,0.3)' }}>
              {loading ? 'Signing in...' : 'Access Portal →'}
            </button>
          </form>
        </div>

        <p style={{ textAlign:'center', color:'#334155', fontSize:'12px', marginTop:'20px' }}>
          Admin login at{' '}
          <a href="/login" style={{ color:'#00d4ff', textDecoration:'none' }}>hireos admin →</a>
        </p>
      </div>
    </div>
  )
}
