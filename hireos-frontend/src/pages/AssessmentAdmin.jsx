import { useState, useEffect } from 'react'
import api from '../api/client'
import { Plus, Search, Filter, Sparkles, Code, Database, Bug, FileText, CheckCircle2, AlertTriangle, ShieldCheck, Layers, Play, RefreshCw, Eye, Edit3, Trash2, ArrowRight } from 'lucide-react'

export default function AssessmentAdmin() {
  const [activeTab, setActiveTab] = useState('questions') // questions | builder | templates | proctoring | analytics
  const [questions, setQuestions] = useState([])
  const [assessments, setAssessments] = useState([])
  const [templates, setTemplates] = useState({ default_templates: [], custom_templates: [] })
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  // Filters for Question Bank
  const [qTypeFilter, setQTypeFilter] = useState('')
  const [qDiffFilter, setQDiffFilter] = useState('')
  const [qSearch, setQSearch] = useState('')

  // Modals
  const [showAddQModal, setShowAddQModal] = useState(false)
  const [showAIGenModal, setShowAIGenModal] = useState(false)
  const [showBlueprintModal, setShowBlueprintModal] = useState(false)
  const [showCreateAssessModal, setShowCreateAssessModal] = useState(false)
  const [previewQuestion, setPreviewQuestion] = useState(null)
  const [proctoringReviewAttemptId, setProctoringReviewAttemptId] = useState('')
  const [proctoringData, setProctoringData] = useState(null)

  // Form states
  const [newQ, setNewQ] = useState({
    title: '',
    description: '',
    question_type: 'mcq',
    difficulty: 'medium',
    skills: 'Python, FastAPI',
    points: 10,
    options: ['A. Option 1', 'B. Option 2', 'C. Option 3', 'D. Option 4'],
    correct_answer: 'A',
    starter_code: 'def solution(a, b):\n    return a + b\n',
    test_cases: '[{"id": 1, "input": "2, 3", "expected_output": "5", "is_hidden": false}]',
    sql_schema: 'CREATE TABLE users (id INT, name TEXT);',
    sql_seed_data: 'INSERT INTO users VALUES (1, "Alice");',
    solution_explanation: ''
  })

  const [aiGenConfig, setAiGenConfig] = useState({ role: 'AI Engineer', skill: 'Python', difficulty: 'medium', question_type: 'mcq', count: 3 })
  const [blueprintConfig, setBlueprintConfig] = useState({ job_title: 'Senior AI / Backend Engineer', job_description: 'FastAPI, Python, SQL, Docker, RAG architecture' })

  const [newAssess, setNewAssess] = useState({
    name: 'Fullstack AI Engineer Technical Assessment',
    description: 'Comprehensive 60-minute technical evaluation covering Python, SQL, and System Design.',
    role_target: 'AI Engineer',
    difficulty: 'medium',
    duration_minutes: 60,
    passing_score: 70.0,
    sections: [
      { name: 'Technical Fundamentals MCQ', section_type: 'mcq', time_limit_minutes: 15, points: 20, question_ids: [] },
      { name: 'Core Coding Challenge', section_type: 'coding', time_limit_minutes: 30, points: 50, question_ids: [] },
      { name: 'Database & SQL Querying', section_type: 'sql', time_limit_minutes: 15, points: 30, question_ids: [] }
    ]
  })

  useEffect(() => {
    fetchData()
  }, [activeTab])

  const fetchData = async () => {
    setLoading(true)
    try {
      if (activeTab === 'questions') {
        const res = await api.get('/assessments-v2/questions')
        setQuestions(res.data || [])
      } else if (activeTab === 'builder') {
        const res = await api.get('/assessments-v2/assessments')
        setAssessments(res.data || [])
      } else if (activeTab === 'templates') {
        const res = await api.get('/assessments-v2/templates')
        setTemplates(res.data || { default_templates: [], custom_templates: [] })
      } else if (activeTab === 'analytics') {
        const res = await api.get('/assessments-v2/admin/analytics')
        setAnalytics(res.data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateQuestion = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        ...newQ,
        skills: typeof newQ.skills === 'string' ? newQ.skills.split(',').map(s => s.trim()).filter(Boolean) : newQ.skills,
        test_cases: typeof newQ.test_cases === 'string' ? JSON.parse(newQ.test_cases || '[]') : newQ.test_cases,
        starter_code: { python: newQ.starter_code }
      }
      await api.post('/assessments-v2/questions', payload)
      setShowAddQModal(false)
      fetchData()
    } catch (err) {
      alert("Error saving question: " + err.message)
    }
  }

  const handleAIGenerate = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/assessments-v2/ai-generate-questions', aiGenConfig)
      setShowAIGenModal(false)
      fetchData()
    } catch (err) {
      alert("AI Generation Error: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateBlueprint = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.post('/assessments-v2/blueprint', blueprintConfig)
      if (res.data) {
        setNewAssess(prev => ({
          ...prev,
          name: res.data.assessment_name || prev.name,
          role_target: res.data.role_target || prev.role_target,
          sections: res.data.sections || prev.sections
        }))
        setShowBlueprintModal(false)
        setShowCreateAssessModal(true)
      }
    } catch (err) {
      alert("Blueprint Error: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveAssessment = async () => {
    try {
      await api.post('/assessments-v2/assessments', newAssess)
      setShowCreateAssessModal(false)
      fetchData()
    } catch (err) {
      alert("Error creating assessment: " + err.message)
    }
  }

  const handleLoadProctoringReview = async (attemptId) => {
    try {
      const res = await api.get(`/assessments-v2/admin/proctoring-review/${attemptId}`)
      setProctoringData(res.data)
    } catch (err) {
      alert("Error loading proctoring review: " + err.message)
    }
  }

  const filteredQuestions = questions.filter(q => {
    if (qTypeFilter && q.question_type !== qTypeFilter) return false
    if (qDiffFilter && q.difficulty !== qDiffFilter) return false
    if (qSearch && !q.title.toLowerCase().includes(qSearch.toLowerCase())) return false
    return true
  })

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            <Layers className="text-brand-600" /> Candidate Assessment V2 Platform
          </h1>
          <p className="text-slate-500 text-sm mt-1">Enterprise Question Bank, MCQ/Coding/SQL Engines, Proctoring Timeline & AI Blueprints</p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setShowAIGenModal(true)} className="px-4 py-2.5 bg-brand-50 text-brand-700 hover:bg-brand-100 font-semibold text-xs rounded-xl border border-brand-200 flex items-center gap-2 transition-colors">
            <Sparkles size={16} /> AI Question Author
          </button>
          <button onClick={() => setShowBlueprintModal(true)} className="px-4 py-2.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold text-xs rounded-xl border border-indigo-200 flex items-center gap-2 transition-colors">
            <Layers size={16} /> AI Role Blueprint
          </button>
          <button onClick={() => setShowCreateAssessModal(true)} className="px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-sm transition-colors">
            <Plus size={16} /> Build Assessment
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-200 bg-white px-4 rounded-xl shadow-xs gap-6 text-xs font-bold uppercase tracking-wider">
        {[
          { key: 'questions', label: 'Question Bank', icon: <FileText size={16} /> },
          { key: 'builder', label: 'Assessments', icon: <Layers size={16} /> },
          { key: 'templates', label: 'Templates & Blueprints', icon: <Sparkles size={16} /> },
          { key: 'proctoring', label: 'Proctoring Review', icon: <ShieldCheck size={16} /> },
          { key: 'analytics', label: 'Analytics', icon: <CheckCircle2 size={16} /> }
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`py-4 flex items-center gap-2 border-b-2 transition-colors ${
              activeTab === t.key ? 'border-brand-600 text-brand-600' : 'border-transparent text-slate-500 hover:text-gray-900'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: QUESTION BANK */}
      {activeTab === 'questions' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
            <div className="flex items-center gap-3 flex-1 min-w-[280px]">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Search questions by title or skill..."
                  value={qSearch}
                  onChange={(e) => setQSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <select value={qTypeFilter} onChange={(e) => setQTypeFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white">
                <option value="">All Types</option>
                <option value="mcq">MCQ</option>
                <option value="coding">Coding</option>
                <option value="sql">SQL</option>
                <option value="debugging">Debugging</option>
                <option value="subjective">Subjective</option>
              </select>
              <select value={qDiffFilter} onChange={(e) => setQDiffFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white">
                <option value="">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <button onClick={() => setShowAddQModal(true)} className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white font-semibold text-xs rounded-lg flex items-center gap-1.5">
              <Plus size={14} /> Manual Question
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredQuestions.map(q => (
              <div key={q.id} className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs hover:border-brand-300 transition-all space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      q.question_type === 'coding' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                      q.question_type === 'sql' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                      q.question_type === 'debugging' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {q.question_type}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">{q.difficulty} • {q.points} pts</span>
                  </div>

                  <h3 className="font-bold text-gray-900 text-sm line-clamp-1">{q.title}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2">{q.description}</p>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                  <div className="flex flex-wrap gap-1">
                    {(q.skills || []).slice(0, 2).map((s, i) => (
                      <span key={i} className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-medium">{s}</span>
                    ))}
                  </div>
                  <button onClick={() => setPreviewQuestion(q)} className="text-brand-600 font-semibold hover:underline flex items-center gap-1">
                    <Eye size={12} /> Preview
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: ASSESSMENTS BUILDER */}
      {activeTab === 'builder' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {assessments.map(a => (
              <div key={a.id} className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-gray-900 text-base">{a.name}</h3>
                    <div className="text-xs text-slate-500 mt-0.5">{a.role_target || 'General Role'} • {a.duration_minutes} mins</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {a.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-semibold">Passing</div>
                    <div className="font-bold text-slate-900">{a.passing_score}%</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-semibold">Proctoring</div>
                    <div className="font-bold text-emerald-600">Active</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-semibold">Nav</div>
                    <div className="font-bold text-slate-900 capitalize">{a.navigation_policy}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs border-t border-gray-100 pt-3">
                  <span className="text-slate-500">ID: {a.id.slice(0, 8)}...</span>
                  <button onClick={() => alert(`Assessment ${a.name} is ready for candidates.`)} className="text-brand-600 font-semibold hover:underline flex items-center gap-1">
                    Details <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {templates.default_templates?.map((t, idx) => (
              <div key={idx} className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="text-brand-600" size={18} />
                  <h3 className="font-bold text-gray-900 text-base">{t.title}</h3>
                </div>
                <p className="text-xs text-slate-500">{t.description}</p>
                <div className="space-y-1.5 pt-2">
                  {t.sections_blueprint?.map((s, si) => (
                    <div key={si} className="flex justify-between text-xs bg-slate-50 p-2 rounded">
                      <span className="font-medium text-slate-700">{s.name}</span>
                      <span className="font-bold text-slate-900">{s.points} pts ({s.time_limit_minutes}m)</span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => {
                    setNewAssess({
                      name: `Assessment - ${t.role_target}`,
                      role_target: t.role_target,
                      difficulty: 'medium',
                      duration_minutes: 60,
                      passing_score: 70.0,
                      sections: t.sections_blueprint
                    })
                    setShowCreateAssessModal(true)
                  }}
                  className="w-full py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-lg transition-colors mt-2"
                >
                  Use Template
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: PROCTORING REVIEW */}
      {activeTab === 'proctoring' && (
        <div className="bg-white p-6 rounded-2xl border border-gray-200 space-y-6">
          <div className="flex items-center gap-3">
            <input
              type="text"
              placeholder="Enter Attempt ID for Proctoring Timeline..."
              value={proctoringReviewAttemptId}
              onChange={(e) => setProctoringReviewAttemptId(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-xs w-80"
            />
            <button
              onClick={() => handleLoadProctoringReview(proctoringReviewAttemptId)}
              className="px-4 py-2 bg-gray-900 text-white font-semibold text-xs rounded-lg flex items-center gap-1.5"
            >
              <ShieldCheck size={14} /> Load Review
            </button>
          </div>

          {proctoringData && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900 text-sm">{proctoringData.candidate_name}</span>
                  <span className="text-slate-500 ml-2">Attempt: {proctoringData.attempt_id}</span>
                </div>
                <div className="flex gap-4">
                  <span className="text-amber-600 font-bold">Warnings: {proctoringData.proctoring_summary?.warnings || 0}</span>
                  <span className="text-rose-600 font-bold">High Severity: {proctoringData.proctoring_summary?.high_severity || 0}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase text-slate-500">Event Timeline</div>
                {proctoringData.timeline?.map((ev) => (
                  <div key={ev.id} className="p-3 bg-white border border-gray-200 rounded-lg text-xs flex justify-between items-center">
                    <span className="font-semibold text-slate-800">{ev.event_type}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      ev.severity === 'HIGH' ? 'bg-rose-100 text-rose-800' :
                      ev.severity === 'WARNING' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {ev.severity}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ANALYTICS */}
      {activeTab === 'analytics' && analytics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs space-y-1">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Total Questions</div>
            <div className="text-2xl font-black text-gray-900">{analytics.question_bank_total}</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs space-y-1">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Total Attempts</div>
            <div className="text-2xl font-black text-brand-600">{analytics.total_attempts}</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs space-y-1">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Average Score</div>
            <div className="text-2xl font-black text-emerald-600">{analytics.average_score}%</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs space-y-1">
            <div className="text-[10px] font-bold text-slate-400 uppercase">Pass Rate</div>
            <div className="text-2xl font-black text-indigo-600">{analytics.pass_rate_percentage}%</div>
          </div>
        </div>
      )}

      {/* MODAL: MANUAL QUESTION CREATOR */}
      {showAddQModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-900 border-b pb-2">Add Manual Question</h2>
            <form onSubmit={handleCreateQuestion} className="space-y-3 text-xs">
              <input type="text" placeholder="Title" value={newQ.title} onChange={e => setNewQ({...newQ, title: e.target.value})} className="w-full p-2 border rounded" required />
              <textarea placeholder="Description / Problem Statement" value={newQ.description} onChange={e => setNewQ({...newQ, description: e.target.value})} className="w-full p-2 border rounded" rows={3} required />
              <div className="grid grid-cols-3 gap-2">
                <select value={newQ.question_type} onChange={e => setNewQ({...newQ, question_type: e.target.value})} className="p-2 border rounded">
                  <option value="mcq">MCQ</option>
                  <option value="coding">Coding</option>
                  <option value="sql">SQL</option>
                  <option value="debugging">Debugging</option>
                  <option value="subjective">Subjective</option>
                </select>
                <select value={newQ.difficulty} onChange={e => setNewQ({...newQ, difficulty: e.target.value})} className="p-2 border rounded">
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
                <input type="number" placeholder="Points" value={newQ.points} onChange={e => setNewQ({...newQ, points: parseInt(e.target.value)})} className="p-2 border rounded" />
              </div>
              <input type="text" placeholder="Skills (comma separated)" value={newQ.skills} onChange={e => setNewQ({...newQ, skills: e.target.value})} className="w-full p-2 border rounded" />
              
              {newQ.question_type === 'coding' && (
                <div className="space-y-2">
                  <textarea placeholder="Starter Code" value={newQ.starter_code} onChange={e => setNewQ({...newQ, starter_code: e.target.value})} className="w-full p-2 border rounded font-mono" rows={3} />
                  <textarea placeholder="Test Cases (JSON array)" value={newQ.test_cases} onChange={e => setNewQ({...newQ, test_cases: e.target.value})} className="w-full p-2 border rounded font-mono" rows={3} />
                </div>
              )}

              {newQ.question_type === 'sql' && (
                <div className="space-y-2">
                  <textarea placeholder="SQL DDL Schema" value={newQ.sql_schema} onChange={e => setNewQ({...newQ, sql_schema: e.target.value})} className="w-full p-2 border rounded font-mono" rows={2} />
                  <textarea placeholder="SQL Seed Data" value={newQ.sql_seed_data} onChange={e => setNewQ({...newQ, sql_seed_data: e.target.value})} className="w-full p-2 border rounded font-mono" rows={2} />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button type="button" onClick={() => setShowAddQModal(false)} className="px-4 py-2 border rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-brand-600 text-white rounded font-bold">Save Question</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AI QUESTION AUTHOR */}
      {showAIGenModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-900 border-b pb-2 flex items-center gap-2"><Sparkles className="text-brand-600" /> AI Question Author</h2>
            <form onSubmit={handleAIGenerate} className="space-y-3 text-xs">
              <input type="text" placeholder="Role (e.g. AI Engineer)" value={aiGenConfig.role} onChange={e => setAiGenConfig({...aiGenConfig, role: e.target.value})} className="w-full p-2 border rounded" required />
              <input type="text" placeholder="Skill (e.g. Python, SQL)" value={aiGenConfig.skill} onChange={e => setAiGenConfig({...aiGenConfig, skill: e.target.value})} className="w-full p-2 border rounded" required />
              <div className="grid grid-cols-2 gap-2">
                <select value={aiGenConfig.question_type} onChange={e => setAiGenConfig({...aiGenConfig, question_type: e.target.value})} className="p-2 border rounded">
                  <option value="mcq">MCQ</option>
                  <option value="coding">Coding</option>
                  <option value="sql">SQL</option>
                  <option value="debugging">Debugging</option>
                </select>
                <select value={aiGenConfig.difficulty} onChange={e => setAiGenConfig({...aiGenConfig, difficulty: e.target.value})} className="p-2 border rounded">
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t">
                <button type="button" onClick={() => setShowAIGenModal(false)} className="px-4 py-2 border rounded">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-brand-600 text-white rounded font-bold">Generate</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AI ROLE BLUEPRINT */}
      {showBlueprintModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-900 border-b pb-2 flex items-center gap-2"><Layers className="text-indigo-600" /> AI Role Blueprint Generator</h2>
            <form onSubmit={handleGenerateBlueprint} className="space-y-3 text-xs">
              <input type="text" placeholder="Job Title" value={blueprintConfig.job_title} onChange={e => setBlueprintConfig({...blueprintConfig, job_title: e.target.value})} className="w-full p-2 border rounded" required />
              <textarea placeholder="Job Description / Requirements" value={blueprintConfig.job_description} onChange={e => setBlueprintConfig({...blueprintConfig, job_description: e.target.value})} className="w-full p-2 border rounded" rows={4} required />
              <div className="flex justify-end gap-2 pt-4 border-t">
                <button type="button" onClick={() => setShowBlueprintModal(false)} className="px-4 py-2 border rounded">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-indigo-600 text-white rounded font-bold">Generate Blueprint</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ASSESSMENT BUILDER */}
      {showCreateAssessModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-900 border-b pb-2">Create Enterprise Assessment</h2>
            <div className="space-y-3 text-xs">
              <input type="text" placeholder="Assessment Name" value={newAssess.name} onChange={e => setNewAssess({...newAssess, name: e.target.value})} className="w-full p-2 border rounded" />
              <input type="text" placeholder="Target Role" value={newAssess.role_target} onChange={e => setNewAssess({...newAssess, role_target: e.target.value})} className="w-full p-2 border rounded" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Duration (mins)" value={newAssess.duration_minutes} onChange={e => setNewAssess({...newAssess, duration_minutes: parseInt(e.target.value)})} className="p-2 border rounded" />
                <input type="number" placeholder="Passing Score (%)" value={newAssess.passing_score} onChange={e => setNewAssess({...newAssess, passing_score: parseFloat(e.target.value)})} className="p-2 border rounded" />
              </div>

              <div className="space-y-2 pt-2 border-t">
                <div className="font-bold">Assessment Sections</div>
                {newAssess.sections?.map((sec, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border rounded space-y-1">
                    <div className="font-semibold text-slate-900">{sec.name} ({sec.section_type})</div>
                    <div className="text-slate-500">{sec.points} points • {sec.time_limit_minutes} minutes</div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button type="button" onClick={() => setShowCreateAssessModal(false)} className="px-4 py-2 border rounded">Cancel</button>
                <button onClick={handleSaveAssessment} className="px-4 py-2 bg-brand-600 text-white rounded font-bold">Publish Assessment</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: PREVIEW QUESTION */}
      {previewQuestion && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-2">
              <h2 className="font-bold text-gray-900 text-sm">{previewQuestion.title}</h2>
              <button onClick={() => setPreviewQuestion(null)} className="text-slate-400 hover:text-gray-900">✕</button>
            </div>
            <div className="text-xs space-y-3">
              <p className="font-medium text-slate-700">{previewQuestion.description}</p>
              {previewQuestion.options?.length > 0 && (
                <div className="space-y-1 bg-slate-50 p-3 rounded border">
                  {previewQuestion.options.map((opt, i) => (
                    <div key={i} className="text-slate-800">{opt}</div>
                  ))}
                </div>
              )}
              {previewQuestion.solution_explanation && (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded border border-emerald-200">
                  <span className="font-bold">Solution: </span>{previewQuestion.solution_explanation}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
