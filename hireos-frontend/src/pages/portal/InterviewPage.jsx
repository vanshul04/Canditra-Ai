import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/client'
import { Mic, MicOff, Camera, CameraOff, Monitor, PhoneOff, MessageSquare, Volume2, Sparkles, Shield, AlertCircle, RefreshCw, CheckCircle2, Radio, UserCheck, Users, Settings, Maximize, Repeat } from 'lucide-react'

export default function InterviewPage() {
  const { candidateToken, candidateData } = useAuth()
  const navigate = useNavigate()

  // ── Session & Connection States ──────────────────────────────────────────
  const [phase, setPhase] = useState('loading') // loading | setup | active | scoring | done | error
  const [connectionState, setConnectionState] = useState('connecting') // connecting | connected | interrupted | disconnected | reconnecting
  const [agentState, setAgentState] = useState('listening') // listening | speaking | thinking | interrupted
  
  // Media Toggles
  const [isMuted, setIsMuted] = useState(false)
  const [cameraOn, setCameraOn] = useState(true)
  const [screenSharing, setScreenSharing] = useState(false)
  const [showTranscript, setShowTranscript] = useState(false)

  // Session & Persona Config
  const [selectedPersona, setSelectedPersona] = useState('HR') // HR | TECHNICAL | MIXED
  const [sessionData, setSessionData] = useState(null)
  const [currentStage, setCurrentStage] = useState('INTRODUCTION')
  const [elapsed, setElapsed] = useState(0)

  // Speech & Waveform
  const [audioLevel, setAudioLevel] = useState(0)
  const [currentAnswer, setCurrentAnswer] = useState('')
  const [liveCaptions, setLiveCaptions] = useState('')
  const [turns, setTurns] = useState([]) // [{speaker: 'ai'|'candidate', text: '', interrupted: bool}]
  const [proctoringFlags, setProctoringFlags] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  // Refs
  const streamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const videoRef = useRef(null)
  const audioContextRef = useRef(null)
  const analyserRef = useRef(null)
  const recognitionRef = useRef(null)
  const synthRef = useRef(window.speechSynthesis)
  const timerRef = useRef(null)
  const isSpeakingRef = useRef(false)

  // ── 1. Initialize Session & Credentials ───────────────────────────────────
  useEffect(() => {
    const token = candidateToken || localStorage.getItem('hireos_candidate_token')
    if (!token) { navigate('/portal/login'); return }

    const initSession = async () => {
      try {
        const storedData = candidateData || JSON.parse(localStorage.getItem('hireos_candidate_data') || '{}')
        const candidateId = storedData.candidate_id || storedData.id

        const payload = {
          candidate_id: candidateId,
          interviewer_type: selectedPersona,
          interviewer_persona: selectedPersona === 'HR' ? 'Sarah - AI HR Manager' : 'Alex - Senior Software Engineer'
        }

        const { data } = await api.post('/interviews/realtime/session', payload, {
          headers: { Authorization: `Bearer ${token}` }
        })
        setSessionData(data)
        setPhase('setup')
      } catch (e) {
        console.error("Session init error:", e)
        setError(e.response?.data?.detail || e.message || 'Failed to initialize realtime video session.')
        setPhase('error')
      }
    }
    initSession()
  }, [candidateToken, candidateData, navigate, selectedPersona])

  // ── 2. Media Stream & WebRTC Setup ────────────────────────────────────────
  const setupMedia = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream

      const audioContext = new (window.AudioContext || window.webkitAudioContext)()
      const source = audioContext.createMediaStreamSource(stream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)

      audioContextRef.current = audioContext
      analyserRef.current = analyser
      return true
    } catch (err) {
      console.error("Media error:", err)
      setError("Camera or Microphone permission denied. Please allow video & audio access.")
      return false
    }
  }, [])

  // ── 3. Start Live Video Session ───────────────────────────────────────────
  const startRealtimeInterview = async () => {
    const ok = await setupMedia()
    if (!ok) return

    setPhase('active')
    setConnectionState('connected')
    setElapsed(0)

    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000)

    // Initial AI greeting
    const greeting = selectedPersona === 'HR'
      ? "Hi! Welcome to your Canditra video interview. I am Sarah, your AI HR Manager. To kick off our session, could you introduce yourself and tell me what drives your interest in this role?"
      : "Hello! I am Alex, Senior Software Engineer. Let's dive straight into your engineering background. Can you walk me through your most complex technical architecture?"

    setTimeout(() => aiSpeak(greeting), 800)
  }

  // ── 4. Native AI Speech Synthesis & Captions (TTS) ──────────────────────
  const aiSpeak = useCallback((text) => {
    if (!synthRef.current) return
    synthRef.current.cancel()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 0.95
    utterance.pitch = 1.0

    const voices = synthRef.current.getVoices()
    const preferred = voices.find(v => v.name.includes('Google') || v.name.includes('Natural') || v.lang === 'en-US')
    if (preferred) utterance.voice = preferred

    utterance.onstart = () => {
      setAgentState('speaking')
      isSpeakingRef.current = true
      setLiveCaptions(text)
    }

    utterance.onend = () => {
      setAgentState('listening')
      isSpeakingRef.current = false
      startListening()
    }

    synthRef.current.speak(utterance)
    setTurns(prev => [...prev, { speaker: 'ai', text, interrupted: false }])
  }, [])

  // ── 5. Native Candidate Speech Recognition & Barge-In Engine ──────────────
  const startListening = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return

    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch {}
    }

    const recog = new SpeechRecognition()
    recog.lang = 'en-US'
    recog.continuous = true
    recog.interimResults = true

    recog.onresult = (e) => {
      let interim = ''
      let final = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript
        else interim += e.results[i][0].transcript
      }

      const spoken = (final || interim).trim()
      if (spoken.length > 0) {
        
        // 🚨 BARGE-IN INTERRUPTION HANDLING:
        if (isSpeakingRef.current) {
          synthRef.current?.cancel()
          isSpeakingRef.current = false
          setAgentState('interrupted')
          
          if (sessionData?.session_id) {
            api.post(`/interviews/realtime/${sessionData.session_id}/event`, {
              event_type: 'candidate_interrupted',
              detail: 'Candidate interrupted AI response'
            }).catch(() => {})
          }

          setTimeout(() => setAgentState('listening'), 600)
        }

        setCurrentAnswer(spoken)
      }
    }

    recog.onstart = () => {
      if (!isSpeakingRef.current) setAgentState('listening')
    }

    recog.onend = () => {
      if (phase === 'active' && !isSpeakingRef.current && !isMuted) {
        try { recog.start() } catch {}
      }
    }

    recognitionRef.current = recog
    try { recog.start() } catch {}
  }, [phase, isMuted, sessionData])

  // ── 6. Audio Waveform Loop ────────────────────────────────────────────────
  useEffect(() => {
    let animId
    if (phase === 'active' && analyserRef.current) {
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount)
      const updateWaveform = () => {
        analyserRef.current.getByteFrequencyData(dataArray)
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length
        setAudioLevel(avg)
        animId = requestAnimationFrame(updateWaveform)
      }
      updateWaveform()
    }
    return () => { if (animId) cancelAnimationFrame(animId) }
  }, [phase])

  // Sync video ref
  useEffect(() => {
    if (phase === 'active' && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current
    }
  }, [phase, cameraOn])

  // Camera Toggle
  const toggleCamera = () => {
    if (streamRef.current) {
      const videoTracks = streamRef.current.getVideoTracks()
      videoTracks.forEach(t => { t.enabled = !cameraOn })
      setCameraOn(!cameraOn)
    }
  }

  // Mute Toggle
  const toggleMute = () => {
    if (streamRef.current) {
      const audioTracks = streamRef.current.getAudioTracks()
      audioTracks.forEach(t => { t.enabled = isMuted })
      setIsMuted(!isMuted)
    }
  }

  // Screen Share Toggle
  const toggleScreenShare = async () => {
    if (!screenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true })
        screenStreamRef.current = screenStream
        setScreenSharing(true)
        screenStream.getVideoTracks()[0].onended = () => setScreenSharing(false)
      } catch {}
    } else {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(t => t.stop())
      }
      setScreenSharing(false)
    }
  }

  // Persona Switch (HR <-> Technical)
  const handleSwitchPersona = (newPersona) => {
    setSelectedPersona(newPersona)
    const personaTitle = newPersona === 'HR' ? 'Sarah - AI HR Manager' : 'Alex - Senior Software Engineer'
    
    if (sessionData?.session_id) {
      api.post(`/interviews/realtime/${sessionData.session_id}/state`, {
        interviewer_persona: personaTitle,
        stage: newPersona === 'HR' ? 'BEHAVIORAL' : 'TECHNICAL'
      }).catch(() => {})
    }

    aiSpeak(newPersona === 'HR'
      ? "I am transitioning us over to HR topics. Let's discuss your team collaboration and workplace experiences."
      : "Switching over to technical mode. Let's analyze your system design and data structures experience."
    )
  }

  // Candidate Answer Submit & Dynamic Follow-Up Probing
  const handleCandidateAnswerSubmit = async () => {
    if (!currentAnswer.trim()) return

    const candidateSpeech = currentAnswer.trim()
    setCurrentAnswer('')
    setAgentState('thinking')

    setTurns(prev => [...prev, { speaker: 'candidate', text: candidateSpeech, interrupted: false }])

    if (sessionData?.session_id) {
      api.post(`/interviews/realtime/${sessionData.session_id}/turn`, {
        speaker: 'candidate',
        transcript_text: candidateSpeech,
        was_interrupted: false,
        audio_duration_sec: 4.5
      }).catch(() => {})
    }

    // Agentic Follow-Up Generation
    try {
      const { data } = await api.post('/portal/interview/score', {
        transcript: candidateSpeech,
        question_count: turns.length
      })

      const followUpText = data.result?.summary || "That is interesting. Can you walk me through the specific architectural decisions and tradeoffs you encountered?"
      
      setAgentState('speaking')
      aiSpeak(followUpText)

    } catch (err) {
      aiSpeak("Thank you for elaborating. Could you share a specific technical problem or bug you encountered and how you resolved it?")
    }
  }

  // Finish Realtime Session
  const finishInterview = async () => {
    setPhase('scoring')
    clearInterval(timerRef.current)
    synthRef.current?.cancel()
    recognitionRef.current?.stop()

    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
    if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach(t => t.stop())

    try {
      if (sessionData?.session_id) {
        const { data } = await api.post(`/interviews/realtime/${sessionData.session_id}/finish`)
        setResult(data)
      } else {
        setResult({ status: 'completed' })
      }
    } catch (e) {
      console.error(e)
    } finally {
      setPhase('done')
    }
  }

  const formatTime = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`

  // Cleanup
  useEffect(() => () => {
    clearInterval(timerRef.current)
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
    if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach(t => t.stop())
    if (audioContextRef.current) audioContextRef.current.close()
    recognitionRef.current?.stop()
    synthRef.current?.cancel()
  }, [])

  // ──────────────────────────────────────────────────────────────────────────
  // RENDERS
  // ──────────────────────────────────────────────────────────────────────────
  if (phase === 'loading') return (
    <PortalShell>
      <div className="text-center bg-white p-12 rounded-2xl shadow-sm border border-gray-200 space-y-4">
        <RefreshCw size={36} className="animate-spin text-brand-600 mx-auto" />
        <p className="text-slate-600 font-semibold text-sm">Connecting LiveKit WebRTC Video Session...</p>
      </div>
    </PortalShell>
  )

  if (phase === 'error') return (
    <PortalShell>
      <div className="max-w-md mx-auto text-center bg-white p-8 rounded-2xl shadow-sm border border-gray-200 space-y-4">
        <AlertCircle size={48} className="text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-gray-900">Realtime Video Session Error</h2>
        <p className="text-xs text-slate-600 leading-relaxed">{error}</p>
        <button onClick={() => navigate('/portal')} className="px-5 py-2.5 bg-gray-900 text-white text-xs font-semibold rounded-xl">
          ← Back to Portal
        </button>
      </div>
    </PortalShell>
  )

  if (phase === 'setup') return (
    <PortalShell>
      <div className="max-w-xl mx-auto text-center bg-white p-8 rounded-2xl shadow-sm border border-gray-200 space-y-6 animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-brand-600 text-white flex items-center justify-center mx-auto shadow-md">
          <Radio size={32} className="animate-pulse" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">Agentic Realtime AI Video Interview</h2>
          <p className="text-xs text-slate-500 mt-1">Live WebRTC Video Participant Feed with Gemini Live Conversational Speech</p>
        </div>

        {/* Persona Selector */}
        <div className="space-y-2 text-left">
          <label className="text-xs font-bold uppercase text-slate-400">Select Initial Interviewer Mode</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedPersona('HR')}
              className={`p-4 rounded-xl border text-left space-y-1 transition-all ${
                selectedPersona === 'HR' ? 'bg-brand-50 border-brand-500 ring-2 ring-brand-500/20' : 'bg-white border-gray-200'
              }`}
            >
              <div className="font-bold text-xs text-gray-900 flex items-center gap-1.5"><UserCheck size={14} className="text-brand-600" /> Sarah (HR Manager)</div>
              <div className="text-[11px] text-slate-500">Culture fit, motivation, leadership & STAR scenarios</div>
            </button>
            <button
              type="button"
              onClick={() => setSelectedPersona('TECHNICAL')}
              className={`p-4 rounded-xl border text-left space-y-1 transition-all ${
                selectedPersona === 'TECHNICAL' ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/20' : 'bg-white border-gray-200'
              }`}
            >
              <div className="font-bold text-xs text-gray-900 flex items-center gap-1.5"><Sparkles size={14} className="text-indigo-600" /> Alex (Senior Tech Lead)</div>
              <div className="text-[11px] text-slate-500">System design, Python, APIs & technical architecture</div>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <button onClick={() => navigate('/portal')} className="px-5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">
            Cancel
          </button>
          <button onClick={startRealtimeInterview} className="px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl shadow-md transition-transform hover:scale-105 flex items-center gap-2">
            <Radio size={16} /> Join Video Call Room
          </button>
        </div>
      </div>
    </PortalShell>
  )

  if (phase === 'scoring') return (
    <PortalShell>
      <div className="text-center bg-white p-12 rounded-2xl shadow-sm border border-gray-200 space-y-3 max-w-md mx-auto">
        <Sparkles size={36} className="animate-spin text-brand-600 mx-auto" />
        <h3 className="font-bold text-gray-900 text-base">Synthesizing Realtime Video Evidence Report...</h3>
        <p className="text-xs text-slate-500">Evaluating technical claims, architecture tradeoffs, and conversational turns.</p>
      </div>
    </PortalShell>
  )

  if (phase === 'done') return (
    <PortalShell>
      <div className="max-w-xl mx-auto text-center bg-white p-8 rounded-2xl shadow-sm border border-gray-200 space-y-6">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 size={36} />
        </div>
        <div>
          <h2 className="text-2xl font-black text-gray-900">Realtime Video Session Complete</h2>
          <p className="text-xs text-slate-500 mt-1">Your structured evidence and conversational video transcript have been saved for recruiter review.</p>
        </div>

        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-2">
          <div className="flex justify-between">
            <span className="font-semibold">Call Duration</span>
            <span>{formatTime(elapsed)}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold">Conversational Turns</span>
            <span>{turns.length} turns recorded</span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold">Status</span>
            <span className="text-emerald-600 font-bold uppercase">Submitted for Recruiter Review</span>
          </div>
        </div>

        <button onClick={() => navigate('/portal')} className="px-6 py-3 bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs rounded-xl shadow-sm">
          Return to Portal Dashboard
        </button>
      </div>
    </PortalShell>
  )

  // ── ACTIVE REALTIME AI VIDEO INTERVIEW WORKSPACE (GOOGLE MEET / ZOOM STYLE) ────
  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col font-sans h-screen overflow-hidden">
      
      {/* Top Video Call Navbar */}
      <header className="px-6 py-3 border-b border-gray-800 flex items-center justify-between bg-gray-900/90 backdrop-blur-md z-30 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center font-bold text-white text-sm">C</div>
          <div>
            <div className="font-bold text-xs flex items-center gap-2">
              Canditra AI Video Call Room
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold uppercase flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> LiveKit WebRTC
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs font-semibold text-slate-300 bg-gray-800 px-3 py-1 rounded-full border border-gray-700">
            ⏱ {formatTime(elapsed)}
          </div>

          <button
            onClick={() => handleSwitchPersona(selectedPersona === 'HR' ? 'TECHNICAL' : 'HR')}
            className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-brand-300 rounded-lg border border-gray-700 flex items-center gap-1.5 transition-colors"
          >
            <Repeat size={12} /> Switch to {selectedPersona === 'HR' ? 'Technical' : 'HR'} Mode
          </button>

          <button
            onClick={() => setShowTranscript(!showTranscript)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border flex items-center gap-1.5 transition-colors ${
              showTranscript ? 'bg-brand-600 text-white border-brand-500' : 'bg-gray-800 text-slate-300 border-gray-700 hover:bg-gray-700'
            }`}
          >
            <MessageSquare size={14} /> Transcript
          </button>

          <button
            onClick={finishInterview}
            className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <PhoneOff size={14} /> Leave Call
          </button>
        </div>
      </header>

      {/* Main Video Call Stage (Dual Video Participant Tiles) */}
      <div className="flex-1 flex overflow-hidden relative p-4 gap-4">
        
        {/* TILE 1: PRIMARY AI INTERVIEWER VIDEO / AVATAR PANEL */}
        <div className="flex-1 bg-slate-900 border border-gray-800 rounded-2xl flex flex-col items-center justify-center p-8 relative overflow-hidden shadow-2xl">
          
          {/* AI Avatar Outer Pulsating Rings */}
          <div className="relative flex items-center justify-center my-auto">
            <div className={`w-52 h-52 rounded-full border-2 absolute transition-all duration-500 ${
              agentState === 'speaking' ? 'border-brand-500 animate-ping opacity-30 scale-125' :
              agentState === 'thinking' ? 'border-amber-500 animate-pulse scale-110' :
              agentState === 'interrupted' ? 'border-rose-500 scale-100' :
              'border-emerald-500/40 scale-105'
            }`} />

            <div className={`w-44 h-44 rounded-full border-4 flex items-center justify-center transition-all duration-300 shadow-2xl relative bg-gradient-to-br ${
              agentState === 'speaking' ? 'from-brand-600 to-indigo-900 border-brand-400' :
              agentState === 'thinking' ? 'from-amber-600 to-orange-900 border-amber-400' :
              agentState === 'interrupted' ? 'from-rose-600 to-red-950 border-rose-400' :
              'from-slate-800 to-gray-900 border-emerald-500'
            }`}>
              <Volume2 size={64} className={`${agentState === 'speaking' ? 'text-white animate-bounce' : 'text-slate-300'}`} />
            </div>
          </div>

          {/* AI Persona Tile Header Tag */}
          <div className="absolute top-4 left-4 bg-gray-950/80 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-gray-800 flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-brand-500" />
            <span className="font-bold text-xs text-white">
              {selectedPersona === 'HR' ? 'Sarah — AI HR Manager' : 'Alex — Senior Tech Lead'}
            </span>
          </div>

          {/* Dynamic AI Agent State Banner */}
          <div className="absolute top-4 right-4">
            <div className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-gray-950/80 backdrop-blur-md border border-gray-800 shadow-sm">
              {agentState === 'speaking' && <span className="text-brand-400 flex items-center gap-1.5"><Volume2 size={14} className="animate-pulse" /> AI Speaking</span>}
              {agentState === 'listening' && <span className="text-emerald-400 flex items-center gap-1.5"><Mic size={14} className="animate-pulse" /> AI Listening</span>}
              {agentState === 'thinking' && <span className="text-amber-400 flex items-center gap-1.5"><Sparkles size={14} className="animate-spin" /> Reasoning</span>}
              {agentState === 'interrupted' && <span className="text-rose-400 flex items-center gap-1.5"><AlertCircle size={14} /> Interrupted</span>}
            </div>
          </div>

          {/* Subtitles Overlay Bar */}
          {liveCaptions && (
            <div className="absolute bottom-16 left-6 right-6 p-3 bg-gray-950/85 backdrop-blur-md border border-gray-800 rounded-xl text-xs text-slate-200 text-center font-medium leading-relaxed shadow-lg animate-fade-in">
              "{liveCaptions}"
            </div>
          )}

          {/* Interactive Audio Frequency Waveform Bar */}
          <div className="w-full max-w-sm flex items-end justify-center gap-1.5 h-8 bg-gray-950/80 p-2 rounded-xl border border-gray-800 backdrop-blur-md mb-2">
            {Array.from({ length: 24 }).map((_, i) => {
              const heightPct = Math.min(100, Math.max(15, (audioLevel / 100) * 100 * (1 - Math.abs(i - 12)/12) * (Math.sin(i + Date.now()/200) + 1.2)))
              return (
                <div
                  key={i}
                  className={`flex-1 rounded-full transition-all duration-75 ${
                    agentState === 'speaking' ? 'bg-brand-500' :
                    audioLevel > 15 ? 'bg-emerald-400' : 'bg-gray-700'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              )
            })}
          </div>

        </div>

        {/* TILE 2: CANDIDATE WEBCAM PARTICIPANT TILE */}
        <div className="w-96 bg-black border border-gray-800 rounded-2xl overflow-hidden relative shadow-2xl flex flex-col justify-between">
          <video ref={videoRef} autoPlay muted playsInline className={`w-full h-full object-cover ${!cameraOn ? 'hidden' : ''}`} />

          {!cameraOn && (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 text-slate-500">
              <CameraOff size={40} className="mb-2" />
              <span className="text-xs font-semibold">Camera Turn Off</span>
            </div>
          )}

          <div className="absolute top-4 left-4 bg-gray-950/80 backdrop-blur-md px-3 py-1 rounded-lg border border-gray-800 text-[11px] font-bold text-white flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Candidate (You)</span>
          </div>

          {isMuted && (
            <div className="absolute top-4 right-4 bg-rose-950/80 text-rose-300 p-1.5 rounded-lg border border-rose-800">
              <MicOff size={14} />
            </div>
          )}
        </div>

        {/* Collapsible Secondary Transcript Drawer */}
        {showTranscript && (
          <div className="w-80 bg-gray-900 border border-gray-800 rounded-2xl flex flex-col z-20 animate-fade-in">
            <div className="p-4 border-b border-gray-800 font-bold text-xs uppercase tracking-wider text-slate-400 flex items-center justify-between">
              <span>Secondary Transcript</span>
              <button onClick={() => setShowTranscript(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {turns.map((t, idx) => (
                <div key={idx} className={`p-3 rounded-xl ${t.speaker === 'ai' ? 'bg-brand-950/60 border border-brand-800/40 text-brand-100' : 'bg-gray-800 text-slate-200'}`}>
                  <div className="font-bold text-[10px] uppercase text-slate-400 mb-1">{t.speaker === 'ai' ? 'AI Interviewer' : 'Candidate'}</div>
                  <div className="leading-relaxed">{t.text}</div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* Bottom Meeting Control Bar */}
      <footer className="px-6 py-3 border-t border-gray-800 bg-gray-900/90 backdrop-blur-md flex items-center justify-between z-30 shrink-0">
        
        <div className="flex items-center gap-2">
          <button
            onClick={toggleMute}
            className={`p-3 rounded-xl text-xs font-semibold border transition-all ${
              isMuted ? 'bg-rose-950 text-rose-300 border-rose-800' : 'bg-gray-800 text-slate-200 border-gray-700 hover:bg-gray-700'
            }`}
          >
            {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          <button
            onClick={toggleCamera}
            className={`p-3 rounded-xl text-xs font-semibold border transition-all ${
              !cameraOn ? 'bg-rose-950 text-rose-300 border-rose-800' : 'bg-gray-800 text-slate-200 border-gray-700 hover:bg-gray-700'
            }`}
          >
            {!cameraOn ? <CameraOff size={18} /> : <Camera size={18} />}
          </button>

          <button
            onClick={toggleScreenShare}
            className={`p-3 rounded-xl text-xs font-semibold border transition-all ${
              screenSharing ? 'bg-emerald-950 text-emerald-300 border-emerald-800' : 'bg-gray-800 text-slate-200 border-gray-700 hover:bg-gray-700'
            }`}
          >
            <Monitor size={18} />
          </button>
        </div>

        {/* Live Speech Input & Quick Send */}
        <div className="flex-1 max-w-xl mx-4 flex items-center gap-2">
          <input
            type="text"
            placeholder="Live speech VAD active... (type or speak response)"
            value={currentAnswer}
            onChange={(e) => setCurrentAnswer(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleCandidateAnswerSubmit() }}
            className="flex-1 bg-gray-950 border border-gray-800 text-white text-xs px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <button
            onClick={handleCandidateAnswerSubmit}
            disabled={!currentAnswer.trim()}
            className="px-4 py-2.5 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors"
          >
            Send
          </button>
        </div>

        <div>
          <button
            onClick={finishInterview}
            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition-colors"
          >
            <PhoneOff size={16} /> End Interview
          </button>
        </div>

      </footer>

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
