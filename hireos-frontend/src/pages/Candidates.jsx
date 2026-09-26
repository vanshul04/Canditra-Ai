import { useState, useEffect, useCallback, useRef } from 'react'
import api from '../api/client'
import { Link } from 'react-router-dom'
import { Card, Badge, Avatar, SectionHeader, Modal, Input, Select, Spinner, EmptyState, Toast } from '../components/ui'
import CandidateComparisonModal from '../components/CandidateComparisonModal'

const STAGE_TABS = ['all', 'applied', 'assessment', 'interview', 'offer', 'hired', 'rejected']
const STAGE_VAR = { applied: 'slate', assessment: 'amber', interview: 'brand', offer: 'success', hired: 'success', rejected: 'danger' }
const RISK_VAR = { low: 'success', medium: 'warning', high: 'danger' }
const STAGE_ORDER = ['applied', 'assessment', 'interview', 'offer', 'hired']
const PORTAL_STATUS_CONFIG = {
  none:       { icon: '—', color: '#64748b', label: 'Portal: Not Activated' },
  test:       { icon: '📝', color: '#f59e0b', label: 'Portal: Assessment Stage' },
  interview:  { icon: '🎙️', color: '#6366f1', label: 'Portal: Interview Stage' },
  completed:  { icon: '✅', color: '#10b981', label: 'Portal: Completed' },
}

