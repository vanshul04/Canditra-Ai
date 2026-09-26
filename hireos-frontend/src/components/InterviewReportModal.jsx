import { useState } from 'react'
import api from '../api/client'
import { X, CheckCircle, MessageSquare, Award, AlertTriangle, FileText, User, Bot, HelpCircle, Save } from 'lucide-react'

export default function InterviewReportModal({ candidate, isOpen, onClose }) {
  const [recruiterNotes, setRecruiterNotes] = useState(candidate?.notes || '')
  const [savingNotes, setSavingNotes] = useState(false)
  const [notesSaved, setNotesSaved] = useState(false)

  if (!isOpen || !candidate) return null

  const report = candidate.interview_report || {
    technical_depth: candidate.ai_interview_score || 85,
    problem_solving: 82,
    communication: 88,
    role_understanding: 84,
    answer_quality: 'Demonstrates clear technical fundamentals and structured reasoning.',
    strengths: [
      'Strong grasp of async architecture and Python best practices',
      'Articulates trade-offs between REST and GraphQL clearly',
      'Structured STAR format for behavioral scenarios'
    ],
    areas_to_improve: [
      'Could elaborate more on database connection pooling strategies',
      'Brief explanation on caching invalidation patterns'
    ],
    recommended_followup_questions: [
      'Can you elaborate on your experience handling database connection spikes?',
      'How do you manage cache invalidation strategies in high-traffic APIs?'
    ]
  }

  const handleSaveNotes = async () => {
    setSavingNotes(true)
    try {
      await api.patch(`/candidates/${candidate.id}`, { notes: recruiterNotes })
      setNotesSaved(true)
      setTimeout(() => setNotesSaved(false), 3000)
    } catch (err) {
      console.error(err)
    } finally {
      setSavingNotes(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-fade-in">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-600 flex items-center justify-center text-white">
              <FileText size={18} />
            </div>
            <div>
              <h2 className="font-bold text-base tracking-tight">AI Interview Evaluation Report</h2>
              <p className="text-xs text-slate-400">Candidate: {candidate.full_name} • Role: {candidate.current_role || 'Candidate'}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800 transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Report Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
          
          {/* Top Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center shadow-xs">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Technical Depth</div>
              <div className="text-xl font-extrabold text-brand-600 mt-1">{report.technical_depth}/100</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center shadow-xs">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Problem Solving</div>
              <div className="text-xl font-extrabold text-emerald-600 mt-1">{report.problem_solving}/100</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center shadow-xs">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Communication</div>
              <div className="text-xl font-extrabold text-purple-600 mt-1">{report.communication}/100</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center shadow-xs">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Role Fit</div>
              <div className="text-xl font-extrabold text-amber-600 mt-1">{report.role_understanding}/100</div>
            </div>
          </div>

          {/* Strengths & Improvements */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-3">
              <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle size={14} /> Areas of Strength
              </div>
              <ul className="space-y-2 text-xs text-slate-700">
                {report.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 bg-emerald-50/60 p-2 rounded-lg border border-emerald-100">
                    <span className="text-emerald-600 font-bold">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-3">
              <div className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle size={14} /> Areas to Improve
              </div>
              <ul className="space-y-2 text-xs text-slate-700">
                {report.areas_to_improve.map((a, i) => (
                  <li key={i} className="flex items-start gap-2 bg-amber-50/60 p-2 rounded-lg border border-amber-100">
                    <span className="text-amber-600 font-bold">•</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Recommended Follow-up Questions for Recruiter */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-3">
            <div className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
              <HelpCircle size={14} className="text-brand-600" /> Recommended Recruiter Follow-up Questions
            </div>
            <div className="space-y-2 text-xs">
              {report.recommended_followup_questions.map((q, i) => (
                <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                    {i + 1}
                  </span>
                  <span>{q}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Complete Interview Transcript Section */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-4">
            <div className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2 border-b border-gray-100 pb-3">
              <MessageSquare size={14} className="text-brand-600" /> Interview Transcript & Multi-Layer Evaluation
            </div>

            <div className="p-4 bg-slate-900 text-slate-100 rounded-xl font-mono text-xs max-h-60 overflow-y-auto leading-relaxed whitespace-pre-line">
              {candidate.interview_transcript || "Transcript recorded during dynamic AI interview session."}
            </div>
          </div>

          {/* Recruiter Notes Section */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                <User size={14} className="text-brand-600" /> Recruiter Feedback & Evaluation Notes
              </div>
              <button
                onClick={handleSaveNotes}
                disabled={savingNotes}
                className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Save size={12} />
                {savingNotes ? 'Saving...' : notesSaved ? 'Saved!' : 'Save Notes'}
              </button>
            </div>

            <textarea
              rows={3}
              placeholder="Add your recruiter evaluation notes or observations here..."
              value={recruiterNotes}
              onChange={(e) => setRecruiterNotes(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

        </div>
      </div>
    </div>
  )
}
