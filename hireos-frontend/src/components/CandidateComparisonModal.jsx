import { useState, useEffect } from 'react'
import api from '../api/client'
import { X, Check, AlertCircle, Github, Award, Code, MessageSquare, Layers, FileText, Sparkles } from 'lucide-react'

export default function CandidateComparisonModal({ candidateIds, isOpen, onClose }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (isOpen && candidateIds && candidateIds.length > 0) {
      fetchComparison()
    }
  }, [isOpen, candidateIds])

  const fetchComparison = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.post('/candidates/compare', { candidate_ids: candidateIds })
      setData(res.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  const candidates = data?.candidates || []

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Strong':
        return <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-300">Strong</span>
      case 'Partial':
        return <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-amber-300">Partial</span>
      case 'Missing':
        return <span className="bg-rose-100 text-rose-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-rose-300">Missing</span>
      default:
        return <span className="bg-slate-100 text-slate-700 text-[11px] font-medium px-2 py-0.5 rounded-full">{status}</span>
    }
  }

  // Get union of all skill keys for matrix table
  const allSkills = Array.from(
    new Set(candidates.flatMap(c => Object.keys(c.skills_matrix || {})))
  )

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-6xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-fade-in">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-600 flex items-center justify-center text-white font-bold">
              <Layers size={18} />
            </div>
            <div>
              <h2 className="font-bold text-base tracking-tight">Side-by-Side Candidate Comparison</h2>
              <p className="text-xs text-slate-400">Objective evidence-based analysis across {candidates.length} candidates</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800 transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
          
          {loading && (
            <div className="py-12 text-center text-slate-500 text-xs flex flex-col items-center gap-3">
              <Sparkles size={24} className="animate-spin text-brand-600" />
              Assembling side-by-side evidence matrix...
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-50 text-red-700 rounded-xl text-xs flex items-center gap-2 border border-red-200">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          {!loading && candidates.length > 0 && (
            <div className="space-y-6">
              
              {/* Candidates Grid Header */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {candidates.map((c) => (
                  <div key={c.id} className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold text-gray-900 text-base">{c.full_name}</h3>
                        <div className="text-xs text-slate-500 font-medium">{c.current_role} • {c.experience_years} yrs exp</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-extrabold text-brand-600">{c.overall_score.toFixed(1)}</div>
                        <div className="text-[10px] text-slate-400 uppercase font-semibold">Overall AI Score</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100 text-center text-xs">
                      <div className="bg-slate-50 p-2 rounded-lg">
                        <div className="text-[10px] text-slate-400 font-semibold uppercase">Resume</div>
                        <div className="font-bold text-slate-900 mt-0.5">{c.resume_score.toFixed(0)}</div>
                      </div>
                      <div className="bg-slate-50 p-2 rounded-lg">
                        <div className="text-[10px] text-slate-400 font-semibold uppercase">Assessment</div>
                        <div className="font-bold text-slate-900 mt-0.5">{c.assessment_score.toFixed(0)}</div>
                      </div>
                      <div className="bg-slate-50 p-2 rounded-lg">
                        <div className="text-[10px] text-slate-400 font-semibold uppercase">Interview</div>
                        <div className="font-bold text-slate-900 mt-0.5">{c.interview_score.toFixed(0)}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Skills Matrix Table */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs">
                <div className="px-5 py-3.5 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                  <Code size={14} className="text-brand-400" /> Technical Skills & Requirement Matrix
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-gray-200 text-slate-500 text-left">
                        <th className="p-3.5 font-bold uppercase tracking-wider">Required Skill</th>
                        {candidates.map(c => (
                          <th key={c.id} className="p-3.5 font-bold text-gray-900">{c.full_name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {allSkills.map(skill => (
                        <tr key={skill} className="hover:bg-slate-50/60">
                          <td className="p-3.5 font-semibold text-slate-800">{skill}</td>
                          {candidates.map(c => (
                            <td key={c.id} className="p-3.5">
                              {getStatusBadge(c.skills_matrix?.[skill] || 'Missing')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Side-by-Side Detailed Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {candidates.map((c) => (
                  <div key={c.id} className="bg-white p-5 rounded-xl border border-gray-200 space-y-4 text-xs">
                    <div className="font-bold text-gray-900 border-b border-gray-100 pb-2 text-sm flex items-center gap-2">
                      <FileText size={14} className="text-brand-600" /> {c.full_name} Overview
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-semibold text-slate-400 uppercase text-[10px]">Communication Assessment</div>
                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-slate-700">{c.communication_eval}</div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-semibold text-slate-400 uppercase text-[10px]">GitHub & Engineering</div>
                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-slate-700">{c.github_summary}</div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-semibold text-slate-400 uppercase text-[10px]">Skill Gaps Identified</div>
                      <div className="flex flex-wrap gap-1">
                        {c.skill_gaps.length > 0 ? (
                          c.skill_gaps.map((g, i) => (
                            <span key={i} className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md font-medium text-[11px]">
                              {g}
                            </span>
                          ))
                        ) : (
                          <span className="text-emerald-600 font-semibold">No critical gaps detected</span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-gray-100">
                      <div className="font-semibold text-slate-400 uppercase text-[10px]">Evidence Highlights</div>
                      <ul className="space-y-1 text-slate-600">
                        {c.evidence_highlights.map((ev, i) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <span className="text-brand-600 font-bold">•</span>
                            <span>{ev}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>

              {/* Factual Disclaimer */}
              <div className="p-4 bg-brand-50 border border-brand-200 rounded-xl text-xs text-brand-900 leading-relaxed font-medium">
                {data.factual_summary} Note: Canditra presents factual side-by-side evidence to assist human recruiters in making balanced, objective hiring decisions without artificial bias.
              </div>

            </div>
          )}
        </div>
      </div>
    </div>
  )
}
