import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/client'

const STATUS_CONFIG = {
  none:      { icon: '⏳', color: '#64748b', label: 'Pending Activation' },
  test:      { icon: '📝', color: '#f59e0b', label: 'Assessment Ready' },
  interview: { icon: '🎙️', color: '#8b5cf6', label: 'Interview Ready' },
  completed: { icon: '✅', color: '#10b981', label: 'Completed' },
}

export default function CandidatePortal() {
  const { candidateToken, candidateData, candidateLogout } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    if (!candidateToken) { navigate('/portal/login'); return }
    const fetchProfile = async () => {
      try {
        const { data } = await api.get('/portal/me', {
          headers: { Authorization: `Bearer ${candidateToken}` }
        })
        setProfile(data)
      } catch {
        candidateLogout()
        navigate('/portal/login')
      }
      setLoading(false)
    }
    fetchProfile()
  }, [candidateToken])

  const handleLogout = () => {
    candidateLogout()
    navigate('/portal/login')
  }

  if (loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full mx-auto mb-4 animate-spin" />
        <p className="text-slate-500 text-sm font-medium">Loading your portal...</p>
      </div>
    </div>
  )

  const status = profile?.portal_status || 'none'
  const statusInfo = STATUS_CONFIG[status] || STATUS_CONFIG.none
  const cheatCount = profile?.cheat_flags?.length || 0

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-6 font-sans">
      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:none } }
        .portal-card { animation: fadeIn 0.4s ease-out forwards; }
      `}</style>

      {/* Top nav */}
      <div className="max-w-4xl mx-auto mb-10 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-brand-600 rounded-xl flex items-center justify-center font-black text-white text-xl shadow-sm">
            C
          </div>
          <div>
            <div className="text-gray-900 font-bold text-lg tracking-tight">Canditra Candidate Portal</div>
            <div className="text-slate-500 text-sm">Autonomous AI Assessment Platform</div>
          </div>
        </div>
        <button onClick={handleLogout} className="bg-white border border-gray-200 hover:bg-gray-50 text-slate-600 rounded-lg px-4 py-2 text-sm font-semibold transition-colors shadow-sm">
          Sign Out
        </button>
      </div>

      <div className="max-w-4xl mx-auto portal-card">
        {/* Welcome banner */}
        <div className="bg-white border border-gray-200 rounded-2xl p-8 mb-8 flex items-center justify-between flex-wrap gap-4 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-brand-500"></div>
          <div>
            <h1 className="text-gray-900 text-3xl font-black mb-1.5 tracking-tight">
              Welcome, {profile?.full_name?.split(' ')[0]} 👋
            </h1>
            <p className="text-slate-500 text-base m-0">
              Applying for: <span className="text-brand-600 font-bold">{profile?.job_title || 'Role not assigned'}</span>
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl mb-1">{statusInfo.icon}</div>
            <div style={{ color: statusInfo.color }} className="font-bold text-sm tracking-wide uppercase">{statusInfo.label}</div>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label:'Assessment Score', value: profile?.ai_assessment_score != null ? `${Math.round(profile.ai_assessment_score)}/100` : '—', color:'text-brand-600' },
            { label:'Interview Score', value: profile?.interview_score != null ? `${Math.round(profile.interview_score)}/100` : '—', color:'text-indigo-600' },
            { label:'Attempts', value: profile?.attempt_count ?? 0, color:'text-amber-600' },
          ].map(s => (
            <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
              <div className={`text-3xl font-black mb-1 ${s.color}`}>{s.value}</div>
              <div className="text-slate-500 text-xs font-bold uppercase tracking-wider">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Module cards */}
        {profile?.stage !== 'rejected' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ModuleCard
              icon="📝"
              title="Technical Assessment V2"
              description="Enterprise AI-proctored multi-section evaluation (MCQ, Coding Sandbox, SQL Engine, System Debugging). Timed, fullscreen, and proctored."
              active={status === 'test'}
              score={profile?.ai_assessment_score}
              locked={status === 'none'}
              completed={status === 'interview' || status === 'completed'}
              cheatCount={cheatCount}
              onClick={() => navigate('/portal/assessment-v2')}
              actionLabel="Start Assessment V2"
              completedLabel="Assessment Completed"
              lockedLabel="Awaiting Activation"
            />
            <ModuleCard
              icon="🎙️"
              title="AI Interview"
              description="Live AI-conducted interview with TTS questions and speech-to-text response capture. Personalized to your test performance."
              active={status === 'interview'}
              score={profile?.interview_score}
              locked={status === 'none' || status === 'test'}
              completed={status === 'completed'}
              onClick={() => navigate('/portal/interview')}
              actionLabel="Start Interview"
              completedLabel="Interview Completed"
              lockedLabel={status === 'test' ? 'Complete Assessment First' : 'Awaiting Activation'}
            />
          </div>
        )}

        {cheatCount > 0 && profile?.stage !== 'rejected' && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mt-6 flex items-center gap-4">
            <span className="text-2xl">⚠️</span>
            <div>
              <div className="text-red-800 text-sm font-bold">Proctoring Flags Detected</div>
              <div className="text-red-600 text-xs">{cheatCount} integrity violation{cheatCount !== 1 ? 's' : ''} recorded during your session.</div>
            </div>
          </div>
        )}

        {profile?.stage === 'rejected' && (
          <div className="bg-white border border-red-200 shadow-sm rounded-2xl p-10 mt-6 text-center animate-fade-up relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-1.5 bg-red-500"></div>
            <div className="text-6xl mb-4">🛑</div>
            <h2 className="text-red-600 text-2xl font-black mb-3">Application Update</h2>
            <p className="text-slate-600 text-base leading-relaxed mb-6 max-w-lg mx-auto">
              Thank you for your interest in the <span className="font-bold text-gray-900">{profile?.job_title}</span> position. 
              At this time, we have decided to move forward with other candidates. 
              As a result, your portal access for assessments and interviews has been deactivated.
            </p>
            <div className="pt-6 border-t border-gray-100 text-slate-500 text-sm font-medium">
              We wish you the best of luck in your future endeavors.
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function ModuleCard({ icon, title, description, active, score, locked, completed, cheatCount, onClick, actionLabel, completedLabel, lockedLabel }) {
  const stateCls = active 
    ? 'border-brand-300 bg-brand-50 shadow-md ring-1 ring-brand-500 ring-opacity-50' 
    : completed 
      ? 'border-emerald-200 bg-emerald-50/30' 
      : 'border-gray-200 bg-white shadow-sm hover:shadow'
      
  return (
    <div className={`rounded-2xl p-7 flex flex-col gap-4 transition-all duration-200 border ${stateCls} ${locked ? 'opacity-60 grayscale-[0.3]' : ''}`}>
      <div className="text-4xl">{icon}</div>
      <div>
        <h3 className="text-gray-900 font-bold text-lg mb-1.5">{title}</h3>
        <p className="text-slate-500 text-sm leading-relaxed m-0">{description}</p>
      </div>
      
      {score != null && (
        <div className="flex items-baseline gap-2 mt-auto">
          <div className="text-brand-600 font-black text-3xl">{Math.round(score)}</div>
          <div className="text-slate-400 text-sm font-medium">/ 100</div>
        </div>
      )}
      
      <div className="mt-auto pt-4">
        {active && (
          <button onClick={onClick} className="w-full bg-brand-600 hover:bg-brand-700 text-white border-0 rounded-xl py-3.5 px-4 font-bold text-sm cursor-pointer shadow-sm flex items-center justify-center gap-2 transition-transform hover:-translate-y-0.5">
            {actionLabel} <span className="text-lg leading-none">→</span>
          </button>
        )}
        {completed && <div className="text-emerald-600 text-sm font-bold flex items-center gap-1.5"><span className="text-lg">✓</span> {completedLabel}</div>}
        {locked && !completed && <div className="text-slate-500 text-sm font-semibold flex items-center gap-1.5"><span className="text-lg opacity-70">🔒</span> {lockedLabel}</div>}
      </div>
    </div>
  )
}
