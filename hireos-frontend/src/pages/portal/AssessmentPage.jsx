import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/client'

const MAX_WARNINGS = 2 // Stricter limit as planned
const TEST_DURATION = 20 * 60  // 20 minutes in seconds

export default function AssessmentPage() {
  const { candidateToken, candidateLogout } = useAuth()
  const navigate = useNavigate()

  // ── Phases: 'loading' | 'fullscreen_required' | 'active' | 'grading' | 'submitted' | 'error' ──
  const [phase, setPhase] = useState('loading')
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})
  const [timeLeft, setTimeLeft] = useState(TEST_DURATION)
  const [warnings, setWarnings] = useState(0)
  const [warningMsg, setWarningMsg] = useState('')
  const [isFSActive, setIsFSActive] = useState(false) // Tracking actual FS state
  const [isWindowFocused, setIsWindowFocused] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const timerRef = useRef(null)
  const warningRef = useRef(0)
  const phaseRef = useRef('loading')
  const answersRef = useRef({}) // Ref to keep answers available for auto-submit visibility

  // Removed stale authHeaders constant

  // Sync answers ref
  useEffect(() => { answersRef.current = answers }, [answers])

  // ──────────────────────────────────────────────────────────────────
  // API helpers
  // ──────────────────────────────────────────────────────────────────
  const recordCheatFlag = useCallback(async (event_type) => {
    const token = candidateToken || localStorage.getItem('hireos_candidate_token')
    if (!token) return
    try {
      await api.post('/portal/assessment/cheat-flag',
        { event_type, timestamp: new Date().toISOString() },
        { headers: { Authorization: `Bearer ${token}` } }
      )
    } catch {}
  }, [candidateToken])

  const autoSubmit = useCallback(async (currentAnswers) => {
    if (phaseRef.current === 'grading' || phaseRef.current === 'submitted') return
    const token = candidateToken || localStorage.getItem('hireos_candidate_token')
    if (!token) return

    phaseRef.current = 'grading'
    setPhase('grading')
    setSubmitting(true)
    clearInterval(timerRef.current)
    await recordCheatFlag('auto_submitted')
    try {
      const { data } = await api.post('/portal/assessment/submit',
        { answers: currentAnswers || answersRef.current || {}, auto_submitted: true },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      setResult(data)
      setPhase('submitted')
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    } catch (e) {
      setResult({ score: 0, result: { feedback: 'Auto-submitted due to violations. Error: ' + (e.message || 'unknown') } })
      setPhase('submitted')
    } finally {
      setSubmitting(false)
    }
  }, [candidateToken, recordCheatFlag])

  // ──────────────────────────────────────────────────────────────────
  // Load questions
  // ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const token = candidateToken || localStorage.getItem('hireos_candidate_token')
    if (!token) { navigate('/portal/login'); return }
    
    const load = async () => {
      try {
        const { data } = await api.post('/portal/assessment/generate', {}, { 
          headers: { Authorization: `Bearer ${token}` } 
        })
        setQuestions(data.questions || [])
        setPhase('fullscreen_required')
        phaseRef.current = 'fullscreen_required'
      } catch (e) {
        setError(e.response?.data?.detail || 'Failed to load assessment. Please try again.')
        setPhase('error')
        phaseRef.current = 'error'
      }
    }
    load()
  }, [candidateToken])

  // ──────────────────────────────────────────────────────────────────
  // Proctoring Handlers
  // ──────────────────────────────────────────────────────────────────
  const triggerWarning = useCallback(async (reason) => {
    if (phaseRef.current !== 'active') return
    
    warningRef.current += 1
    const count = warningRef.current
    setWarnings(count)
    
    let msg = `⚠️ Warning ${count}/${MAX_WARNINGS}: `
    if (reason === 'tab_switch' || reason === 'blur') msg += 'Do not switch tabs or windows!'
    else if (reason === 'fullscreen_exit') msg += 'Persistent Fullscreen is required!'
    
    setWarningMsg(msg)
    await recordCheatFlag(reason)
    
    if (count >= MAX_WARNINGS) {
      setWarningMsg('🚫 Maximum violations reached. Auto-submitting...')
      setTimeout(() => autoSubmit(answersRef.current), 2000)
    }
  }, [autoSubmit])

  // ──────────────────────────────────────────────────────────────────
  // Main Proctoring Logic
  // ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'active') return

    // Countdown timer
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current)
          autoSubmit(answersRef.current)
          return 0
        }
        return t - 1
      })
    }, 1000)

    const handleVisibility = () => {
      if (document.hidden && phaseRef.current === 'active') {
        triggerWarning('tab_switch')
      }
    }

    const handleBlur = () => {
      if (phaseRef.current === 'active') {
        setIsWindowFocused(false)
        triggerWarning('blur')
      }
    }

    const handleFocus = () => {
      if (phaseRef.current === 'active') {
        setIsWindowFocused(true)
      }
    }

    const handleFSChange = () => {
      const isFS = !!document.fullscreenElement
      setIsFSActive(isFS)
      if (!isFS && phaseRef.current === 'active') {
        triggerWarning('fullscreen_exit')
      }
    }

    const blockCopy = (e) => {
      if (e.ctrlKey && ['c','v','a','x'].includes(e.key.toLowerCase())) {
        e.preventDefault()
        setWarningMsg('⛔ Copy/paste is disabled during the test')
        setTimeout(() => setWarningMsg(''), 2500)
      }
    }
    const blockContext = (e) => e.preventDefault()

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)
    document.addEventListener('fullscreenchange', handleFSChange)
    document.addEventListener('keydown', blockCopy)
    document.addEventListener('contextmenu', blockContext)

    return () => {
      clearInterval(timerRef.current)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('fullscreenchange', handleFSChange)
      document.removeEventListener('keydown', blockCopy)
      document.removeEventListener('contextmenu', blockContext)
    }
  }, [phase, autoSubmit, triggerWarning])

  // ──────────────────────────────────────────────────────────────────
  // Shared Actions
  // ──────────────────────────────────────────────────────────────────
  const enterFullscreen = async () => {
    const elem = document.documentElement
    try {
      if (elem.requestFullscreen) {
        await elem.requestFullscreen()
      } else if (elem.webkitRequestFullscreen) { /* Safari */
        await elem.webkitRequestFullscreen()
      } else if (elem.msRequestFullscreen) { /* IE11 */
        await elem.msRequestFullscreen()
      }
      
      console.log("Fullscreen enabled successfully")
      setIsFSActive(true)
      setIsWindowFocused(true)
      
      // Short delay to let the browser transition before starting proctoring logic
      setTimeout(() => {
        if (phaseRef.current === 'fullscreen_required') {
          phaseRef.current = 'active'
          setPhase('active')
        }
      }, 300)
    } catch (err) {
      console.error("Fullscreen Error:", err)
      setWarningMsg('❌ Security Error: Could not engage Fullscreen Mode. Please ensure you are not using an incognito window with restricted permissions or try another browser.')
    }
  }

  const handleSubmit = async () => {
    const token = candidateToken || localStorage.getItem('hireos_candidate_token')
    if (!token) { navigate('/portal/login'); return }

    if (!confirm('Finalize and Submit? This will lock your answers and the AI will begin grading.')) return
    
    phaseRef.current = 'grading'
    setPhase('grading')
    setSubmitting(true)
    clearInterval(timerRef.current)
    
    try {
      // Use answersRef.current to catch the absolute latest state
      const currentAnswers = answersRef.current || {}
      
      const { data } = await api.post('/portal/assessment/submit',
        { 
          answers: currentAnswers, 
          auto_submitted: false, 
          duration_seconds: TEST_DURATION - timeLeft 
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      setResult(data)
      phaseRef.current = 'submitted'
      setPhase('submitted')
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {})
      }
    } catch (e) {
      console.error("Manual Submission Error:", e)
      setError(e.message || 'Submission failed. Please check your internet and try again.')
      setPhase('active') 
      phaseRef.current = 'active'
    } finally {
      setSubmitting(false)
    }
  }

  const formatTime = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`
  const timeColor = timeLeft < 120 ? '#ef4444' : timeLeft < 300 ? '#f59e0b' : '#10b981'

  // ──────────────────────────────────────────────────────────────────
  // Renders
  // ──────────────────────────────────────────────────────────────────
  
  // 1. Loading Generator
  if (phase === 'loading') return (
    <PortalShell>
      <div className="text-center p-12">
        <div className="w-12 h-12 border-4 border-brand-200 border-t-brand-600 rounded-full mx-auto mb-5 animate-spin" />
        <p className="text-slate-500 text-sm font-medium">Generating your personalized assessment...</p>
      </div>
    </PortalShell>
  )

  // 2. AI Grading Phase
  if (phase === 'grading') return (
    <PortalShell>
      <div className="text-center p-12 max-w-lg mx-auto">
        <div className="w-16 h-16 border-4 border-brand-100 border-t-brand-500 rounded-full mx-auto mb-8 animate-spin" />
        <h2 className="text-gray-900 text-2xl font-black mb-4">AI is Grading...</h2>
        <p className="text-slate-500 leading-relaxed text-sm">Please do not close this window. Our AI engine is analyzing your technical depth, keyword usage, and accuracy to generate your final score.</p>
      </div>
    </PortalShell>
  )

  // 3. Error State
  if (phase === 'error') return (
    <PortalShell>
      <div className="text-center p-12">
        <div className="text-5xl mb-4">⚠️</div>
        <h2 className="text-red-600 text-xl font-bold mb-2">Assessment Error</h2>
        <p className="text-slate-500 mb-6 text-sm">{error}</p>
        <button onClick={() => navigate('/portal')} className="bg-white border border-gray-200 text-slate-600 hover:bg-gray-50 px-6 py-2.5 rounded-lg text-sm font-semibold transition-colors shadow-sm">← Back to Portal</button>
      </div>
    </PortalShell>
  )

  // 4. Initial Fullscreen Prompt (Total Lockdown)
  if (phase === 'fullscreen_required') return (
    <PortalShell>
      <div className="max-w-2xl mx-auto my-12 text-center animate-fade-up">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 mb-8 text-left">
          <h2 className="text-red-700 text-xl font-black mb-3 tracking-tight flex items-center gap-2"><span>🔒</span> Total Lockdown Mode</h2>
          <p className="text-red-900/80 leading-relaxed text-sm m-0">
            To ensure the integrity of this technical evaluation, you must enter browser-level <strong>Total Fullscreen</strong>. 
            Tabs and address bars will be hidden. Any attempt to switch away will pause the test.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8 text-left">
          <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
            <h4 className="text-red-500 text-xs font-black uppercase mb-3 tracking-widest">🚫 Prohibited</h4>
            <ul className="text-slate-600 text-sm m-0 pl-4 leading-relaxed list-disc">
              <li>Tab Switching</li>
              <li>Right-Click / Copy</li>
              <li>Exiting Fullscreen</li>
            </ul>
          </div>
          <div className="bg-white border border-gray-200 p-5 rounded-xl shadow-sm">
            <h4 className="text-emerald-500 text-xs font-black uppercase mb-3 tracking-widest">✅ Required</h4>
            <ul className="text-slate-600 text-sm m-0 pl-4 leading-relaxed list-disc">
              <li>Total Fullscreen</li>
              <li>Window Focus</li>
              <li>Honest Performance</li>
            </ul>
          </div>
        </div>

        <div className="flex justify-center gap-4">
          <button onClick={() => navigate('/portal')} className="px-6 py-3 rounded-xl text-slate-500 font-bold hover:bg-gray-100 transition-colors">Cancel</button>
          <button 
            onClick={enterFullscreen} 
            className="bg-brand-600 hover:bg-brand-700 text-white px-8 py-3 rounded-xl text-base font-black shadow-sm transition-transform hover:-translate-y-0.5"
          >
            I Understand - Start Assessment
          </button>
        </div>
      </div>
    </PortalShell>
  )

  // 5. Final Result View
  if (phase === 'submitted' || result) return (
    <PortalShell>
      <div className="max-w-2xl mx-auto my-12 text-center animate-fade-up">
        <div className="text-7xl mb-4">{result?.score >= 70 ? '🎉' : result?.score >= 50 ? '👍' : '📝'}</div>
        <h2 className="text-gray-900 text-3xl font-black mb-2 tracking-tight">Assessment Completed!</h2>
        <p className="text-slate-500 mb-8 text-base">Your performance has been evaluated and shared with the hiring team.</p>
        
        {result && (
          <div className="bg-white border border-gray-200 shadow-sm rounded-2xl p-8 mb-8">
            <div className="text-6xl font-black text-brand-600 mb-1 tracking-tight">{Math.round(result.score)}<span className="text-2xl text-slate-400 font-semibold tracking-normal">/100</span></div>
            <div className="text-slate-400 text-xs font-black uppercase tracking-widest mb-6">Technical Score</div>
            
            {result.result?.feedback && (
              <p className="text-slate-600 text-sm leading-relaxed mb-6 italic border-l-4 border-brand-200 pl-4 text-left">
                "{result.result.feedback}"
              </p>
            )}
            
            <div className="grid grid-cols-2 gap-4 text-left">
              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-5">
                <div className="text-emerald-700 text-xs font-black uppercase mb-3">✅ Strengths</div>
                {result.result?.strengths?.map((s, i) => <div key={i} className="text-emerald-900/80 text-sm mb-1.5">• {s}</div>)}
              </div>
              <div className="bg-red-50 border border-red-100 rounded-xl p-5">
                <div className="text-red-700 text-xs font-black uppercase mb-3">❌ Weaknesses</div>
                {result.result?.weaknesses?.map((w, i) => <div key={i} className="text-red-900/80 text-sm mb-1.5">• {w}</div>)}
              </div>
            </div>
          </div>
        )}
        <button onClick={() => navigate('/portal')} className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold shadow-sm transition-colors">Return to Portal Dashboard</button>
      </div>
    </PortalShell>
  )

  // ── Active test Interface ──────────────────────────────────────────
  const mcqs = questions.filter(q => q.type === 'mcq')
  const shortAnswers = questions.filter(q => q.type === 'short_answer')
  const answered = Object.keys(answers).length
  const total = questions.length

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans select-none">
      <style>{`
        @keyframes pulse{0%,100%{opacity:1} 50%{opacity:0.6}}
        @keyframes shake{0%,100%{transform:translateX(0)} 25%{transform:translateX(-5px)} 75%{transform:translateX(5px)}}
      `}</style>

      {/* ────────────────────────────────────────────────────────────────
          Persistent Fullscreen & Blur Overlay (Lockdown Mechanism)
      ──────────────────────────────────────────────────────────────── */}
      {(!isFSActive || !isWindowFocused) && phase === 'active' && (
        <div className="fixed inset-0 z-50 bg-white/95 backdrop-blur-xl flex flex-col items-center justify-center p-10 text-center">
          <div className="text-8xl mb-6 animate-[shake_0.5s_infinite]">🔐</div>
          <h2 className="text-4xl font-black mb-4 tracking-tight text-red-600">TOTAL LOCKDOWN ACTIVE</h2>
          <p className="text-slate-600 text-lg max-w-2xl leading-relaxed mb-10">
            The assessment has been paused because you exited the secure environment. 
            To resume, you must stay in <strong>Total Fullscreen</strong> and keep this window focused.
          </p>
          <div className="flex gap-4">
             <button 
               onClick={enterFullscreen} 
               className="bg-red-600 hover:bg-red-700 text-white px-10 py-4 rounded-xl text-lg font-black shadow-lg transition-transform hover:-translate-y-1"
             >
               Restore Fullscreen & Focus →
             </button>
          </div>
          <div className="mt-10 text-red-500 font-black text-base uppercase tracking-widest">
             VIOLATION: {warnings}/{MAX_WARNINGS} 
             <div className="text-slate-500 text-xs font-semibold mt-2 normal-case tracking-normal">
               Reached {MAX_WARNINGS} will result in automatic submission.
             </div>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center font-black text-white text-sm shadow-sm">H</div>
          <span className="text-gray-900 font-bold text-sm tracking-tight">Technical Assessment</span>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-slate-500 text-sm font-semibold">{answered}/{total} answered</div>
          {warnings > 0 && (
            <div className="text-amber-600 text-sm font-bold bg-amber-50 px-3 py-1 rounded-full border border-amber-200">⚠️ {warnings}/{MAX_WARNINGS} warnings</div>
          )}
          <div className={`text-xl font-black tabular-nums transition-colors duration-500 ${timeLeft < 120 ? 'text-red-600 animate-[pulse_1s_infinite]' : timeLeft < 300 ? 'text-amber-500' : 'text-emerald-600'}`}>
            ⏱ {formatTime(timeLeft)}
          </div>
        </div>
      </div>

      {/* Warning banner */}
      {warningMsg && (
        <div className="bg-red-50 border-b border-red-200 py-3 px-6 text-red-700 text-sm font-bold text-center animate-[pulse_0.5s_ease]">
          {warningMsg}
        </div>
      )}

      <div className={`flex-1 max-w-4xl mx-auto w-full px-6 py-12 pb-32 transition-all duration-300 ${(!isFSActive || !isWindowFocused) ? 'blur-md pointer-events-none' : ''}`}>
        {/* MCQ Section */}
        {mcqs.length > 0 && (
          <div className="mb-10">
            <h2 className="text-gray-900 text-lg font-black mb-6 flex items-center gap-3">
              <span className="bg-brand-100 text-brand-700 rounded-md px-2.5 py-1 text-xs tracking-widest uppercase">Part A</span>
              Multiple Choice Questions
            </h2>
            <div className="flex flex-col gap-6">
              {mcqs.map((q, idx) => (
                <div key={q.id} className={`bg-white border rounded-2xl p-6 transition-all duration-200 ${answers[q.id] ? 'border-brand-300 ring-1 ring-brand-50 shadow-sm' : 'border-gray-200 shadow-sm'}`}>
                  <p className="text-gray-900 text-base leading-relaxed font-medium m-0 mb-5">
                    <span className="text-brand-600 font-bold mr-2">{idx + 1}.</span>{q.question}
                  </p>
                  <div className="flex flex-col gap-3">
                    {(q.options || []).map(opt => {
                      const optKey = opt.charAt(0)
                      const selected = answers[q.id] === optKey
                      return (
                        <label key={opt} className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-200 ${selected ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500/20' : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'}`}>
                          <input type="radio" name={q.id} value={optKey} checked={selected}
                            onChange={() => setAnswers(a => ({ ...a, [q.id]: optKey }))}
                            className="mt-0.5 w-4 h-4 text-brand-600 focus:ring-brand-500 cursor-pointer" />
                          <span className={`text-sm leading-snug ${selected ? 'text-brand-900 font-semibold' : 'text-slate-600'}`}>{opt}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Short Answer Section */}
        {shortAnswers.length > 0 && (
          <div className="mb-10">
            <h2 className="text-gray-900 text-lg font-black mb-6 flex items-center gap-3">
              <span className="bg-indigo-100 text-indigo-700 rounded-md px-2.5 py-1 text-xs tracking-widest uppercase">Part B</span>
              Short Answer Questions
            </h2>
            <div className="flex flex-col gap-6">
              {shortAnswers.map((q, idx) => (
                <div key={q.id} className={`bg-white border rounded-2xl p-6 transition-all duration-200 ${answers[q.id] ? 'border-indigo-300 ring-1 ring-indigo-50 shadow-sm' : 'border-gray-200 shadow-sm'}`}>
                  <p className="text-gray-900 text-base leading-relaxed font-medium m-0 mb-5">
                    <span className="text-indigo-600 font-bold mr-2">{mcqs.length + idx + 1}.</span>{q.question}
                  </p>
                  <textarea
                    value={answers[q.id] || ''}
                    onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))}
                    placeholder="Provide your detailed technical explanation here..."
                    rows={5}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 text-gray-900 text-sm leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-colors resize-y"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Submit */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-6 bg-white border border-gray-200 rounded-2xl p-6 mt-10 shadow-sm sticky bottom-6 z-30">
          <div className="flex-1 w-full">
            <div className="flex justify-between items-end mb-2">
              <span className="text-slate-500 text-xs font-bold uppercase tracking-widest">Progress</span>
              <span className="text-brand-600 text-sm font-black">{Math.round((answered/total)*100)}%</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-brand-500 rounded-full transition-all duration-500 ease-out" style={{ width: `${(answered/Math.max(total,1))*100}%` }} />
            </div>
            <p className="text-slate-400 text-xs mt-2 font-medium">{answered} of {total} items completed</p>
          </div>
          <button onClick={handleSubmit} disabled={submitting}
            className="w-full md:w-auto bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white border-0 py-3.5 px-8 rounded-xl font-bold text-sm shadow-sm transition-transform hover:-translate-y-0.5 flex items-center justify-center gap-2">
            {submitting ? <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : 'Finalize & Submit ✓'}
          </button>
        </div>
      </div>
    </div>
  )
}

function PortalShell({ children }) {
  return (
    <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center font-sans">
      <div className="w-full animate-fade-up">{children}</div>
    </div>
  )
}
