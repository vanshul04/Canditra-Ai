import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/client'
import { Clock, Shield, AlertTriangle, CheckCircle2, Play, Code, Database, Bug, FileText, ChevronLeft, ChevronRight, Bookmark, Camera, Mic, Monitor, RefreshCw, Sparkles, Send, Terminal, RotateCcw, Table, Layers, FileCode2 } from 'lucide-react'

export default function AssessmentV2Page() {
  const { candidateToken, candidateData } = useAuth()
  const navigate = useNavigate()

  // Phases: 'lobby' | 'active' | 'grading' | 'submitted' | 'error'
  const [phase, setPhase] = useState('lobby')
  const [lobbyData, setLobbyData] = useState(null)
  const [attemptData, setAttemptData] = useState(null)
  
  // System Checks
  const [cameraOk, setCameraOk] = useState(false)
  const [micOk, setMicOk] = useState(false)
  const [fullscreenOk, setFullscreenOk] = useState(false)
  const [consentOk, setConsentOk] = useState(false)

  // Active Test State
  const [currentSectionIdx, setCurrentSectionIdx] = useState(0)
  const [currentQIdx, setCurrentQIdx] = useState(0)
  const [selectedLanguage, setSelectedLanguage] = useState('python')
  const [answers, setAnswers] = useState({}) // { qid: { selected_option, code, sql, text } }
  const [flagged, setFlagged] = useState({}) // { qid: bool }
  const [timeLeftSec, setTimeLeftSec] = useState(3600)
  const [isWindowFocused, setIsWindowFocused] = useState(true)
  const [isFSActive, setIsFSActive] = useState(false)
  const [warningsCount, setWarningsCount] = useState(0)
  
  // Console & Execution Outputs
  const [consoleTab, setConsoleTab] = useState('testcases') // testcases | console | schema
  const [codeExecResult, setCodeExecResult] = useState(null)
  const [sqlExecResult, setSqlExecResult] = useState(null)
  const [executing, setExecuting] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [resultData, setResultData] = useState(null)
  const [error, setError] = useState('')

  const timerRef = useRef(null)
  const answersRef = useRef({})
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  useEffect(() => { answersRef.current = answers }, [answers])

  // ── 1. Fetch Pre-test Lobby Data ──────────────────────────────────────────
  useEffect(() => {
    const token = candidateToken || localStorage.getItem('hireos_candidate_token')
    if (!token) { navigate('/portal/login'); return }

    const fetchLobby = async () => {
      try {
        const { data } = await api.get('/assessments-v2/candidate/lobby/default-assessment-001')
        setLobbyData(data)
      } catch (err) {
        console.error(err)
        setError("Failed to initialize assessment lobby.")
        setPhase('error')
      }
    }
    fetchLobby()
  }, [candidateToken, navigate])

  // ── 2. System Checks (Camera, Mic, Fullscreen) ────────────────────────────
  const runCameraCheck = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setCameraOk(true)
      setMicOk(true)
    } catch {
      setCameraOk(false)
      setMicOk(false)
    }
  }

  const enterFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen()
      }
      setFullscreenOk(true)
      setIsFSActive(true)
    } catch {
      setFullscreenOk(false)
    }
  }

  // ── 3. Start Assessment ──────────────────────────────────────────────────
  const startAssessment = async () => {
    if (!consentOk) return alert("Please acknowledge the proctoring consent rules.")
    
    try {
      await enterFullscreen()
      const { data } = await api.post('/assessments-v2/candidate/start', {
        assessment_id: lobbyData?.assessment_id || 'default-assessment-001'
      })
      
      setAttemptData(data)
      setTimeLeftSec(data.remaining_seconds || 3600)
      if (data.saved_answers) setAnswers(data.saved_answers)
      
      setPhase('active')

      // Log start proctoring event
      api.post('/assessments-v2/candidate/proctoring-event', {
        attempt_id: data.attempt_id,
        event_type: 'camera_started',
        severity: 'INFO'
      }).catch(() => {})

    } catch (err) {
      setError(err.message || "Failed to start assessment attempt.")
      setPhase('error')
    }
  }

  // ── 4. Timer & Proctoring Listener Loop ──────────────────────────────────
  useEffect(() => {
    if (phase !== 'active') return

    timerRef.current = setInterval(() => {
      setTimeLeftSec(t => {
        if (t <= 1) {
          clearInterval(timerRef.current)
          handleFinalSubmit()
          return 0
        }
        return t - 1
      })
    }, 1000)

    const handleVisibility = () => {
      if (document.hidden && attemptData?.attempt_id) {
        setWarningsCount(w => w + 1)
        api.post('/assessments-v2/candidate/proctoring-event', {
          attempt_id: attemptData.attempt_id,
          event_type: 'tab_hidden',
          severity: 'WARNING'
        }).catch(() => {})
      }
    }

    const handleBlur = () => {
      setIsWindowFocused(false)
      if (attemptData?.attempt_id) {
        api.post('/assessments-v2/candidate/proctoring-event', {
          attempt_id: attemptData.attempt_id,
          event_type: 'window_blur',
          severity: 'WARNING'
        }).catch(() => {})
      }
    }

    const handleFocus = () => setIsWindowFocused(true)

    const handleFSChange = () => {
      const isFS = !!document.fullscreenElement
      setIsFSActive(isFS)
      if (!isFS && attemptData?.attempt_id) {
        setWarningsCount(w => w + 1)
        api.post('/assessments-v2/candidate/proctoring-event', {
          attempt_id: attemptData.attempt_id,
          event_type: 'fullscreen_exited',
          severity: 'HIGH'
        }).catch(() => {})
      }
    }

    window.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)
    document.addEventListener('fullscreenchange', handleFSChange)

    return () => {
      clearInterval(timerRef.current)
      window.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('fullscreenchange', handleFSChange)
    }
  }, [phase, attemptData])

  // ── 5. Debounced Autosave ────────────────────────────────────────────────
  const triggerAutosave = useCallback(async (qid, answerObj) => {
    if (!attemptData?.attempt_id) return
    try {
      await api.post('/assessments-v2/candidate/autosave', {
        attempt_id: attemptData.attempt_id,
        question_id: qid,
        answer_data: answerObj,
        is_flagged: !!flagged[qid]
      })
    } catch {}
  }, [attemptData, flagged])

  const updateAnswer = (qid, field, val) => {
    setAnswers(prev => {
      const updatedQ = { ...(prev[qid] || {}), [field]: val }
      const updated = { ...prev, [qid]: updatedQ }
      triggerAutosave(qid, updatedQ)
      return updated
    })
  }

  // ── 6. Run Code Sandbox ──────────────────────────────────────────────────
  const handleRunCode = async (code, testCases) => {
    setExecuting(true)
    setCodeExecResult(null)
    setConsoleTab('testcases')
    try {
      const { data } = await api.post('/assessments-v2/candidate/execute-code', {
        code: code || "def solution():\n    pass",
        test_cases: testCases || []
      })
      setCodeExecResult(data)
    } catch (err) {
      setCodeExecResult({ error: err.message })
    } finally {
      setExecuting(false)
    }
  }

  // ── 7. Run SQL Sandbox ──────────────────────────────────────────────────
  const handleRunSQL = async (query, schema, seed, expected) => {
    setExecuting(true)
    setSqlExecResult(null)
    setConsoleTab('testcases')
    try {
      const { data } = await api.post('/assessments-v2/candidate/execute-sql', {
        sql_schema: schema || "",
        sql_seed_data: seed || "",
        candidate_query: query || "",
        expected_output: expected
      })
      setSqlExecResult(data)
    } catch (err) {
      setSqlExecResult({ error: err.message })
    } finally {
      setExecuting(false)
    }
  }

  // ── 8. Final Submit ──────────────────────────────────────────────────────
  const handleFinalSubmit = async () => {
    if (!confirm("Are you sure you want to submit your assessment? This will lock all answers and trigger auto-grading.")) return
    
    setPhase('grading')
    setSubmitting(true)
    clearInterval(timerRef.current)

    try {
      const { data } = await api.post('/assessments-v2/candidate/submit', {
        attempt_id: attemptData.attempt_id
      })
      setResultData(data)
      setPhase('submitted')
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    } catch (err) {
      console.error(err)
      setError("Submission grading failed.")
      setPhase('error')
    } finally {
      setSubmitting(false)
    }
  }

  const formatTime = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`

  // ──────────────────────────────────────────────────────────────────────────
  // RENDERS
  // ──────────────────────────────────────────────────────────────────────────
  if (phase === 'error') return (
    <PortalShell>
      <div className="max-w-md mx-auto text-center bg-white p-8 rounded-2xl shadow-sm border border-gray-200 space-y-4">
        <AlertTriangle size={48} className="text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-gray-900">Assessment System Error</h2>
        <p className="text-xs text-slate-600">{error}</p>
        <button onClick={() => navigate('/portal')} className="px-5 py-2 bg-gray-900 text-white font-semibold text-xs rounded-xl">
          ← Back to Portal
        </button>
      </div>
    </PortalShell>
  )

  if (phase === 'grading') return (
    <PortalShell>
      <div className="text-center bg-white p-12 rounded-2xl shadow-sm border border-gray-200 space-y-4 max-w-md mx-auto">
        <Sparkles size={40} className="animate-spin text-brand-600 mx-auto" />
        <h2 className="text-xl font-bold text-gray-900">Auto-Grading Answers...</h2>
        <p className="text-xs text-slate-500">Running isolated code test execution, SQL query matching, and unified scoring engine.</p>
      </div>
    </PortalShell>
  )

  if (phase === 'submitted' && resultData) return (
    <PortalShell>
      <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-200 space-y-6 text-center animate-fade-in">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 size={36} />
        </div>
        <div>
          <h2 className="text-2xl font-black text-gray-900">Assessment Submitted!</h2>
          <p className="text-xs text-slate-500 mt-1">Your technical evaluation results have been calculated.</p>
        </div>

        <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 space-y-4 text-left">
          <div className="flex justify-between items-center border-b pb-3">
            <span className="text-xs font-bold text-slate-500 uppercase">Overall Assessment Score</span>
            <span className="text-3xl font-black text-brand-600">{resultData.total_score?.toFixed(1)}<span className="text-xs font-normal text-slate-400">/100</span></span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700 uppercase">Skill Performance Breakdown</div>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(resultData.skill_scores || {}).map(([skill, score]) => (
                <div key={skill} className="bg-white p-2.5 rounded border flex justify-between text-xs">
                  <span className="font-semibold text-slate-700">{skill}</span>
                  <span className="font-bold text-slate-900">{score}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <button onClick={() => navigate('/portal')} className="px-6 py-3 bg-gray-900 text-white font-bold text-xs rounded-xl shadow-sm">
          Return to Portal Dashboard
        </button>
      </div>
    </PortalShell>
  )

  // ── LOBBY & SYSTEM CHECK PHASE ────────────────────────────────────────────
  if (phase === 'lobby') return (
    <PortalShell>
      <div className="max-w-3xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-200 space-y-6 animate-fade-in">
        <div className="flex justify-between items-start border-b pb-4">
          <div>
            <h1 className="text-2xl font-black text-gray-900">{lobbyData?.assessment_name || 'Technical Assessment V2'}</h1>
            <p className="text-xs text-slate-500 mt-1">Role Target: {lobbyData?.role_target} • Duration: {lobbyData?.duration_minutes} minutes</p>
          </div>
          <div className="text-right">
            <span className="text-xs font-bold bg-brand-50 text-brand-700 px-3 py-1 rounded-full border border-brand-200">Total Lockdown Active</span>
          </div>
        </div>

        {/* System Check Grid */}
        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Pre-Test System Diagnostics</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            
            <div className={`p-4 rounded-xl border space-y-2 ${cameraOk ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex justify-between items-center font-bold text-xs">
                <span className="flex items-center gap-1.5"><Camera size={16} /> Camera Check</span>
                {cameraOk ? <CheckCircle2 size={16} className="text-emerald-600" /> : <button onClick={runCameraCheck} className="text-brand-600 underline">Test</button>}
              </div>
              <div className="text-[11px] text-slate-500">{cameraOk ? "Camera permission granted" : "Click test to allow camera"}</div>
            </div>

            <div className={`p-4 rounded-xl border space-y-2 ${micOk ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex justify-between items-center font-bold text-xs">
                <span className="flex items-center gap-1.5"><Mic size={16} /> Microphone Check</span>
                {micOk ? <CheckCircle2 size={16} className="text-emerald-600" /> : <button onClick={runCameraCheck} className="text-brand-600 underline">Test</button>}
              </div>
              <div className="text-[11px] text-slate-500">{micOk ? "Microphone active" : "Required for voice audio"}</div>
            </div>

            <div className={`p-4 rounded-xl border space-y-2 ${fullscreenOk ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex justify-between items-center font-bold text-xs">
                <span className="flex items-center gap-1.5"><Monitor size={16} /> Fullscreen Check</span>
                {fullscreenOk ? <CheckCircle2 size={16} className="text-emerald-600" /> : <button onClick={enterFullscreen} className="text-brand-600 underline">Enable</button>}
              </div>
              <div className="text-[11px] text-slate-500">{fullscreenOk ? "Fullscreen engaged" : "Required total lockdown"}</div>
            </div>

          </div>
        </div>

        {/* Consent Checkbox */}
        <label className="flex items-start gap-3 p-4 bg-amber-50/60 border border-amber-200 rounded-xl cursor-pointer text-xs text-amber-900">
          <input
            type="checkbox"
            checked={consentOk}
            onChange={(e) => setConsentOk(e.target.checked)}
            className="mt-0.5 rounded border-amber-400 text-brand-600 focus:ring-brand-500"
          />
          <div>
            <div className="font-bold">Proctoring & System Rules Consent</div>
            <div className="text-amber-800 mt-0.5">
              I consent to camera monitoring, fullscreen lockdown, tab monitoring, and answer autosaving. I understand that proctoring signals will be recorded for recruiter review.
            </div>
          </div>
        </label>

        <div className="flex justify-between items-center pt-4 border-t">
          <button onClick={() => navigate('/portal')} className="px-4 py-2 text-xs font-semibold text-slate-600">Cancel</button>
          <button
            onClick={startAssessment}
            disabled={!consentOk}
            className="px-6 py-3 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-2"
          >
            <Play size={16} /> Begin Assessment V2
          </button>
        </div>
      </div>
    </PortalShell>
  )

  // ── ACTIVE MULTI-SECTION TIMED TEST INTERFACE (LEETCODE / HACKERRANK IDE) ─────
  const sections = attemptData?.sections || []
  const currentSection = sections[currentSectionIdx] || sections[0] || { name: 'Section 1', section_type: 'mcq', questions: [] }
  const currentQuestions = currentSection.questions || []
  const currentQ = currentQuestions[currentQIdx] || currentQuestions[0] || {}

  const isIDEWorkspace = ['coding', 'sql', 'debugging'].includes(currentSection.section_type)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none h-screen overflow-hidden">
      
      {/* Total Lockdown Overlay when window blur */}
      {(!isFSActive || !isWindowFocused) && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center text-white">
          <AlertTriangle size={64} className="text-rose-500 mb-4 animate-bounce" />
          <h2 className="text-2xl font-black text-rose-500 mb-2">TOTAL LOCKDOWN ACTIVE</h2>
          <p className="text-xs text-slate-300 max-w-md mb-6">You have exited the secure assessment environment. Please restore fullscreen focus to continue.</p>
          <button onClick={enterFullscreen} className="px-6 py-3 bg-rose-600 text-white font-bold text-xs rounded-xl shadow-lg">
            Restore Fullscreen Focus
          </button>
        </div>
      )}

      {/* Top Navbar Header */}
      <header className="px-6 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between shadow-xs z-30 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-brand-600 text-white font-bold flex items-center justify-center text-sm">C</div>
          <div>
            <div className="font-bold text-xs text-white flex items-center gap-2">
              {attemptData?.assessment_name || 'Technical Assessment V2'}
              <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded font-mono border border-slate-700">LeetCode/HackerRank IDE</span>
            </div>
            <div className="text-[10px] text-slate-400">Section {currentSectionIdx + 1} of {sections.length}: {currentSection.name}</div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex gap-2">
          {sections.map((sec, idx) => (
            <button
              key={idx}
              onClick={() => { setCurrentSectionIdx(idx); setCurrentQIdx(0); setCodeExecResult(null); setSqlExecResult(null); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                currentSectionIdx === idx ? 'bg-brand-600 text-white border-brand-500 shadow-xs' : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {sec.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <div className="text-xs font-extrabold text-amber-400 bg-amber-950/40 px-3 py-1.5 rounded-full border border-amber-800/50 flex items-center gap-1.5">
            <Clock size={14} /> {formatTime(timeLeftSec)}
          </div>
          <button onClick={handleFinalSubmit} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-colors">
            <Send size={14} /> Submit Assessment
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* LEETCODE / HACKERRANK SPLIT PANE WORKSPACE FOR CODING & SQL */}
        {isIDEWorkspace ? (
          <div className="flex-1 flex overflow-hidden">
            
            {/* LEFT SPLIT PANEL: PROBLEM SPEC & CONSTRAINTS */}
            <div className="w-1/2 border-r border-slate-800 flex flex-col bg-slate-900 overflow-hidden">
              <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/80">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-brand-950 text-brand-300 border border-brand-800">
                    Q{currentQIdx + 1}
                  </span>
                  <h2 className="font-bold text-sm text-white">{currentQ.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    currentQ.difficulty === 'easy' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' :
                    currentQ.difficulty === 'medium' ? 'bg-amber-950 text-amber-400 border border-amber-800' :
                    'bg-rose-950 text-rose-400 border border-rose-800'
                  }`}>
                    {currentQ.difficulty || 'Medium'}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">{currentQ.points || 25} pts</span>
                  <button
                    onClick={() => setFlagged(p => ({ ...p, [currentQ.id]: !p[currentQ.id] }))}
                    className={`p-1.5 rounded-lg border text-xs ${flagged[currentQ.id] ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-slate-800 text-slate-400 border-slate-700'}`}
                  >
                    <Bookmark size={14} />
                  </button>
                </div>
              </div>

              {/* Left Panel Problem Content Scroll */}
              <div className="flex-1 p-6 overflow-y-auto space-y-6 text-xs text-slate-300 leading-relaxed font-sans">
                
                {/* Description */}
                <div className="space-y-3">
                  <div className="text-slate-100 font-medium whitespace-pre-line text-sm">{currentQ.description}</div>
                </div>

                {/* Constraints */}
                {currentQ.code_constraints && (
                  <div className="space-y-1.5 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Constraints & Requirements</div>
                    <div className="font-mono text-amber-300 text-[11px]">{currentQ.code_constraints}</div>
                  </div>
                )}

                {/* Example Test Cases */}
                {currentQ.test_cases && currentQ.test_cases.length > 0 && (
                  <div className="space-y-3">
                    <div className="text-xs font-bold uppercase text-slate-400">Sample Test Cases</div>
                    {currentQ.test_cases.map((tc, tci) => (
                      <div key={tci} className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2">
                        <div className="font-bold text-slate-400 text-[11px]">Example {tci + 1}</div>
                        <div className="font-mono text-[11px]"><span className="text-slate-500">Input:</span> <span className="text-emerald-300">{tc.input}</span></div>
                        <div className="font-mono text-[11px]"><span className="text-slate-500">Expected Output:</span> <span className="text-brand-300">{tc.expected_output}</span></div>
                      </div>
                    ))}
                  </div>
                )}

                {/* SQL Database Schema Viewer for SQL questions */}
                {currentSection.section_type === 'sql' && (
                  <div className="space-y-3 pt-2">
                    <div className="text-xs font-bold uppercase text-slate-400 flex items-center gap-1.5">
                      <Table size={14} className="text-emerald-400" /> Database Schema & Test Table
                    </div>
                    {currentQ.sql_schema && (
                      <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-[11px] text-amber-300 whitespace-pre-wrap">
                        {currentQ.sql_schema}
                      </div>
                    )}
                    {currentQ.sql_expected_output && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-400 uppercase">Target Expected Output Table</div>
                        <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 overflow-x-auto">
                          <pre className="font-mono text-[11px] text-emerald-300">{JSON.stringify(currentQ.sql_expected_output, null, 2)}</pre>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>
            </div>

            {/* RIGHT SPLIT PANEL: CODE IDE & CONSOLE EXECUTION DRAWER */}
            <div className="w-1/2 flex flex-col bg-slate-950 overflow-hidden">
              
              {/* IDE Top Action Bar */}
              <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="bg-slate-800 text-white font-mono text-xs px-3 py-1.5 rounded-lg border border-slate-700 focus:outline-none"
                  >
                    <option value="python">Python 3 (PyPy 3.10)</option>
                    <option value="javascript">JavaScript (Node.js v20)</option>
                    <option value="sql">SQL (SQLite / Postgres)</option>
                  </select>
                  <button
                    onClick={() => {
                      if (currentSection.section_type === 'sql') updateAnswer(currentQ.id, 'sql', '')
                      else updateAnswer(currentQ.id, 'code', currentQ.starter_code || "")
                    }}
                    className="text-slate-400 hover:text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <RotateCcw size={12} /> Reset
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {currentSection.section_type === 'sql' ? (
                    <button
                      onClick={() => handleRunSQL(answers[currentQ.id]?.sql, currentQ.sql_schema, currentQ.sql_seed_data, currentQ.sql_expected_output)}
                      disabled={executing}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                      <Database size={13} /> {executing ? 'Executing Query...' : 'Run Query'}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleRunCode(answers[currentQ.id]?.code || currentQ.starter_code, currentQ.test_cases)}
                      disabled={executing}
                      className="px-4 py-1.5 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                    >
                      <Play size={13} /> {executing ? 'Executing...' : 'Run Test Cases'}
                    </button>
                  )}
                </div>
              </div>

              {/* IDE Code Editor Area with Line Numbers */}
              <div className="flex-1 flex overflow-hidden relative font-mono text-xs">
                <div className="w-10 bg-slate-900 border-r border-slate-800 text-slate-600 select-none py-4 text-right pr-2 space-y-1 text-[11px]">
                  {Array.from({ length: 25 }).map((_, i) => <div key={i}>{i + 1}</div>)}
                </div>

                <textarea
                  rows={15}
                  value={
                    currentSection.section_type === 'sql'
                      ? (answers[currentQ.id]?.sql ?? "SELECT name, salary FROM employees WHERE salary > 80000 ORDER BY salary DESC;")
                      : (answers[currentQ.id]?.code ?? (currentQ.starter_code || "def solution():\n    pass\n"))
                  }
                  onChange={(e) => {
                    if (currentSection.section_type === 'sql') updateAnswer(currentQ.id, 'sql', e.target.value)
                    else updateAnswer(currentQ.id, 'code', e.target.value)
                  }}
                  className={`w-full h-full bg-slate-950 p-4 font-mono text-xs focus:outline-none resize-none leading-relaxed ${
                    currentSection.section_type === 'sql' ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                  placeholder="// Write your code solution here..."
                />
              </div>

              {/* Bottom Execution Console Drawer */}
              <div className="h-56 bg-slate-900 border-t border-slate-800 flex flex-col font-mono text-xs">
                <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-slate-400">
                  <div className="flex items-center gap-4 text-[11px] font-bold uppercase">
                    <button
                      onClick={() => setConsoleTab('testcases')}
                      className={`flex items-center gap-1.5 py-1 border-b-2 ${consoleTab === 'testcases' ? 'border-brand-500 text-white' : 'border-transparent text-slate-400'}`}
                    >
                      <Terminal size={12} /> Execution Results
                    </button>
                  </div>

                  {(codeExecResult || sqlExecResult) && (
                    <span className="text-[11px] font-bold text-emerald-400">
                      {codeExecResult ? `${codeExecResult.pass_rate}% Passed (${codeExecResult.passed_count}/${codeExecResult.total_test_cases})` : "Query Executed"}
                    </span>
                  )}
                </div>

                <div className="flex-1 p-4 overflow-y-auto space-y-2 text-slate-300 text-[11px]">
                  {/* CODING EXECUTION CONSOLE RESULT */}
                  {codeExecResult && (
                    <div className="space-y-2">
                      <div className="p-2.5 bg-slate-950 rounded border border-slate-800 flex justify-between font-bold">
                        <span className="text-emerald-400">All Visible Test Cases Evaluated</span>
                        <span>Total Runtime: {codeExecResult.total_runtime_ms}ms</span>
                      </div>
                      {codeExecResult.test_case_breakdown?.map((tc, idx) => (
                        <div key={idx} className="p-2.5 bg-slate-950 rounded border border-slate-800 space-y-1">
                          <div className="flex justify-between font-bold">
                            <span className={tc.passed ? "text-emerald-400" : "text-rose-400"}>
                              Test Case {tc.test_case_id}: {tc.passed ? "PASSED ✓" : "FAILED ✕"}
                            </span>
                            <span className="text-slate-500">{tc.runtime_ms}ms</span>
                          </div>
                          <div className="text-slate-400">Input: <span className="text-slate-200">{tc.input}</span></div>
                          <div className="text-slate-400">Expected: <span className="text-brand-300">{tc.expected_output}</span></div>
                          <div className="text-slate-400">Actual: <span className="text-emerald-300">{tc.actual_output}</span></div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* SQL QUERY EXECUTION CONSOLE RESULT */}
                  {sqlExecResult && (
                    <div className="space-y-2">
                      <div className="p-2.5 bg-slate-950 rounded border border-slate-800 flex justify-between font-bold">
                        <span className={sqlExecResult.passed ? "text-emerald-400" : "text-amber-400"}>
                          {sqlExecResult.passed ? "Query Output Matched Expected Result ✓" : "SQL Query Executed"}
                        </span>
                        <span>Runtime: {sqlExecResult.runtime_ms}ms</span>
                      </div>
                      {sqlExecResult.rows?.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full border border-slate-800 text-left">
                            <thead>
                              <tr className="bg-slate-800 text-slate-300">
                                {sqlExecResult.columns?.map(c => <th key={c} className="p-1.5 border border-slate-700">{c}</th>)}
                              </tr>
                            </thead>
                            <tbody>
                              {sqlExecResult.rows.map((r, ri) => (
                                <tr key={ri} className="border-b border-slate-800">
                                  {sqlExecResult.columns?.map(c => <td key={c} className="p-1.5 border border-slate-800">{r[c]}</td>)}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {!codeExecResult && !sqlExecResult && !executing && (
                    <div className="text-slate-500 py-6 text-center">
                      Click <span className="font-bold text-slate-300">"Run Test Cases"</span> or <span className="font-bold text-slate-300">"Run Query"</span> to execute code against the isolated sandbox.
                    </div>
                  )}

                  {executing && (
                    <div className="py-6 text-center text-slate-400 flex items-center justify-center gap-2">
                      <RefreshCw size={16} className="animate-spin text-brand-400" />
                      Executing inside sandboxed worker environment...
                    </div>
                  )}
                </div>
              </div>

            </div>

          </div>
        ) : (
          /* MCQ & SUBJECTIVE STANDARD WORKSPACE */
          <div className="flex-1 p-6 overflow-y-auto space-y-6 bg-slate-900">
            <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 shadow-sm space-y-4 max-w-4xl mx-auto">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded text-xs font-bold uppercase bg-brand-950 text-brand-300 border border-brand-800">
                    Q{currentQIdx + 1}
                  </span>
                  <h2 className="font-bold text-white text-base">{currentQ.title}</h2>
                </div>
                <button
                  onClick={() => setFlagged(p => ({ ...p, [currentQ.id]: !p[currentQ.id] }))}
                  className={`text-xs font-semibold px-3 py-1 rounded-lg border flex items-center gap-1 ${
                    flagged[currentQ.id] ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  <Bookmark size={12} /> {flagged[currentQ.id] ? 'Flagged for Review' : 'Mark for Review'}
                </button>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed font-medium">{currentQ.description}</p>

              {/* MCQ OPTIONS */}
              {currentSection.section_type === 'mcq' && (
                <div className="space-y-2 pt-2">
                  {(currentQ.options || []).map(opt => {
                    const optKey = opt.charAt(0)
                    const selected = answers[currentQ.id]?.selected_option === optKey
                    return (
                      <label key={opt} className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer text-xs font-medium transition-all ${
                        selected ? 'bg-brand-950/80 border-brand-500 text-brand-200 shadow-xs' : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}>
                        <input
                          type="radio"
                          name={currentQ.id}
                          checked={selected}
                          onChange={() => updateAnswer(currentQ.id, 'selected_option', optKey)}
                          className="text-brand-600 focus:ring-brand-500"
                        />
                        <span>{opt}</span>
                      </label>
                    )
                  })}
                </div>
              )}

              {/* SUBJECTIVE TECHNICAL */}
              {currentSection.section_type === 'subjective' && (
                <div className="space-y-2 pt-2">
                  <textarea
                    rows={6}
                    placeholder="Provide your detailed architectural analysis and reasoning here..."
                    value={answers[currentQ.id]?.text || ""}
                    onChange={(e) => updateAnswer(currentQ.id, 'text', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 text-slate-100 p-4 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right Sidebar Palette & Proctoring Status */}
        <aside className="w-72 border-l border-slate-800 bg-slate-900 p-4 space-y-6 flex flex-col justify-between shrink-0">
          
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase text-slate-400 tracking-wider">Question Navigation</div>
            <div className="grid grid-cols-4 gap-2">
              {currentQuestions.map((q, idx) => {
                const isAnswered = !!answers[q.id]
                const isFlagged = !!flagged[q.id]
                const isCurrent = currentQIdx === idx
                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQIdx(idx)}
                    className={`py-2 text-xs font-bold rounded-lg border transition-all ${
                      isCurrent ? 'bg-brand-600 text-white border-brand-500 shadow-xs' :
                      isFlagged ? 'bg-amber-950 text-amber-400 border-amber-800' :
                      isAnswered ? 'bg-emerald-950 text-emerald-400 border-emerald-800' :
                      'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Small Proctoring Camera PIP */}
          <div className="space-y-2 border-t border-slate-800 pt-4">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase">
              <span>Proctoring Feed</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            </div>
            <div className="w-full h-32 bg-black rounded-xl overflow-hidden border border-slate-800 relative">
              <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
            </div>
          </div>

        </aside>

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
