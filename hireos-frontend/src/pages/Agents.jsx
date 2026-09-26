import { useState, useEffect } from 'react'
import api from '../api/client'
import { Card, ScoreBar, Badge, Select, Input, Spinner, Toast } from '../components/ui'

const AGENTS = [
  { id:'recruitment', icon:'🎯', name:'Recruitment',  desc:'Score resume vs JD' },
  { id:'interview',   icon:'🎥', name:'Interview',    desc:'Generate & evaluate Q&A' },
  { id:'assessment',  icon:'💻', name:'Assessment',   desc:'Auto-grade skill tests' },
  { id:'hiring',      icon:'⚖️', name:'Hiring',       desc:'Final hire decision' },
]

const LEVELS = ['Junior','Mid-Level','Senior','Lead','Principal']
const ATYPES = ['Coding','System Design','Domain Knowledge','Logical Reasoning','Case Study']
const VERDICTCOLOR = { STRONG_HIRE:'text-emerald-400', HIRE:'text-green-400', HOLD:'text-amber-400', REJECT:'text-red-400', NO_HIRE:'text-red-400', BORDERLINE:'text-amber-400' }

export default function Agents() {
  const [active, setActive] = useState('recruitment')
  const [toast,  setToast]  = useState({ msg:'', type:'success' })
  const t = (msg, type='success') => setToast({msg,type})
  
  const [candidates, setCandidates] = useState([])
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    setLoading(true)
    try {
      const [cRes, jRes] = await Promise.all([
        api.get('/candidates/?size=200'),
        api.get('/jobs/?size=100')
      ])
      setCandidates(cRes.data.items || [])
      setJobs(jRes.data.items || [])
    } catch (e) {
      t(e.message, 'error')
    }
    setLoading(false)
  }

  useEffect(() => { loadData() }, [])

  // ── Recruitment ────────────────────────────────────────────────────────
  const [resume, setResume] = useState('')
  const [jd,     setJd]     = useState('')
  const [recRes, setRecRes] = useState(null)
  const [recLoading, setRecLoading] = useState(false)

  const runRec = async () => {
    if (!resume||!jd) return t('Paste both resume and JD','error')
    setRecLoading(true); setRecRes(null)
    try { setRecRes((await api.post('/agents/recruitment/analyze',{ resume_text:resume, job_description:jd })).data) }
    catch(e) { t(e.message,'error') }
    setRecLoading(false)
  }

  const handleSelectCandidateRec = (cid) => {
    const c = candidates.find(can => can.id === cid)
    if (!c) return
    setResume(c.resume_text || '')
    const j = jobs.find(job => job.id === c.job_id)
    if (j) setJd(`${j.title}\n${j.description || ''}\n${j.requirements || ''}`)
  }

  const handleResumeUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return t('Only PDF files are supported', 'error')
    }

    const formData = new FormData()
    formData.append('file', file)
    t('Extracting text from PDF...', 'success')

    try {
      const res = await api.post('/candidates/parse-resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      if (res.data.text) {
        setResume(res.data.text)
        t('Resume text extracted successfully!', 'success')
      }
    } catch (error) {
      t(error.response?.data?.detail || error.message || 'Failed to extract text from PDF', 'error')
    }
    // Clear input so same file can be uploaded again if needed
    e.target.value = null
  }

  // ── Interview ──────────────────────────────────────────────────────────
  const [iRole,     setIRole]     = useState('')
  const [iLevel,    setILevel]    = useState('Mid-Level')
  const [iQs,       setIQs]       = useState([])
  const [iAns,      setIAns]      = useState({})
  const [iRes,      setIRes]      = useState(null)
  const [iGenLoad,  setIGenLoad]  = useState(false)
  const [iEvalLoad, setIEvalLoad] = useState(false)

  const genQs = async () => {
    if (!iRole) return t('Enter a role to generate questions','error')
    setIGenLoad(true); setIQs([]); setIRes(null); setIAns({})
    try { setIQs((await api.post('/agents/interview/generate-questions',{role:iRole,level:iLevel})).data) }
    catch(e) { t(e.message,'error') }
    setIGenLoad(false)
  }

  const evalInt = async () => {
    setIEvalLoad(true); setIRes(null)
    try { 
      const res = await api.post('/agents/interview/evaluate',{role:iRole,level:iLevel,questions:iQs,answers:iAns})
      setIRes(res.data)
      
      // Auto-save interview score to candidate if one is selected
      const selectedCandidate = candidates.find(c => c.current_role === iRole || jobs.find(j => j.id === c.job_id)?.title === iRole);
      if (selectedCandidate && res.data.scores?.overall) {
        await api.patch(`/candidates/${selectedCandidate.id}`, { ai_interview_score: res.data.scores.overall })
        loadData()
      }
    }
    catch(e) { t(e.message,'error') }
    setIEvalLoad(false)
  }

  const handleSelectCandidateInt = (cid) => {
    const c = candidates.find(can => can.id === cid)
    if (!c) return
    const j = jobs.find(job => job.id === c.job_id)
    if (j) setIRole(j.title)
    else if (c.current_role) setIRole(c.current_role)
  }

  // ── Assessment ─────────────────────────────────────────────────────────
  const [aRole,     setARole]     = useState('')
  const [aType,     setAType]     = useState('Coding')
  const [aTest,     setATest]     = useState(null)
  const [aAns,      setAAns]      = useState({})
  const [aRes,      setARes]      = useState(null)
  const [aGenLoad,  setAGenLoad]  = useState(false)
  const [aGradeLoad,setAGradeLoad]= useState(false)

  const genAss = async () => {
    if (!aRole) return t('Enter a role to generate assessment','error')
    setAGenLoad(true); setATest(null); setARes(null); setAAns({})
    try { setATest((await api.post('/agents/assessment/generate',{role:aRole,assessment_type:aType})).data) }
    catch(e) { t(e.message,'error') }
    setAGenLoad(false)
  }

  const gradeAss = async () => {
    setAGradeLoad(true); setARes(null)
    try { 
      const res = await api.post('/agents/assessment/grade',{role:aRole,assessment_type:aType,questions:aTest.questions,answers:aAns})
      setARes(res.data)

      // Auto-save assessment score to candidate if one is selected
      const selectedCandidate = candidates.find(c => c.current_role === aRole || jobs.find(j => j.id === c.job_id)?.title === aRole);
      if (selectedCandidate && res.data.scores?.total) {
        await api.patch(`/candidates/${selectedCandidate.id}`, { ai_assessment_score: res.data.scores.total })
        loadData()
      }
    }
    catch(e) { t(e.message,'error') }
    setAGradeLoad(false)
  }

  const handleSelectCandidateAss = (cid) => {
    const c = candidates.find(can => can.id === cid)
    if (!c) return
    const j = jobs.find(job => job.id === c.job_id)
    if (j) setARole(j.title)
    else if (c.current_role) setARole(c.current_role)
  }

  // ── Hiring ─────────────────────────────────────────────────────────────
  const [hForm, setHForm] = useState({candidate_name:'',role:'',experience:'',resume_score:'',interview_score:'',assessment_score:'',hr_notes:''})
  const [hRes,  setHRes]  = useState(null)
  const [hLoad, setHLoad] = useState(false)
  const hf = (k, v) => setHForm(p=>({...p,[k]:v}))

  const runHiring = async () => {
    const { candidate_name:cn, role:r, experience:ex, resume_score:rs, interview_score:is, assessment_score:as } = hForm
    if (!cn||!r||!ex||!rs||!is||!as) return t('Fill all fields','error')
    setHLoad(true); setHRes(null)
    try { setHRes((await api.post('/agents/hiring/decide',{...hForm,resume_score:parseFloat(rs),interview_score:parseFloat(is),assessment_score:parseFloat(as)})).data) }
    catch(e) { t(e.message,'error') }
    setHLoad(false)
  }

  const handleSelectCandidateHiring = (cid) => {
    const c = candidates.find(can => can.id === cid)
    if (!c) return
    const j = jobs.find(job => job.id === c.job_id)
    setHForm({
      candidate_name: c.full_name,
      role: j?.title || c.current_role || '',
      experience: c.years_of_experience ? `${c.years_of_experience} years` : '',
      resume_score: c.ai_overall_score || '',
      interview_score: c.interview_score || c.ai_interview_score || '',
      assessment_score: c.ai_assessment_score || '',
      hr_notes: c.notes || ''
    })
  }

  const ResultBox = ({ data }) => (
    <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 mt-6 shadow-sm">
      <div className="text-xs font-bold text-slate-500 mb-3 flex items-center gap-2">🤖 Raw AI Output</div>
      <pre className="text-sm text-slate-600 whitespace-pre-wrap font-mono leading-relaxed max-h-60 overflow-y-auto">{data}</pre>
    </div>
  )

  return (
    <div className="flex gap-8">
      {/* Sidebar */}
      <div className="w-56 flex-shrink-0 space-y-3">
        {AGENTS.map(a => (
          <button key={a.id} onClick={()=>setActive(a.id)}
            className={`w-full text-left p-4 rounded-xl border transition-all ${active===a.id ? 'border-brand-200 bg-brand-50 text-brand-900 shadow-sm' : 'border-gray-200 bg-white text-slate-600 hover:text-gray-900 hover:bg-gray-50 hover:border-gray-300 shadow-sm'}`}>
            <div className="text-2xl mb-1.5">{a.icon}</div>
            <div className="text-sm font-semibold">{a.name}</div>
            <div className="text-xs mt-1 leading-relaxed opacity-80">{a.desc}</div>
            <div className="flex items-center gap-1.5 mt-3">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"/>
              <span className="text-xs text-emerald-600 font-semibold uppercase tracking-wider">Online</span>
            </div>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-5">

        {/* ── Recruitment Agent ── */}
        {active === 'recruitment' && (
          <div className="space-y-6 animate-fade-up">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">🎯 Recruitment Agent</h2>
                <p className="text-sm text-slate-500 mt-1">Paste resume + JD → AI scores candidate across 5 dimensions via Groq</p>
              </div>
              <div className="w-72">
                <Select 
                  label="Select Existing Candidate" 
                  onChange={handleSelectCandidateRec} 
                  options={[{value:'', label:'Choose a candidate...'}, ...candidates.filter(c => c.stage !== 'rejected').map(c => ({value:c.id, label:c.full_name}))]} 
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <Input label="Job Description" value={jd}     onChange={setJd}     rows={8} placeholder="Paste full job description..." />
              <div className="relative">
                <div className="absolute right-0 top-0 mt-[-2px]">
                  <label className="text-xs font-semibold px-2.5 py-1 text-slate-600 bg-gray-100 border border-gray-200 rounded-md cursor-pointer hover:bg-gray-200 transition-colors uppercase tracking-widest flex items-center gap-1.5">
                    Upload PDF
                    <input type="file" accept=".pdf" className="hidden" onChange={handleResumeUpload} />
                  </label>
                </div>
                <Input label="Candidate Resume" value={resume} onChange={setResume} rows={8} placeholder="Paste full resume text here — or click Upload PDF above..." />
              </div>
            </div>
            <button onClick={runRec} disabled={recLoading}
              className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold px-6 py-3 rounded-lg text-sm flex items-center gap-2 shadow-sm transition-colors">
              {recLoading ? <><Spinner size={16} color="#fff"/>Running...</> : '▶ Analyze Candidate'}
            </button>
            {recRes && (
              <div className="grid grid-cols-2 gap-6">
                <Card className="!p-5 bg-gray-50 border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Dimension Scores</div>
                  <div className="space-y-4">
                    <ScoreBar label="Technical Match"  value={recRes.scores?.technical||0} color="#10b981" />
                    <ScoreBar label="Experience Level" value={recRes.scores?.experience||0} color="#6366f1" />
                    <ScoreBar label="Education Fit"    value={recRes.scores?.education||0}  color="#f59e0b" />
                    <ScoreBar label="Soft Skills"      value={recRes.scores?.soft_skills||0} color="#8b5cf6" />
                    <ScoreBar label="Growth Potential" value={recRes.scores?.growth||0}      color="#0ea5e9" />
                  </div>
                </Card>
                <Card className="flex flex-col items-center justify-center text-center gap-4 !p-5 bg-white border-gray-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-widest">Overall Score</div>
                  <div className="text-7xl font-bold text-brand-600 tracking-tight">{Math.round(recRes.scores?.overall||0)}</div>
                  <div className="text-sm text-slate-400 font-medium">/100</div>
                  <div className="flex gap-2 flex-wrap justify-center mt-2">
                    <Badge label={recRes.recommendation||'N/A'} variant={recRes.recommendation?.includes('OFFER')?'success':recRes.recommendation==='REJECT'?'danger':'brand'} />
                    <Badge label={`Risk: ${recRes.risk_level||'N/A'}`} variant={recRes.risk_level==='low'?'success':recRes.risk_level==='medium'?'warning':'danger'} />
                  </div>
                </Card>
                <div className="col-span-2"><ResultBox data={recRes.raw_output}/></div>
              </div>
            )}
          </div>
        )}
        {/* ── Interview Agent ── */}
        {active === 'interview' && (
          <div className="space-y-6 animate-fade-up">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">🎥 Interview Agent</h2>
                <p className="text-sm text-slate-500 mt-1">Generate tailored questions, record answers, get full AI evaluation</p>
              </div>
              <div className="w-72">
                <Select 
                  label="Select Existing Candidate" 
                  onChange={handleSelectCandidateInt} 
                  options={[{value:'', label:'Choose a candidate...'}, ...candidates.filter(c => c.stage !== 'rejected').map(c => ({value:c.id, label:c.full_name}))]} 
                />
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-1"><Input label="Role" value={iRole} onChange={setIRole} placeholder="Senior Frontend Engineer" /></div>
              <div className="w-48"><Select label="Level" value={iLevel} onChange={setILevel} options={LEVELS.map(l=>({value:l,label:l}))} /></div>
              <div className="flex items-end">
                <button onClick={genQs} disabled={iGenLoad}
                  className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold px-6 py-3 rounded-lg text-sm flex items-center gap-2 shadow-sm transition-colors mb-[2px]">
                  {iGenLoad ? <><Spinner size={16} color="#fff"/>Generating...</> : 'Generate Questions'}
                </button>
              </div>
            </div>
            {iQs.length > 0 && (
              <div className="space-y-4">
                {iQs.map(q => (
                  <Card key={q.id} className="!p-5 bg-white border border-gray-200 shadow-sm transition-shadow hover:shadow-md">
                    <div className="flex items-center gap-3 mb-4">
                      <span className="w-8 h-8 bg-brand-50 text-brand-700 rounded-lg flex items-center justify-center text-sm font-bold border border-brand-100">Q{q.id}</span>
                      <Badge label={q.type} variant={q.type==='Technical'?'brand':q.type==='Behavioral'?'indigo':q.type==='Culture Fit'?'success':'amber'} />
                      {q.what_we_test && <span className="text-xs text-slate-500 font-medium ml-2">Tests: {q.what_we_test}</span>}
                    </div>
                    <p className="text-base font-medium text-gray-900 mb-4 leading-relaxed">{q.question}</p>
                    <textarea value={iAns[q.id]||''} onChange={e=>setIAns(p=>({...p,[q.id]:e.target.value}))}
                      placeholder="Candidate's answer..." rows={3}
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-sm text-gray-900 placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 resize-none transition-shadow" />
                  </Card>
                ))}
                <button onClick={evalInt} disabled={iEvalLoad}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold px-8 py-3 rounded-lg text-sm flex items-center gap-2 shadow-sm transition-colors">
                  {iEvalLoad ? <><Spinner size={16}/>Evaluating...</> : '📊 Evaluate Interview'}
                </button>
              </div>
            )}
            {iRes && (
              <div className="grid grid-cols-2 gap-6">
                <Card className="!p-5 bg-gray-50 border-gray-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Evaluation Scores</div>
                  <div className="space-y-4">
                    <ScoreBar label="Communication"   value={iRes.scores?.communication||0}   color="#10b981" />
                    <ScoreBar label="Technical Depth" value={iRes.scores?.technical_depth||0} color="#6366f1" />
                    <ScoreBar label="Problem Solving" value={iRes.scores?.problem_solving||0} color="#f59e0b" />
                    <ScoreBar label="Culture Fit"     value={iRes.scores?.culture_fit||0}     color="#8b5cf6" />
                  </div>
                </Card>
                <Card className="flex flex-col items-center justify-center text-center gap-4 !p-5 bg-white border-gray-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-widest">Overall Score</div>
                  <div className="text-7xl font-bold text-indigo-600 tracking-tight">{Math.round(iRes.scores?.overall||0)}</div>
                  <div className="text-sm text-slate-400 font-medium">/100</div>
                  <div className="flex gap-2 flex-wrap justify-center mt-2">
                    <Badge label={iRes.verdict||'N/A'} variant={iRes.verdict?.includes('HIRE')&&!iRes.verdict?.includes('NO')?'success':iRes.verdict?.includes('NO')?'danger':'warning'} />
                    <Badge label={`Confidence: ${iRes.confidence||'N/A'}`} variant={iRes.confidence==='HIGH'?'success':'warning'} />
                  </div>
                </Card>
                <div className="col-span-2"><ResultBox data={iRes.raw_output}/></div>
              </div>
            )}
          </div>
        )}

        {/* ── Assessment Agent ── */}
        {active === 'assessment' && (
          <div className="space-y-6 animate-fade-up">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">💻 Assessment Agent</h2>
                <p className="text-sm text-slate-500 mt-1">Generate skill tests and auto-grade answers with AI</p>
              </div>
              <div className="w-72">
                <Select 
                  label="Select Existing Candidate" 
                  onChange={handleSelectCandidateAss} 
                  options={[{value:'', label:'Choose a candidate...'}, ...candidates.filter(c => c.stage !== 'rejected').map(c => ({value:c.id, label:c.full_name}))]} 
                />
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-1"><Input label="Role" value={aRole} onChange={setARole} placeholder="Backend Engineer" /></div>
              <div className="w-56"><Select label="Test Type" value={aType} onChange={setAType} options={ATYPES.map(t=>({value:t,label:t}))} /></div>
              <div className="flex items-end">
                <button onClick={genAss} disabled={aGenLoad}
                  className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold px-6 py-3 rounded-lg text-sm flex items-center gap-2 shadow-sm transition-colors mb-[2px]">
                  {aGenLoad ? <><Spinner size={16} color="#fff"/>Generating...</> : 'Generate Assessment'}
                </button>
              </div>
            </div>
            {aTest && (
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-6 py-4 shadow-sm">
                  <div>
                    <div className="text-base font-bold text-gray-900">{aTest.title}</div>
                    <div className="text-sm text-slate-500 mt-1 font-medium">{aTest.duration} · {aType}</div>
                  </div>
                  <div className="flex gap-2"><Badge label="100 pts" variant="indigo"/><Badge label={aType} variant="brand"/></div>
                </div>
                {aTest.questions?.map(q => (
                  <Card key={q.id} className="!p-6 bg-white border border-gray-200 shadow-sm transition-shadow hover:shadow-md">
                    <div className="flex items-center gap-3 mb-4">
                      <span className="w-8 h-8 bg-indigo-50 text-indigo-700 rounded-lg flex items-center justify-center text-sm font-bold border border-indigo-100">Q{q.id}</span>
                      <Badge label={`${q.points} pts`} variant="indigo" />
                    </div>
                    <p className="text-base font-medium text-gray-900 mb-2 leading-relaxed">{q.question}</p>
                    {q.hint && <p className="text-sm text-emerald-600 bg-emerald-50 px-3 py-2 rounded-md mb-4 flex items-center gap-2"><span className="text-lg">💡</span> {q.hint}</p>}
                    <textarea value={aAns[q.id]||''} onChange={e=>setAAns(p=>({...p,[q.id]:e.target.value}))}
                      placeholder={aType==='Coding' ? '// Write your code here...' : 'Your answer...'}
                      rows={aType==='Coding' ? 6 : 4}
                      className="w-full bg-slate-50 border border-gray-200 rounded-lg px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 resize-none transition-shadow font-mono" />
                  </Card>
                ))}
                <button onClick={gradeAss} disabled={aGradeLoad}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold px-8 py-3 rounded-lg text-sm flex items-center gap-2 shadow-sm transition-colors">
                  {aGradeLoad ? <><Spinner size={16} color="#fff"/>Grading...</> : '📊 Submit & Auto-Grade'}
                </button>
              </div>
            )}
            {aRes && (
              <div className="grid grid-cols-2 gap-6">
                <Card className="!p-5 bg-gray-50 border-gray-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Question Scores</div>
                  <div className="space-y-4">
                    <ScoreBar label="Q1" value={Math.min(aRes.scores?.q1||0,100)}                   color="#6366f1" />
                    <ScoreBar label="Q2" value={Math.min(aRes.scores?.q2||0,100)}                   color="#6366f1" />
                    <ScoreBar label="Q3" value={Math.min(aRes.scores?.q3||0,100)}                   color="#6366f1" />
                    <ScoreBar label="Technical Accuracy" value={aRes.scores?.technical_accuracy||0} color="#10b981" />
                    <ScoreBar label="Code Quality"       value={aRes.scores?.code_quality||0}       color="#0ea5e9" />
                  </div>
                </Card>
                <Card className="flex flex-col items-center justify-center text-center gap-4 !p-5 bg-white border-gray-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-widest">Overall Score</div>
                  <div className="text-7xl font-bold text-indigo-600 tracking-tight">{Math.round(aRes.scores?.total||0)}</div>
                  <div className="text-sm text-slate-400 font-medium">/100 total</div>
                  <div className="flex gap-2 flex-wrap justify-center mt-2">
                    <Badge label={`Grade: ${aRes.grade||'N/A'}`} variant={aRes.grade==='A'?'success':aRes.grade==='B'?'brand':aRes.grade==='C'?'warning':'danger'} />
                    <Badge label={`Plagiarism: ${aRes.plagiarism_risk||'N/A'}`} variant={aRes.plagiarism_risk==='low'?'success':aRes.plagiarism_risk==='medium'?'warning':'danger'} />
                  </div>
                </Card>
                <div className="col-span-2"><ResultBox data={aRes.raw_output}/></div>
              </div>
            )}
          </div>
        )}

        {/* ── Hiring Decision ── */}
        {active === 'hiring' && (
          <div className="space-y-6 animate-fade-up">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">⚖️ Hiring Decision Agent</h2>
                <p className="text-sm text-slate-500 mt-1">Enter all agent scores → get final HIRE/REJECT + full offer package</p>
              </div>
              <div className="flex gap-4 items-center">
                <div className="w-72">
                   <Select 
                    label="Select Existing Candidate" 
                    onChange={handleSelectCandidateHiring} 
                    options={[{value:'', label:'Choose a candidate...'}, ...candidates.filter(c => c.stage !== 'rejected').map(c => ({value:c.id, label:c.full_name}))]} 
                  />
                </div>
              </div>
            </div>

            {/* Hiring Priority Overview */}
            <Card className="!p-0 overflow-hidden border-gray-200 shadow-sm">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-widest text-slate-600">Hiring Priority Overview</div>
                <div className="text-[10px] text-slate-500 font-semibold uppercase">Sorted by Composite Score</div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 bg-white">
                      <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Rank</th>
                      <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Candidate</th>
                      <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-widest text-slate-500 text-center">Resume</th>
                      <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-widest text-slate-500 text-center">Technical</th>
                      <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-widest text-slate-500 text-center">Interview</th>
                      <th className="px-6 py-4 text-[10px] font-semibold uppercase tracking-widest text-slate-500 text-center">Average</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[...candidates]
                      .filter(c => (c.ai_overall_score || 0) > 0 || (c.ai_assessment_score || 0) > 0 || (c.interview_score || c.ai_interview_score || 0) > 0)
                      .map(c => {
                        const rs = c.ai_overall_score || 0
                        const ts = c.ai_assessment_score || 0
                        const is = c.interview_score || c.ai_interview_score || 0
                        const comp = (rs + ts + is) / 3
                        return { ...c, rs, ts, is, comp }
                      })
                      .sort((a, b) => b.comp - a.comp)
                      .slice(0, 5)
                      .map((c, i) => (
                        <tr key={c.id} className="hover:bg-gray-50 bg-white transition-colors group cursor-pointer" onClick={() => handleSelectCandidateHiring(c.id)}>
                          <td className="px-6 py-4">
                            <div className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs ${i === 0 ? 'bg-brand-600 text-white shadow-sm' : 'bg-gray-100 text-slate-600 border border-gray-200'}`}>
                              {i + 1}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-gray-900 text-sm group-hover:text-brand-600 transition-colors">{c.full_name}</div>
                            <div className="text-xs text-slate-500 truncate max-w-[150px] mt-0.5">{jobs.find(j => j.id === c.job_id)?.title}</div>
                          </td>
                          <td className="px-6 py-4 text-center text-sm font-semibold text-gray-700">{Math.round(c.rs)}</td>
                          <td className="px-6 py-4 text-center text-sm font-semibold text-gray-700">{Math.round(c.ts)}</td>
                          <td className="px-6 py-4 text-center text-sm font-semibold text-gray-700">{Math.round(c.is)}</td>
                          <td className="px-6 py-4 text-center">
                            <div className="inline-block px-2.5 py-1 rounded-lg bg-brand-50 border border-brand-100 text-brand-700 font-bold text-xs shadow-sm">
                              {Math.round(c.comp)}%
                            </div>
                          </td>
                        </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="h-px bg-gray-200 my-6"></div>
            <div className="grid grid-cols-2 gap-6">
              <Input label="Candidate Name"    value={hForm.candidate_name}   onChange={v=>hf('candidate_name',v)}   required placeholder="Jane Smith" />
              <Input label="Applied Role"      value={hForm.role}             onChange={v=>hf('role',v)}             required placeholder="Senior Engineer" />
              <Input label="Years Experience"  value={hForm.experience}       onChange={v=>hf('experience',v)}       required placeholder="5 years" />
              <Card className="!p-5 bg-white border-gray-200 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Composite Preview</div>
                {['resume_score','interview_score','assessment_score'].map(k=>(
                  <div key={k} className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600 capitalize font-medium">{k.replace('_score','').replace('_',' ')}</span>
                    <span className="text-brand-600 font-bold">{hForm[k]||0}/100</span>
                  </div>
                ))}
                <div className="border-t border-gray-100 pt-3 mt-3 flex justify-between">
                  <span className="text-sm font-bold text-gray-900">Average</span>
                  <span className="text-lg font-bold text-brand-600 tracking-tight">
                    {Math.round(['resume_score','interview_score','assessment_score'].reduce((a,k)=>a+(parseFloat(hForm[k])||0),0)/3)}<span className="text-sm font-medium text-slate-400">/100</span>
                  </span>
                </div>
              </Card>
              <Input label="Recruitment Score (0-100)"  value={hForm.resume_score}     onChange={v=>hf('resume_score',v)}     required type="number" placeholder="85" />
              <Input label="Interview Score (0-100)"    value={hForm.interview_score}  onChange={v=>hf('interview_score',v)}  required type="number" placeholder="78" />
              <Input label="Assessment Score (0-100)"   value={hForm.assessment_score} onChange={v=>hf('assessment_score',v)} required type="number" placeholder="91" />
              <div className="col-span-2">
                <Input label="HR Notes (optional)" value={hForm.hr_notes} onChange={v=>hf('hr_notes',v)} rows={2} placeholder="Any additional context or red flags..." />
              </div>
            </div>
            <button onClick={runHiring} disabled={hLoad}
              className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold px-8 py-3 rounded-lg text-sm flex items-center gap-2 shadow-sm transition-colors">
              {hLoad ? <><Spinner size={16} color="#fff"/>Deciding...</> : '⚖️ Make Hiring Decision'}
            </button>
            {hRes && (
              <div className="space-y-6 mt-6">
                <div className={`bg-white rounded-2xl p-6 border flex items-center gap-6 flex-wrap shadow-sm ${hRes.decision?.includes('HIRE')&&!hRes.decision?.includes('NO')?'border-green-200 bg-green-50':hRes.decision==='HOLD'?'border-amber-200 bg-amber-50':'border-red-200 bg-red-50'}`}>
                  <div className={`text-4xl font-bold tracking-tight ${VERDICTCOLOR[hRes.decision]||'text-gray-900'}`}>{hRes.decision}</div>
                  <div className="flex gap-2 flex-wrap">
                    <Badge label={`Score: ${Math.round(hRes.final_score)}/100`} variant="brand" />
                    <Badge label={`Confidence: ${hRes.confidence}`} variant={hRes.confidence==='HIGH'?'success':'warning'} />
                    <Badge label={`Risk: ${hRes.risk_level}`} variant={hRes.risk_level==='low'?'success':hRes.risk_level==='medium'?'warning':'danger'} />
                  </div>
                </div>
                <ResultBox data={hRes.raw_output} />
              </div>
            )}
          </div>
        )}
      </div>

      <Toast msg={toast.msg} type={toast.type} onClose={()=>setToast({msg:'',type:'success'})} />
    </div>
  )
}
