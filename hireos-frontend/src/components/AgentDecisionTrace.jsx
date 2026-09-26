import { useState, useEffect } from 'react'
import api from '../api/client'
import { CheckCircle2, Clock, AlertTriangle, Play, Sparkles, Shield, Cpu } from 'lucide-react'

export default function AgentDecisionTrace({ candidateId }) {
  const [traces, setTraces] = useState([])
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (candidateId) {
      fetchTraces()
    }
  }, [candidateId])

  const fetchTraces = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get(`/workflows/candidate/${candidateId}/trace`)
      if (res.data?.traces) {
        setTraces(res.data.traces)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleRunWorkflow = async () => {
    setRunning(true)
    setError(null)
    try {
      const res = await api.post(`/workflows/candidate/${candidateId}/run`)
      if (res.data?.traces) {
        setTraces(res.data.traces)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setRunning(false)
    }
  }

  const getAgentColor = (name) => {
    switch (name) {
      case 'Recruitment Agent': return 'border-blue-200 bg-blue-50/40 text-blue-700'
      case 'Assessment Agent': return 'border-amber-200 bg-amber-50/40 text-amber-700'
      case 'Interview Agent': return 'border-purple-200 bg-purple-50/40 text-purple-700'
      case 'Hiring Agent': return 'border-emerald-200 bg-emerald-50/40 text-emerald-700'
      default: return 'border-gray-200 bg-gray-50 text-gray-700'
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-brand-600 text-white flex items-center justify-center">
            <Cpu size={20} />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
              AI Decision Trace
              <span className="text-xs font-normal text-slate-500">(4-Agent Orchestrated Workflow)</span>
            </h3>
            <p className="text-xs text-slate-500">Execution steps, evidence signals, confidence ratings & duration</p>
          </div>
        </div>

        <button
          onClick={handleRunWorkflow}
          disabled={running}
          className="px-4 py-2 text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white rounded-lg flex items-center gap-2 shadow-sm disabled:opacity-50 transition-colors"
        >
          {running ? <Sparkles size={14} className="animate-spin" /> : <Play size={14} />}
          {running ? 'Running Workflow...' : 'Execute Workflow'}
        </button>
      </div>

      {loading && (
        <div className="py-6 text-center text-slate-500 text-xs flex items-center justify-center gap-2">
          <Sparkles size={16} className="animate-spin text-brand-600" />
          Loading AI Agent execution traces...
        </div>
      )}

      {!loading && traces.length > 0 && (
        <div className="space-y-4">
          
          {/* Visual Step Progress bar */}
          <div className="grid grid-cols-4 gap-2 relative">
            {['Recruitment Agent', 'Assessment Agent', 'Interview Agent', 'Hiring Agent'].map((agentName, idx) => {
              const trace = traces.find(t => t.agent_name === agentName)
              const status = trace?.status || 'pending'
              return (
                <div key={idx} className={`p-3 rounded-lg border text-center relative transition-all ${
                  status === 'completed' ? 'border-emerald-300 bg-emerald-50/60 text-emerald-900' :
                  status === 'failed' ? 'border-red-300 bg-red-50 text-red-900' :
                  'border-gray-200 bg-slate-50 text-slate-400'
                }`}>
                  <div className="text-[11px] font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                    {status === 'completed' && <CheckCircle2 size={12} className="text-emerald-600" />}
                    {status === 'failed' && <AlertTriangle size={12} className="text-red-600" />}
                    {status === 'pending' && <Clock size={12} className="text-slate-400" />}
                    Step {idx + 1}
                  </div>
                  <div className="text-xs font-semibold truncate">{agentName}</div>
                  {trace?.score !== undefined && trace?.score !== null && (
                    <div className="text-xs font-bold mt-1 text-slate-900">{trace.score.toFixed(1)}/100</div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Trace Cards Feed */}
          <div className="space-y-3 pt-2">
            {traces.map((t, index) => (
              <div key={t.id || index} className="p-4 rounded-xl border border-gray-200 hover:border-gray-300 bg-white transition-all space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getAgentColor(t.agent_name)}`}>
                      {t.agent_name}
                    </span>
                    <span className="text-xs font-medium text-slate-400 flex items-center gap-1">
                      <Clock size={12} /> {t.duration_ms}ms execution
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {t.confidence && (
                      <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Shield size={10} className="text-brand-600" /> Confidence: {t.confidence}
                      </span>
                    )}
                    {t.score !== null && t.score !== undefined && (
                      <span className="text-sm font-bold text-slate-900 bg-slate-100 border border-slate-200 px-3 py-1 rounded-lg">
                        Score: {t.score.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-1">
                  <div>
                    <div className="font-semibold text-slate-400 uppercase tracking-wider mb-1">Agent Input</div>
                    <div className="text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100">{t.input_summary}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-400 uppercase tracking-wider mb-1">Decision Summary</div>
                    <div className="text-slate-900 bg-slate-50 p-2.5 rounded-lg border border-slate-100 font-medium">{t.output_summary}</div>
                  </div>
                </div>

                {t.evidence && t.evidence.length > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase">Evidence Signals:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {t.evidence.map((ev, ei) => (
                        <span key={ei} className="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md font-medium">
                          ✓ {ev}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
            <span>Human Recruiter Review Gate</span>
            <span className="font-semibold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-md border border-brand-200">
              AI Decision Advisory — Human Recruiter Approves Final Decision
            </span>
          </div>

        </div>
      )}
    </div>
  )
}