// ─── Bulk Upload Modal ────────────────────────────────────────────────────────
function BulkUploadModal({ jobs, onClose, onSuccess, setToast }) {
  const [jobId, setJobId] = useState('')
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState(null)
  const [showGuide, setShowGuide] = useState(false)
  const fileRef = useRef()

  const downloadTemplate = async () => {
    try {
      const res = await api.get('/candidates/forms-template', { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', 'google_forms_candidate_template.xlsx')
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (e) {
      setToast({ msg: 'Failed to download template', type: 'error' })
    }
  }

  const handleUpload = async () => {
    if (!jobId) return setToast({ msg: 'Please select a job position', type: 'error' })
    if (!file) return setToast({ msg: 'Please select an Excel file', type: 'error' })
    setUploading(true)
    setResult(null)
    try {
      const formData = new FormData()
      formData.append('job_id', jobId)
      formData.append('file', file)
      const res = await api.post('/candidates/bulk-upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setResult(res.data)
      if (res.data.created > 0) onSuccess()
    } catch (e) {
      setToast({ msg: e.response?.data?.detail || e.message || 'Upload failed', type: 'error' })
    }
    setUploading(false)
  }

  return (
    <Modal title="⬆ Bulk Candidate Upload — Google Forms" onClose={onClose} wide>
      <div className="space-y-5">

        {/* Step 1: Download template */}
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 font-bold text-sm flex items-center justify-center flex-shrink-0">1</div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 text-sm mb-1">Download the Google Forms Template</h3>
              <p className="text-sm text-slate-500 mb-3 leading-relaxed">
                Download our pre-built template, then use those column names when creating your Google Form.
                Google Forms will export responses in the same format.
              </p>
              <button onClick={downloadTemplate}
                className="flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg bg-white text-brand-600 hover:bg-brand-50 transition-colors border border-gray-200 shadow-sm">
                📥 Download Google Forms Template (.xlsx)
              </button>
            </div>
          </div>
        </div>

        {/* Step 2: Setup guide */}
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 font-bold text-sm flex items-center justify-center flex-shrink-0">2</div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 text-sm mb-1">Set Up Your Google Form</h3>
                <button onClick={() => setShowGuide(g => !g)}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 hover:bg-brand-100 px-2.5 py-1.5 rounded-lg transition-colors">
                  {showGuide ? 'Hide' : 'Show'} Guide
                </button>
              </div>
              <p className="text-sm text-slate-500">Create a Google Form with these exact question titles to match our import format.</p>

              {showGuide && (
                <div className="mt-4 space-y-3">
                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <h4 className="text-xs font-bold text-slate-600 uppercase tracking-widest mb-3">Required Google Form Questions</h4>
                    <div className="space-y-2">
                      {[
                        { label: 'Full Name', type: 'Short answer', required: true },
                        { label: 'Email Address', type: 'Short answer', required: true },
                        { label: 'Phone Number', type: 'Short answer', required: false },
                        { label: 'Current Company', type: 'Short answer', required: false },
                        { label: 'Current Role / Title', type: 'Short answer', required: false },
                        { label: 'Years of Experience', type: 'Short answer / Number', required: false },
                        { label: 'Skills (comma separated)', type: 'Paragraph', required: false },
                        { label: 'LinkedIn URL', type: 'Short answer', required: false },
                        { label: 'Location', type: 'Short answer', required: false },
                        { label: 'Resume Text / Cover Letter', type: 'Paragraph', required: false },
                      ].map(q => (
                        <div key={q.label} className="flex items-center gap-3 text-sm">
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${q.required ? 'bg-red-500' : 'bg-slate-300'}`} />
                          <span className="text-gray-900 font-medium w-52 flex-shrink-0">{q.label}</span>
                          <span className="text-slate-500">{q.type}</span>
                          {q.required && <span className="text-red-500 text-[10px] font-bold uppercase">Required</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <p className="text-sm text-amber-800 leading-relaxed">
                      <span className="font-semibold">💡 Tip:</span> After collecting responses, go to the Responses tab in Google Forms → click the Google Sheets icon to open the linked spreadsheet → File → Download → Microsoft Excel (.xlsx)
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 3: Upload */}
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
          <div className="flex items-start gap-4">
            <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 font-bold text-sm flex items-center justify-center flex-shrink-0">3</div>
            <div className="flex-1 space-y-4">
              <div>
                <h3 className="font-semibold text-gray-900 text-sm mb-1">Upload the Excel Export</h3>
                <p className="text-sm text-slate-500">Select the job position and upload the downloaded Excel file from Google Sheets.</p>
              </div>

              <Select
                label="Job Position *"
                value={jobId}
                onChange={v => setJobId(v)}
                options={[{ value: '', label: 'Select job for all candidates...' }, ...jobs.map(j => ({ value: j.id, label: `${j.title}${j.status !== 'open' ? ` (${j.status})` : ''}` }))]}
              />

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Excel File (.xlsx)</label>
                <div
                  onClick={() => fileRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 hover:border-brand-400 bg-white hover:bg-brand-50 rounded-lg p-6 cursor-pointer transition-all text-center group">
                  {file ? (
                    <div className="space-y-1">
                      <div className="text-2xl">📊</div>
                      <div className="text-sm font-semibold text-gray-900">{file.name}</div>
                      <div className="text-sm text-slate-500">{(file.size / 1024).toFixed(1)} KB — click to change</div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-2xl group-hover:scale-110 transition-transform">📂</div>
                      <div className="text-sm font-semibold text-slate-700">Click to select Excel file</div>
                      <div className="text-sm text-slate-500">Supports .xlsx (Google Sheets export)</div>
                    </div>
                  )}
                  <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden"
                    onChange={e => { setFile(e.target.files[0] || null); setResult(null) }} />
                </div>
              </div>

              <button onClick={handleUpload} disabled={uploading || !file || !jobId}
                className="w-full bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg text-sm flex items-center justify-center gap-2 transition-colors shadow-sm">
                {uploading ? <><Spinner size={16} color="#fff" /> Importing Candidates...</> : '⬆ Import All Candidates'}
              </button>
            </div>
          </div>
        </div>

        {/* Result banner */}
        {result && (
          <div className={`rounded-xl p-5 border ${result.created > 0 ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'}`}>
            <div className="flex items-center gap-3 mb-3">
              <span className="text-2xl">{result.created > 0 ? '✅' : '⚠️'}</span>
              <div>
                <div className="font-semibold text-gray-900 text-sm">Import Complete</div>
                <div className="text-sm text-slate-600 mt-0.5">
                  <span className="text-green-700 font-medium">{result.created} candidate{result.created !== 1 ? 's' : ''} added</span>
                  {result.skipped > 0 && <span className="ml-2 text-amber-600 font-medium">{result.skipped} skipped (duplicates)</span>}
                </div>
              </div>
            </div>
            {result.errors?.length > 0 && (
              <div className="mt-3 bg-white border border-gray-200 rounded-lg p-3 max-h-32 overflow-y-auto">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Details</div>
                {result.errors.map((err, i) => (
                  <div key={i} className="text-sm text-slate-600 py-0.5">• {err}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}

// ─── Main Candidates Page ─────────────────────────────────────────────────────
export default function Candidates() {
  const [candidates, setCandidates] = useState([])
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [modal, setModal] = useState(false)
  const [bulkModal, setBulkModal] = useState(false)
  const [viewCandidate, setViewCandidate] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [scoring, setScoring] = useState(null)
  const [toast, setToast] = useState({ msg: '', type: 'success' })
  const [form, setForm] = useState({ job_id: '', full_name: '', email: '', phone: '', years_of_experience: '', current_company: '', current_role: '', resume_text: '', resume_url: '', skills: '' })
  const [stageAction, setStageAction] = useState(null)  // {loading, result, type} for portal stage modal
  const [stageModal, setStageModal] = useState(null)    // candidate object
  const [viewMode, setViewMode] = useState('grid')      // 'grid' or 'list'
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [compareModalOpen, setCompareModalOpen] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [leaderboardMode, setLeaderboardMode] = useState(false)
  const [filterConfig, setFilterConfig] = useState({
    jobId: '',
    minAssessmentScore: 0,
    minInterviewScore: 0,
    minResumeScore: 0,
    status: 'all'
  })

  const load = useCallback(() => {
    setLoading(true)
    Promise.all([api.get('/candidates/?size=200'), api.get('/jobs/?size=100')])
      .then(([c, j]) => { setCandidates(c.data.items || []); setJobs(j.data.items || []) })
      .catch(e => setToast({ msg: e.message, type: 'error' }))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const toggleSelect = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id])
  }

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) setSelectedIds([])
    else setSelectedIds(filtered.map(c => c.id))
  }

  const handleBulkAction = async (type) => {
    const endpoint = type === 'test' ? '/portal/candidates/bulk/move-to-test' : '/portal/candidates/bulk/move-to-interview'
    setToast({ msg: `Sending bulk ${type} invites...`, type: 'success' })
    try {
      await api.post(endpoint, { candidate_ids: selectedIds })
      setToast({ msg: `Successfully queued ${selectedIds.length} bulk invites!`, type: 'success' })
      setSelectedIds([])
      load()
    } catch (e) {
      setToast({ msg: e.response?.data?.detail || e.message || 'Bulk action failed', type: 'error' })
    }
  }

  const filtered = (filterConfig.status === 'all' 
    ? candidates.filter(c => c.stage !== 'rejected') 
    : candidates.filter(c => c.stage === filterConfig.status)
  ).filter(c => {
    if (filterConfig.jobId && c.job_id !== filterConfig.jobId) return false
    if (filterConfig.minAssessmentScore > 0 && (c.ai_assessment_score || 0) < filterConfig.minAssessmentScore) return false
    if (filterConfig.minInterviewScore > 0 && (c.ai_interview_score || 0) < filterConfig.minInterviewScore) return false
    if (filterConfig.minResumeScore > 0 && (c.ai_overall_score || 0) < filterConfig.minResumeScore) return false
    
    if (!searchTerm) return true
    const s = searchTerm.toLowerCase()
    return (
      c.full_name?.toLowerCase().includes(s) ||
      c.email?.toLowerCase().includes(s) ||
      c.current_role?.toLowerCase().includes(s) ||
      c.skills?.some(sk => sk.toLowerCase().includes(s))
    )
  })
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const submit = async () => {
    if (!form.job_id || !form.full_name || !form.email) return setToast({ msg: 'Fill required fields', type: 'error' })
    setSaving(true)
    try {
      await api.post('/candidates/', { ...form, years_of_experience: form.years_of_experience ? parseFloat(form.years_of_experience) : null, skills: form.skills.split(',').map(s => s.trim()).filter(Boolean) })
      setToast({ msg: 'Candidate added!', type: 'success' }); setModal(false); load()
    } catch (e) { setToast({ msg: e.message, type: 'error' }) }
    setSaving(false)
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return setToast({ msg: 'Only PDF files are supported', type: 'error' })
    }

    const formData = new FormData()
    formData.append('file', file)
    setToast({ msg: 'Extracting text from PDF...', type: 'success' })

    try {
      const res = await api.post('/candidates/parse-resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      if (res.data.text) {
        f('resume_text', res.data.text)
        if (res.data.resume_url) {
          f('resume_url', res.data.resume_url)
        }
        setToast({ msg: 'Resume text extracted successfully!', type: 'success' })
      }
    } catch (error) {
      setToast({ msg: error.response?.data?.detail || error.message || 'Failed to extract text from PDF', type: 'error' })
    }
    e.target.value = null
  }

  const handleUpdateResume = async (e, candidateId) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return setToast({ msg: 'Only PDF files are supported', type: 'error' })
    }

    const formData = new FormData()
    formData.append('file', file)
    setToast({ msg: 'Uploading and extracting...', type: 'success' })

    try {
      const res = await api.post('/candidates/parse-resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      if (res.data.text) {
        let updateData = { resume_text: res.data.text }
        if (res.data.resume_url) updateData.resume_url = res.data.resume_url

        const patched = await api.patch(`/candidates/${candidateId}`, updateData)
        setViewCandidate(patched.data || patched)
        load()
        setToast({ msg: 'Resume updated successfully!', type: 'success' })
      }
    } catch (error) {
      setToast({ msg: error.response?.data?.detail || error.message || 'Failed to update resume', type: 'error' })
    }
    e.target.value = null
  }

  const handleEditSave = async () => {
    setSaving(true)
    try {
      const payload = {
        ...editForm,
        years_of_experience: (editForm.years_of_experience && !isNaN(parseFloat(editForm.years_of_experience)))
          ? parseFloat(editForm.years_of_experience)
          : null,
        skills: typeof editForm.skills === 'string'
          ? editForm.skills.split(',').map(s => s.trim()).filter(Boolean)
          : editForm.skills
      }
      const res = await api.patch(`/candidates/${viewCandidate.id}`, payload)
      const updated = res.data || res
      setViewCandidate(updated)
      setEditMode(false)
      load()
      setToast({ msg: 'Candidate updated successfully!', type: 'success' })
    } catch (e) {
      console.error('Update Error:', e)
      setToast({ msg: e.response?.data?.detail || e.message || 'Failed to update candidate', type: 'error' })
    }
    setSaving(false)
  }

  const openView = (c) => {
    setViewCandidate(c)
    setEditMode(false)
    setEditForm({
      full_name: c.full_name || '',
      email: c.email || '',
      phone: c.phone || '',
      job_id: c.job_id || '',
      current_role: c.current_role || '',
      current_company: c.current_company || '',
      years_of_experience: c.years_of_experience || '',
      skills: c.skills ? c.skills.join(', ') : '',
      notes: c.notes || ''
    })
  }

  const aiScore = async (c) => {
    const job = jobs.find(j => j.id === c.job_id)
    if (!job || !c.resume_text) return setToast({ msg: 'Candidate needs a resume + linked job', type: 'error' })
    setScoring(c.id)
    try {
      const r = await api.post('/agents/recruitment/analyze', {
        resume_text: c.resume_text,
        job_description: `${job.title}\n${job.description || ''}\n${job.requirements || ''}`
      })
      await api.patch(`/candidates/${c.id}`, {
        notes: `Resume Score: ${r.data.scores?.overall}/100 | ${r.data.recommendation}`,
        ai_overall_score: r.data.scores?.overall,
        ai_risk_level: r.data.risk_level,
        ai_report: r.data
      })
      setToast({ msg: `Scored ${c.full_name}: ${r.data.scores?.overall}/100 (Resume Score)`, type: 'success' })
      load()
      if (viewCandidate && viewCandidate.id === c.id) {
        setViewCandidate(prev => ({ ...prev, ai_overall_score: r.data.scores?.overall, ai_risk_level: r.data.risk_level, ai_report: r.data, notes: `Resume Score: ${r.data.scores?.overall}/100 | ${r.data.recommendation}` }))
      }
    } catch (e) {
      console.error(e)
      setToast({ msg: e.response?.data?.detail || e.message || 'Error running AI analysis', type: 'error' })
    }
    setScoring(null)
  }

  const advance = async (c) => {
    const idx = STAGE_ORDER.indexOf(c.stage)
    if (idx !== -1 && idx < STAGE_ORDER.length - 1) {
      try { await api.patch(`/candidates/${c.id}`, { stage: STAGE_ORDER[idx + 1] }); setToast({ msg: 'Advanced!', type: 'success' }); load() }
      catch (e) { setToast({ msg: e.message, type: 'error' }) }
    }
  }

  const changeStage = async (c, newStage) => {
    try { await api.patch(`/candidates/${c.id}`, { stage: newStage }); setToast({ msg: `Moved to ${newStage}`, type: 'success' }); load() }
    catch (e) { setToast({ msg: e.message, type: 'error' }) }
  }

  const deleteCandidate = async (id) => {
    if (!confirm('Are you sure you want to delete this candidate?')) return
    try {
      await api.delete(`/candidates/${id}`)
      setToast({ msg: 'Candidate deleted', type: 'success' })
      setViewCandidate(null)
      load()
    } catch (e) { setToast({ msg: e.message, type: 'error' }) }
  }

  const reject = async (c) => {
    try { await api.patch(`/candidates/${c.id}`, { stage: 'rejected' }); setToast({ msg: 'Rejected', type: 'success' }); load() }
    catch (e) { setToast({ msg: e.message, type: 'error' }) }
  }

  const moveToPortalStage = async (candidate, stageType) => {
    setStageModal(candidate)
    setStageAction({ loading: true, result: null, type: stageType })
    try {
      // 1. Perform move to portal stage (Backend now updates c.stage as well)
      const endpoint = stageType === 'test' ? `/candidates/${candidate.id}/move-to-test` : `/candidates/${candidate.id}/move-to-interview`
      const res = await api.post(endpoint)
      
      setStageAction({ loading: false, result: res.data, type: stageType })
      setToast({ msg: res.data.message || `Moved to ${stageType === 'test' ? 'assessment' : 'interview'} stage!`, type: 'success' })
      load()
    } catch (e) {
      setStageAction({ loading: false, result: null, type: stageType })
      setToast({ msg: e.response?.data?.detail || e.message || 'Failed to move stage', type: 'error' })
      setStageModal(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Candidates</h1>
          <p className="text-slate-500 text-sm mt-1">{candidates.length} total</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {selectedIds.length >= 2 && (
            <button onClick={() => setCompareModalOpen(true)}
              className="flex items-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-sm animate-pulse">
              <span>📊</span> Compare Selected ({selectedIds.length})
            </button>
          )}
          <button onClick={() => setBulkModal(true)}
            className="flex items-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-lg bg-white border border-gray-300 text-slate-700 hover:bg-gray-50 transition-all shadow-sm">
            <span>📊</span> Bulk Upload
          </button>
          <button onClick={() => setModal(true)}
            className="flex items-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white transition-colors shadow-sm">
            <span>+</span> Add Candidate
          </button>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-40 animate-fade-up">
          <div className="bg-white border border-gray-200 shadow-xl rounded-full px-6 py-3 flex items-center gap-6">
            <div className="flex items-center gap-3 pr-6 border-r border-gray-200">
              <div className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-xs">
                {selectedIds.length}
              </div>
              <div className="text-gray-900 font-semibold text-sm">Selected</div>
            </div>
            
            <div className="flex items-center gap-2">
              <button onClick={() => handleBulkAction('test')}
                className="flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition-all border border-amber-200 shadow-sm">
                📝 Bulk Assessment
              </button>
              <button onClick={() => handleBulkAction('interview')}
                className="flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-all border border-indigo-200 shadow-sm">
                🎙 Bulk Interview
              </button>
              <button onClick={() => setSelectedIds([])}
                className="text-sm font-medium text-slate-500 hover:text-gray-900 px-3 py-2 transition-colors ml-2">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-lg border transition-all ${showFilters ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-700 border-gray-300 hover:bg-gray-50'}`}>
            <span>🔍</span> {showFilters ? 'Hide Filters' : 'Advanced Filters'}
          </button>
          <button onClick={() => setLeaderboardMode(!leaderboardMode)}
            className={`flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-lg border transition-all ${leaderboardMode ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-700 border-gray-300 hover:bg-gray-50'}`}>
            <span>🏆</span> {leaderboardMode ? 'Exit Leaderboard' : 'View All Scores'}
          </button>
          
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
            <input 
              type="text" 
              placeholder="Search name, email, role..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-white border border-gray-300 rounded-lg pl-9 pr-8 py-2 text-sm text-gray-900 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 w-64 transition-all"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-gray-700 text-sm"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
          <button 
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-md transition-all ${viewMode === 'grid' ? 'bg-white text-gray-900 shadow-sm' : 'text-slate-500 hover:text-gray-700'}`}
            title="Grid View"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
          </button>
          <button 
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded-md transition-all ${viewMode === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-slate-500 hover:text-gray-700'}`}
            title="List View"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="bg-white border border-gray-200 shadow-sm rounded-xl p-6 animate-fade-down">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-widest mb-2">Job Position</label>
              <select 
                value={filterConfig.jobId} 
                onChange={e => setFilterConfig(p => ({ ...p, jobId: e.target.value }))}
                className="w-full bg-white border border-gray-200 rounded-lg px-4 py-2 text-sm text-gray-900 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              >
                <option value="">All Positions</option>
                {jobs.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-widest mb-2">Candidate Status</label>
              <div className="flex flex-wrap gap-2">
                {STAGE_TABS.map(s => (
                  <button key={s} onClick={() => setFilterConfig(p => ({ ...p, status: s }))}
                    className={`text-xs font-medium px-3 py-1.5 rounded-lg capitalize transition-all border ${filterConfig.status === s ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-gray-200 hover:bg-gray-50'}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-widest">Min. Resume Score</label>
                  <span className="text-sm font-bold text-brand-600">{filterConfig.minResumeScore}%</span>
                </div>
                <input type="range" min="0" max="100" value={filterConfig.minResumeScore} onChange={e => setFilterConfig(p => ({ ...p, minResumeScore: parseInt(e.target.value) }))}
                  className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-brand-500" />
              </div>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-widest">Min. Assessment</label>
                  <span className="text-sm font-bold text-amber-600">{filterConfig.minAssessmentScore}%</span>
                </div>
                <input type="range" min="0" max="100" value={filterConfig.minAssessmentScore} onChange={e => setFilterConfig(p => ({ ...p, minAssessmentScore: parseInt(e.target.value) }))}
                  className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-amber-500" />
              </div>
            </div>
            <div className="flex items-end">
              <button onClick={() => setFilterConfig({ jobId: '', minAssessmentScore: 0, minInterviewScore: 0, minResumeScore: 0, status: 'all' })}
                className="text-xs font-semibold uppercase text-slate-500 hover:text-gray-900 transition-colors">
                Reset All Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {leaderboardMode ? (
        <div className="bg-white rounded-lg overflow-hidden border border-gray-200 shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Rank</th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Candidate</th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500 text-center">Resume Score</th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500 text-center">Technical</th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500 text-center">Interview</th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {[...filtered].sort((a,b) => (b.ai_overall_score || 0) - (a.ai_overall_score || 0)).map((c, i) => {
                const ai = Math.round(c.ai_overall_score || 0)
                const tech = Math.round(c.ai_assessment_score || 0)
                const int = Math.round(c.interview_score || 0)
                const aiColor = ai > 80 ? 'text-green-600' : ai > 50 ? 'text-amber-600' : 'text-slate-400'
                const techColor = tech > 80 ? 'text-green-600' : tech > 50 ? 'text-amber-600' : 'text-slate-400'
                const intColor = int > 80 ? 'text-green-600' : int > 50 ? 'text-amber-600' : 'text-slate-400'
                
                return (
                  <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${i === 0 ? 'bg-amber-100 text-amber-700' : i === 1 ? 'bg-slate-200 text-slate-700' : i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-slate-500'}`}>
                        {i + 1}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-gray-900 text-sm">{c.full_name}</div>
                      <div className="text-xs text-slate-500">{jobs.find(j => j.id === c.job_id)?.title}</div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className={`text-lg font-bold ${aiColor}`}>{ai || '—'}%</div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className={`text-lg font-bold ${techColor}`}>{tech || '—'}%</div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className={`text-lg font-bold ${intColor}`}>{int || '—'}%</div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => openView(c)} className="text-xs font-semibold uppercase text-brand-600 hover:text-brand-800 transition-colors">Profile</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : loading ? <div className="flex justify-center py-16"><Spinner size={32} /></div>
        : filtered.length === 0 ? <EmptyState icon="🎯" title="No candidates here" sub="Add candidates or change the filter" action="+ Add Candidate" onAction={() => setModal(true)} />
          : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filtered.map((c, i) => {
                const initials = c.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)
                return (
                  <Card key={c.id} className={`!p-5 transition-all relative border border-gray-200 shadow-sm hover:shadow-md bg-white ${selectedIds.includes(c.id) ? 'ring-2 ring-brand-500 bg-brand-50/30' : ''}`}>
                    <div className="absolute top-4 right-4 z-10">
                      <input 
                        type="checkbox" 
                        checked={selectedIds.includes(c.id)}
                        onChange={() => toggleSelect(c.id)}
                        className="w-4 h-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                      />
                    </div>
                    <div className="cursor-pointer" onClick={() => openView(c)}>
                      <div className="flex items-start gap-4 mb-4">
                        <Avatar initials={initials} index={i} size="lg" />
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 text-base truncate hover:text-brand-600 transition-colors">{c.full_name}</div>
                          <div className="text-sm text-slate-500 truncate mt-0.5">{c.current_role || 'No current role'}</div>
                          {c.years_of_experience && <div className="text-xs text-slate-400 mt-1">{c.years_of_experience}y exp</div>}
                        </div>
                        {c.ai_overall_score > 0 && (
                          <div className="text-right flex-shrink-0">
                            <div className="text-2xl font-bold text-brand-600">{Math.round(c.ai_overall_score)}</div>
                            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Resume</div>
                          </div>
                        )}
                      </div>

                      {c.skills?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-4">
                          {c.skills.slice(0, 3).map(s => (
                            <span key={s} className="text-xs bg-gray-100 border border-gray-200 text-slate-600 px-2.5 py-1 rounded-md font-medium">{s}</span>
                          ))}
                        </div>
                      )}

                      {c.notes && <p className="text-sm text-slate-600 bg-gray-50 rounded-lg px-3 py-2.5 mb-4 line-clamp-2 border border-gray-100">{c.notes}</p>}

                      <div className="flex items-center gap-2 mb-4">
                        <Badge label={c.stage} variant={STAGE_VAR[c.stage] || 'slate'} />
                        {c.ai_risk_level && <Badge label={`Risk: ${c.ai_risk_level}`} variant={RISK_VAR[c.ai_risk_level] || 'slate'} />}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-4 border-t border-gray-100">
                      <button onClick={() => aiScore(c)} disabled={scoring === c.id} title="Resume Scoring"
                        className="text-xs font-semibold py-2 rounded-lg bg-brand-50 text-brand-600 hover:bg-brand-100 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 border border-brand-100">
                        {scoring === c.id ? <Spinner size={12} /> : '🤖'} Score
                      </button>
                      <button onClick={() => advance(c)} disabled={c.stage === 'rejected' || STAGE_ORDER.indexOf(c.stage) === -1 || STAGE_ORDER.indexOf(c.stage) >= STAGE_ORDER.length - 1} title="Move Next"
                        className="text-xs font-semibold py-2 rounded-lg bg-white border border-gray-200 text-slate-600 hover:bg-gray-50 transition-colors disabled:opacity-50">
                        Next →
                      </button>
                      <button onClick={() => reject(c)} disabled={c.stage === 'rejected' || c.stage === 'hired'} title="Reject"
                        className="text-xs font-semibold py-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors disabled:opacity-50 border border-red-100">
                        Reject
                      </button>
                    </div>
                    {/* Portal stage quick actions */}
                  {c.stage !== 'rejected' && (
                    <div className="grid grid-cols-2 gap-2 pt-2">
                      <button onClick={(e) => { e.stopPropagation(); moveToPortalStage(c, 'test') }}
                        className="text-[11px] font-semibold py-2 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors border border-amber-100">
                        📝 → Assessment
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); moveToPortalStage(c, 'interview') }}
                        className="text-[11px] font-semibold py-2 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors border border-indigo-100">
                        🎙 → Interview
                      </button>
                    </div>
                  )}
                  </Card>
                )
              })}
            </div>
          ) : (
            <div className="bg-white rounded-xl overflow-hidden border border-gray-200 shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-6 py-4 w-10">
                      <input 
                        type="checkbox" 
                        checked={selectedIds.length > 0 && selectedIds.length === filtered.length}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                      />
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Candidate</th>
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Status & Resume Score</th>
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Recent Skills</th>
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-500 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((c, i) => {
                    const initials = c.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)
                    return (
                      <tr key={c.id} className={`hover:bg-gray-50 transition-colors group ${selectedIds.includes(c.id) ? 'bg-brand-50' : ''}`}>
                        <td className="px-6 py-4">
                          <input 
                            type="checkbox" 
                            checked={selectedIds.includes(c.id)}
                            onChange={() => toggleSelect(c.id)}
                            className="w-4 h-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                          />
                        </td>
                        <td className="px-6 py-4 cursor-pointer" onClick={() => openView(c)}>
                          <div className="flex items-center gap-3">
                            <Avatar initials={initials} index={i} size="sm" />
                            <div>
                              <div className="font-semibold text-gray-900 text-sm group-hover:text-brand-600 transition-colors">{c.full_name}</div>
                              <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                                <span>{c.email}</span>
                                {c.years_of_experience && <span>• {c.years_of_experience}y exp</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <Badge label={c.stage} variant={STAGE_VAR[c.stage] || 'slate'} />
                            {c.ai_overall_score > 0 && (
                              <div className="flex items-center gap-1.5 bg-brand-50 text-brand-700 px-2 py-1 rounded-md border border-brand-100">
                                <span className="text-[10px] font-semibold tracking-wide uppercase">Resume</span>
                                <span className="text-xs font-bold">{Math.round(c.ai_overall_score)}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            {c.skills?.slice(0, 3).map(s => (
                              <span key={s} className="text-xs bg-gray-100 border border-gray-200 text-slate-600 px-2 py-0.5 rounded-md font-medium">{s}</span>
                            ))}
                            {c.skills?.length > 3 && <span className="text-xs text-slate-500 font-semibold">+{c.skills.length - 3}</span>}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => aiScore(c)} disabled={scoring === c.id} title="Resume Scoring"
                              className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 hover:bg-brand-100 transition-colors flex items-center justify-center disabled:opacity-50 border border-brand-100">
                              {scoring === c.id ? <Spinner size={10} /> : '🤖'}
                            </button>
                            <button onClick={() => advance(c)} disabled={c.stage === 'rejected' || STAGE_ORDER.indexOf(c.stage) === -1 || STAGE_ORDER.indexOf(c.stage) >= STAGE_ORDER.length - 1} title="Next Stage"
                              className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-slate-500 hover:text-brand-600 hover:bg-gray-50 transition-colors flex items-center justify-center disabled:opacity-30">
                              →
                            </button>
                            <div className="w-px h-4 bg-gray-200 mx-1"></div>
                            <button onClick={() => moveToPortalStage(c, 'test')} title="Assessment"
                              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors border border-amber-100">
                              Assessment
                            </button>
                            <button onClick={() => moveToPortalStage(c, 'interview')} title="Interview"
                              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors border border-indigo-100">
                              Interview
                            </button>
                            <button onClick={() => reject(c)} disabled={c.stage === 'rejected' || c.stage === 'hired'} title="Reject"
                              className="w-8 h-8 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors flex items-center justify-center disabled:opacity-30 border border-red-100">
                              ✕
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

      {modal && (
        <Modal title="Add Candidate" onClose={() => setModal(false)} wide>
          <div className="space-y-4">
            <Select label="Job Position" value={form.job_id} onChange={v => f('job_id', v)} required
              options={[{ value: '', label: 'Select a job...' }, ...jobs.filter(j => j.status === 'open').map(j => ({ value: j.id, label: j.title }))]} />
            <div className="grid grid-cols-2 gap-4">
              <Input label="Full Name" value={form.full_name} onChange={v => f('full_name', v)} required placeholder="Jane Smith" />
              <Input label="Email" value={form.email} onChange={v => f('email', v)} required type="email" placeholder="jane@example.com" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Phone" value={form.phone} onChange={v => f('phone', v)} placeholder="+91 99999 00000" />
              <Input label="Years Experience" value={form.years_of_experience} onChange={v => f('years_of_experience', v)} type="number" placeholder="5" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Current Company" value={form.current_company} onChange={v => f('current_company', v)} placeholder="Acme Corp" />
              <Input label="Current Role" value={form.current_role} onChange={v => f('current_role', v)} placeholder="Engineer" />
            </div>
            <Input label="Skills (comma separated)" value={form.skills} onChange={v => f('skills', v)} placeholder="React, Python, AWS" />
            <div className="relative">
              <div className="absolute right-0 top-0 mt-[-2px]">
                <label className="text-xs font-semibold px-2.5 py-1.5 bg-brand-50 text-brand-700 rounded-lg cursor-pointer hover:bg-brand-100 transition-colors uppercase tracking-widest flex items-center gap-1.5 border border-brand-200 shadow-sm">
                  Upload PDF
                  <input type="file" accept=".pdf" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
              <Input label="Resume Text (paste for Resume Scoring)" value={form.resume_text} onChange={v => f('resume_text', v)} rows={5} placeholder="Paste full resume text here — or click Upload PDF above..." />
            </div>
            <button onClick={submit} disabled={saving}
              className="w-full bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg text-sm flex items-center justify-center gap-2 shadow-sm">
              {saving ? <><Spinner size={16} color="#fff" />Adding...</> : 'Add Candidate'}
            </button>
          </div>
        </Modal>
      )}

      {bulkModal && (
        <BulkUploadModal
          jobs={jobs}
          onClose={() => setBulkModal(false)}
          onSuccess={() => { load(); setToast({ msg: 'Candidates imported successfully!', type: 'success' }) }}
          setToast={setToast}
        />
      )}

      {viewCandidate && (
        <Modal title={editMode ? "Edit Candidate Profile" : "Candidate Profile"} onClose={() => { setViewCandidate(null); setEditMode(false) }} wide>
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b border-gray-200 pb-6 relative">
              <Avatar initials={viewCandidate.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)} size="xl" />
              <div className="flex-1">
                {editMode ? (
                  <div className="space-y-2 max-w-sm">
                    <Input placeholder="Full Name" value={editForm.full_name} onChange={v => setEditForm(p => ({ ...p, full_name: v }))} className="!py-1.5" />
                    <div className="grid grid-cols-2 gap-2">
                      <Input placeholder="Email" value={editForm.email} onChange={v => setEditForm(p => ({ ...p, email: v }))} className="!py-1.5 text-sm" />
                      <Input placeholder="Phone" value={editForm.phone} onChange={v => setEditForm(p => ({ ...p, phone: v }))} className="!py-1.5 text-sm" />
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="text-2xl font-bold text-gray-900">{viewCandidate.full_name}</h2>
                    <div className="text-slate-500 text-sm mt-1">{viewCandidate.email} {viewCandidate.phone && `• ${viewCandidate.phone}`}</div>
                  </>
                )}
              </div>
              <div className="ml-auto flex flex-col items-end gap-2">
                {!editMode && (
                  <div className="flex gap-2 mb-2 flex-wrap">
                    <Link to={`/candidates/${viewCandidate.id}/twin`} className="text-xs font-semibold text-brand-600 bg-brand-50 hover:bg-brand-100 px-3 py-1.5 rounded-lg border border-brand-200">
                      Candidate Twin
                    </Link>
                    <button onClick={() => setEditMode(true)} className="text-xs font-semibold text-slate-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition-colors border border-gray-200">
                      Edit Profile
                    </button>
                    <button onClick={() => deleteCandidate(viewCandidate.id)} className="text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors border border-red-200">
                      Delete
                    </button>
                  </div>
                )}
                <div className={editMode ? 'mt-8 flex flex-col items-end gap-3' : 'flex flex-col items-end gap-3'}>
                  <div className="flex items-center gap-2">
                    <select value={viewCandidate.stage} onChange={(e) => changeStage(viewCandidate, e.target.value)}
                      className="bg-white text-xs font-bold uppercase text-brand-600 border border-brand-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-brand-500 cursor-pointer shadow-sm">
                      {STAGE_TABS.filter(s => s !== 'all').map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <Badge label={viewCandidate.stage} variant={STAGE_VAR[viewCandidate.stage] || 'slate'} />
                  </div>
                  {viewCandidate.ai_risk_level && <Badge label={`Risk: ${viewCandidate.ai_risk_level}`} variant={RISK_VAR[viewCandidate.ai_risk_level] || 'slate'} />}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 bg-gray-50 p-5 rounded-xl border border-gray-200">
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Applying For</h3>
                  {editMode ? (
                    <Select value={editForm.job_id} onChange={v => setEditForm(p => ({ ...p, job_id: v }))} options={[{ value: '', label: 'Select a job...' }, ...jobs.map(j => ({ value: j.id, label: j.title }))]} className="!py-1.5 text-sm" />
                  ) : (
                    <div className="text-gray-900 font-medium">{jobs.find(j => j.id === viewCandidate.job_id)?.title || 'Unknown Job'}</div>
                  )}
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Current Role & Company</h3>
                  {editMode ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Input placeholder="Role" value={editForm.current_role} onChange={v => setEditForm(p => ({ ...p, current_role: v }))} className="!py-1.5 text-sm" />
                      <Input placeholder="Company" value={editForm.current_company} onChange={v => setEditForm(p => ({ ...p, current_company: v }))} className="!py-1.5 text-sm" />
                    </div>
                  ) : (
                    <div className="text-gray-900">{viewCandidate.current_role || '-'} {viewCandidate.current_company && <span className="text-slate-500">at {viewCandidate.current_company}</span>}</div>
                  )}
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Experience (Years)</h3>
                  {editMode ? (
                    <Input type="number" placeholder="5" value={editForm.years_of_experience} onChange={v => setEditForm(p => ({ ...p, years_of_experience: v }))} className="!py-1.5 text-sm w-32" />
                  ) : (
                    <div className="text-gray-900">{viewCandidate.years_of_experience ? `${viewCandidate.years_of_experience} years` : '-'}</div>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Resume Score</h3>
                  {viewCandidate.ai_overall_score ? (
                    <div className="text-3xl font-bold text-brand-600 tracking-tight">{Math.round(viewCandidate.ai_overall_score)}<span className="text-sm text-slate-400 ml-1 font-normal tracking-normal">/ 100</span></div>
                  ) : <div className="text-slate-400">Not scored yet</div>}
                  {!editMode && <Link to={`/candidates/${viewCandidate.id}/twin#scores`} className="inline-block mt-2 text-xs font-semibold text-brand-600 underline">Why this score?</Link>}
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Skills</h3>
                  {editMode ? (
                    <Input placeholder="React, Python (comma separated)" value={editForm.skills} onChange={v => setEditForm(p => ({ ...p, skills: v }))} className="!py-1.5 text-sm" />
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {viewCandidate.skills?.length > 0 ? viewCandidate.skills.map(s => (
                        <span key={s} className="text-xs bg-white text-slate-700 border border-gray-200 px-2.5 py-1 rounded-md shadow-sm font-medium">{s}</span>
                      )) : <span className="text-slate-400 text-sm">-</span>}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {viewCandidate.ai_report && (
              <div className="space-y-4 pt-4 border-t border-gray-200">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <span className="text-brand-600">📊</span> Resume Score Review & Feedback
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {viewCandidate.ai_report.scores && Object.entries(viewCandidate.ai_report.scores).map(([key, val]) => (
                    <div key={key} className="bg-white p-3 rounded-lg border border-gray-200 text-center shadow-sm">
                      <div className="text-[10px] text-slate-500 uppercase font-semibold mb-1">{key.replace('_', ' ')}</div>
                      <div className="text-lg font-bold text-brand-600">{val}</div>
                    </div>
                  ))}
                </div>
                {viewCandidate.ai_report.review_feedback && (
                  <div className="bg-gray-50 border border-gray-200 p-4 rounded-xl">
                    <h4 className="text-xs font-semibold text-slate-700 uppercase mb-2 flex items-center gap-2">📑 Review & Detailed Feedback</h4>
                    <p className="text-sm text-slate-600 leading-relaxed">{viewCandidate.ai_report.review_feedback}</p>
                  </div>
                )}
                <div className="space-y-3">
                  {viewCandidate.ai_report.strengths && (
                    <div className="bg-green-50 border border-green-200 p-4 rounded-xl">
                      <h4 className="text-xs font-semibold text-green-700 uppercase mb-2 flex items-center gap-2">✅ Key Strengths</h4>
                      <ul className="space-y-1">
                        {Array.isArray(viewCandidate.ai_report.strengths) ? viewCandidate.ai_report.strengths.map((s, i) => (
                          <li key={i} className="text-sm text-green-800 flex items-start gap-2"><span className="text-green-500 mt-1">•</span> {s}</li>
                        )) : <li className="text-sm text-green-800">{viewCandidate.ai_report.strengths}</li>}
                      </ul>
                    </div>
                  )}
                  {viewCandidate.ai_report.gaps && (
                    <div className="bg-red-50 border border-red-200 p-4 rounded-xl">
                      <h4 className="text-xs font-semibold text-red-700 uppercase mb-2 flex items-center gap-2">⚠️ Areas for Improvement / Gaps</h4>
                      <ul className="space-y-1">
                        {Array.isArray(viewCandidate.ai_report.gaps) ? viewCandidate.ai_report.gaps.map((g, i) => (
                          <li key={i} className="text-sm text-red-800 flex items-start gap-2"><span className="text-red-500 mt-1">•</span> {g}</li>
                        )) : <li className="text-sm text-red-800">{viewCandidate.ai_report.gaps}</li>}
                      </ul>
                    </div>
                  )}
                  {viewCandidate.ai_report.recommendation && (
                    <div className="bg-brand-50 border border-brand-200 p-4 rounded-xl">
                      <h4 className="text-xs font-semibold text-brand-700 uppercase mb-2">💡 AI Recommendation</h4>
                      <p className="text-sm text-brand-800 leading-relaxed italic">{viewCandidate.ai_report.recommendation}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                <span className="text-brand-600">📝</span> Internal HR Notes
              </h3>
              {editMode ? (
                <Input placeholder="Add internal notes about this candidate..." value={editForm.notes} onChange={v => setEditForm(p => ({ ...p, notes: v }))} rows={4} />
              ) : (
                <div className="p-4 bg-gray-50 rounded-xl text-sm text-slate-600 border border-gray-200 whitespace-pre-wrap leading-relaxed min-h-[60px]">
                  {viewCandidate.notes || <span className="text-slate-400 italic">No internal notes added yet.</span>}
                </div>
              )}
            </div>

            {viewCandidate.resume_text && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest flex items-center gap-2">📄 Resume Content</h3>
                  <div className="flex items-center gap-2">
                    {editMode ? (
                      <label className="text-xs font-semibold border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-600 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm">
                        <span>Upload New PDF</span>
                        <input type="file" accept=".pdf" className="hidden" onChange={(e) => handleUpdateResume(e, viewCandidate.id)} />
                      </label>
                    ) : (
                      <label className="text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm">
                        <span>Update PDF</span>
                        <input type="file" accept=".pdf" className="hidden" onChange={(e) => handleUpdateResume(e, viewCandidate.id)} />
                      </label>
                    )}
                    {viewCandidate.resume_url && (
                      <a href={`${import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'}${viewCandidate.resume_url}`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold bg-brand-50 hover:bg-brand-100 text-brand-700 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 border border-brand-200 shadow-sm">
                        <span>View Original</span> ↗
                      </a>
                    )}
                  </div>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl text-xs text-slate-600 border border-gray-200 max-h-60 overflow-y-auto whitespace-pre-wrap font-mono leading-relaxed relative shadow-inner">
                  {viewCandidate.resume_text}
                </div>
              </div>
            )}

            <div className="pt-6 border-t border-gray-200">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Portal & Recruitment Actions</h3>
              {/* Portal monitoring info */}
              {(viewCandidate.portal_status && viewCandidate.portal_status !== 'none') && (
                <div className="mb-4 p-4 rounded-xl bg-gray-50 border border-gray-200 grid grid-cols-3 gap-3">
                  {[
                    { label: 'Portal Status', value: PORTAL_STATUS_CONFIG[viewCandidate.portal_status]?.label || viewCandidate.portal_status },
                    { label: 'Test Score', value: viewCandidate.ai_assessment_score != null ? `${Math.round(viewCandidate.ai_assessment_score)}/100` : '—' },
                    { label: 'Interview Score', value: viewCandidate.interview_score != null ? `${Math.round(viewCandidate.interview_score)}/100` : '—' },
                    { label: 'Attempts', value: viewCandidate.attempt_count ?? 0 },
                    { label: 'Cheat Flags', value: viewCandidate.cheat_flags?.length ?? 0, danger: (viewCandidate.cheat_flags?.length ?? 0) > 0 },
                  ].map(m => (
                    <div key={m.label} className="text-center bg-white p-3 rounded-lg border border-gray-100 shadow-sm">
                      <div className={`text-base font-bold ${m.danger ? 'text-red-500' : 'text-gray-900'}`}>{m.value}</div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider mt-1">{m.label}</div>
                    </div>
                  ))}
                </div>
              )}
              {viewCandidate.stage !== 'rejected' && (
                <div className="grid grid-cols-2 gap-4">
                  <button onClick={() => moveToPortalStage(viewCandidate, 'test')}
                    className="flex items-center justify-center gap-2 bg-amber-50 hover:bg-amber-100 text-amber-700 text-sm font-semibold py-3 rounded-lg border border-amber-200 transition-all shadow-sm">
                    <span>📝</span> Move to Assessment Stage
                  </button>
                  <button onClick={() => moveToPortalStage(viewCandidate, 'interview')}
                    className="flex items-center justify-center gap-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-semibold py-3 rounded-lg border border-indigo-200 transition-all shadow-sm">
                    <span>🎙️</span> Move to Interview Stage
                  </button>
                </div>
              )}
            </div>

            {editMode && (
              <div className="flex items-center justify-end gap-3 pt-6 border-t border-gray-200">
                <button onClick={() => setEditMode(false)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-gray-900 transition-colors">Cancel</button>
                <button onClick={handleEditSave} disabled={saving} className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-6 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 shadow-sm transition-colors">
                  {saving ? <Spinner size={14} color="#fff" /> : 'Save Changes'}
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}

      <CandidateComparisonModal
        candidateIds={selectedIds}
        isOpen={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
      />

      <Toast msg={toast.msg} type={toast.type} onClose={() => setToast({ msg: '', type: 'success' })} />

      {/* ── Portal Stage Modal ───────────────────────────────────────── */}
      {stageModal && (
        <Modal title={`Move to ${stageAction?.type === 'test' ? 'Assessment' : 'Interview'} Stage`} onClose={() => { setStageModal(null); setStageAction(null) }}>
          <div className="space-y-6">
            {stageAction?.loading && (
              <div className="flex flex-col items-center py-10 gap-4">
                <Spinner size={32} />
                <p className="text-slate-500 text-sm font-medium">Generating credentials & sending email...</p>
              </div>
            )}
            {stageAction?.result && (
              <>
                <div className="flex items-center gap-4 p-4 rounded-xl bg-green-50 border border-green-200">
                  <span className="text-3xl">✅</span>
                  <div>
                    <div className="text-green-800 font-bold text-sm">Stage Updated Successfully</div>
                    <div className="text-green-600 text-xs mt-1">{stageModal.full_name} moved to {stageAction.type} stage</div>
                  </div>
                </div>
                <div className="bg-gray-50 rounded-xl p-5 border border-gray-200 space-y-4 shadow-sm">
                  <p className="text-xs font-bold text-slate-600 uppercase tracking-widest border-b border-gray-200 pb-2">Portal Credentials</p>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 text-sm font-medium">Login URL</span>
                    <a href={stageAction.result.login_url} target="_blank" rel="noreferrer" className="text-brand-600 text-sm font-mono bg-white px-2 py-1 rounded border border-gray-200">{stageAction.result.login_url}</a>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 text-sm font-medium">Username (Email)</span>
                    <span className="text-gray-900 text-sm font-mono bg-white px-2 py-1 rounded border border-gray-200">{stageModal.email}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 text-sm font-medium">Password</span>
                    <span className="text-brand-600 text-lg font-bold font-mono tracking-widest bg-white px-3 py-1.5 rounded border border-brand-200">{stageAction.result.portal_password}</span>
                  </div>
                  <div className={`text-xs mt-3 p-2 rounded ${stageAction.result.email_sent ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                    {stageAction.result.email_sent ? '✉️ Email sent to candidate automatically' : '⚠️ SMTP not configured — share credentials manually above'}
                  </div>
                </div>
                <button onClick={() => { setStageModal(null); setStageAction(null) }}
                  className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-3.5 rounded-lg text-sm shadow-sm transition-colors">
                  Done
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
