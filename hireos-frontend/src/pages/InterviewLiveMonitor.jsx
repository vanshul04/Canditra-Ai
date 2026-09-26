import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react'
import api from '../api/client'
import { Radio, Users, ShieldCheck, Clock, MessageSquare, AlertCircle, RefreshCw, Volume2, ArrowLeft } from 'lucide-react'

export default function InterviewLiveMonitor() {
  const { sessionId } = useParams()
  const navigate = useNavigate()

  const [monitorData, setMonitorData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (sessionId) {
      fetchMonitorData()
      const interval = setInterval(fetchMonitorData, 3000) // Poll every 3 seconds for live stream monitoring
      return () => clearInterval(interval)
    }
  }, [sessionId])

  const fetchMonitorData = async () => {
    try {
      const res = await api.get(`/interviews/realtime/${sessionId}/monitor`)
      setMonitorData(res.data)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-slate-500 text-xs gap-2">
      <RefreshCw size={20} className="animate-spin text-brand-600" /> Loading Recruiter Live Monitor Stream...
    </div>
  )

  if (error || !monitorData) return (
    <div className="p-8 text-center space-y-4">
      <AlertCircle size={40} className="text-rose-500 mx-auto" />
      <h2 className="text-base font-bold text-gray-900">Live Monitor Stream Unavailable</h2>
      <p className="text-xs text-slate-500">{error || "Session not active"}</p>
      <button onClick={() => navigate('/candidates')} className="px-4 py-2 bg-gray-900 text-white font-semibold text-xs rounded-xl">
        ← Back to Candidates
      </button>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/candidates')} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
              <Radio className="text-emerald-500 animate-pulse" /> Recruiter Live Interview Monitor
            </h1>
            <p className="text-xs text-slate-500">Candidate: {monitorData.candidate?.name} • Session ID: {sessionId.slice(0, 8)}...</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs rounded-full uppercase flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" /> {monitorData.session_status}
          </span>
          <span className="px-3 py-1 bg-brand-50 text-brand-700 border border-brand-200 font-bold text-xs rounded-full uppercase">
            Stage: {monitorData.current_stage}
          </span>
        </div>
      </div>

      {/* Main Monitor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Live Transcript Stream */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 flex flex-col h-[520px]">
          <div className="flex items-center justify-between border-b pb-3 text-xs font-bold uppercase text-slate-400">
            <span className="flex items-center gap-2"><MessageSquare size={16} className="text-brand-600" /> Live Transcript Stream</span>
            <span>{monitorData.live_transcript?.length || 0} Turns</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-2 text-xs">
            {monitorData.live_transcript?.map((t, idx) => (
              <div key={idx} className={`p-4 rounded-xl space-y-1 ${t.speaker === 'ai' ? 'bg-brand-50/60 border border-brand-100 text-brand-950' : 'bg-slate-50 border border-slate-200 text-slate-900'}`}>
                <div className="flex justify-between items-center text-[10px] font-bold uppercase text-slate-400">
                  <span>{t.speaker === 'ai' ? monitorData.interviewer_persona : monitorData.candidate?.name}</span>
                  {t.interrupted && <span className="text-rose-600 font-bold">Interrupted ⚡</span>}
                </div>
                <div className="leading-relaxed font-medium">{t.text}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Evidence & Event Stream */}
        <div className="space-y-6">
          
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-3">
            <div className="text-xs font-bold uppercase text-slate-400 flex items-center gap-2 border-b pb-2">
              <ShieldCheck size={16} className="text-emerald-600" /> Evidence Signals Collected
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
              {monitorData.evidences?.map((ev, i) => (
                <div key={i} className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-1">
                  <div className="font-bold text-emerald-900 text-[11px]">{ev.domain}</div>
                  <div className="text-slate-700 font-medium">{ev.claim}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-3">
            <div className="text-xs font-bold uppercase text-slate-400 flex items-center gap-2 border-b pb-2">
              <Clock size={16} className="text-brand-600" /> Recent Stream Events
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {monitorData.recent_events?.map((e, idx) => (
                <div key={idx} className="p-2.5 bg-slate-50 border rounded-lg flex justify-between text-[11px]">
                  <span className="font-semibold text-slate-800">{e.type}</span>
                  <span className="text-slate-400">{e.detail}</span>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  )
}
