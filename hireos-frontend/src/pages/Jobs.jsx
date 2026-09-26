import { useState, useEffect, useCallback } from 'react'
import api from '../api/client'
import { Card, Badge, SectionHeader, Modal, Input, Select, Spinner, EmptyState, Toast } from '../components/ui'

const STATUS_VARIANT = { open:'success', paused:'warning', closed:'danger', filled:'cyan', draft:'slate' }

export default function Jobs() {
  const [jobs,     setJobs]     = useState([])
  const [loading,  setLoading]  = useState(true)
  const [modal,    setModal]    = useState(false)
  const [saving,   setSaving]   = useState(false)
  const [toast,    setToast]    = useState({ msg:'', type:'success' })
  const [selJob,   setSelJob]   = useState(null)
  const [form,     setForm]     = useState({ title:'', department:'', location:'', headcount:1, description:'', requirements:'', salary_min:'', salary_max:'', job_type:'full_time', is_remote:false, required_skills:'' })

  const load = useCallback(() => {
    setLoading(true)
    api.get('/jobs/?size=100').then(r => setJobs(r.data.items || [])).catch(e => setToast({msg:e.message,type:'error'})).finally(()=>setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const f = (k, v) => setForm(p => ({...p, [k]: v}))

  const openAdd = () => {
    setSelJob(null)
    setForm({ title:'',department:'',location:'',headcount:1,description:'',requirements:'',salary_min:'',salary_max:'',job_type:'full_time',is_remote:false,required_skills:'' })
    setModal(true)
  }

  const openEdit = (j) => {
    setSelJob(j)
    setForm({
      title: j.title || '',
      department: j.department || '',
      location: j.location || '',
      headcount: j.headcount || 1,
      description: j.description || '',
      requirements: j.requirements || '',
      salary_min: j.salary_min || '',
      salary_max: j.salary_max || '',
      job_type: j.job_type || 'full_time',
      is_remote: j.is_remote || false,
      required_skills: j.required_skills ? j.required_skills.join(', ') : ''
    })
    setModal(true)
  }

  const submit = async () => {
    if (!form.title || !form.department || !form.description) return setToast({msg:'Fill required fields',type:'error'})
    setSaving(true)
    try {
      const payload = {
        ...form,
        salary_min: form.salary_min ? parseInt(form.salary_min) : null,
        salary_max: form.salary_max ? parseInt(form.salary_max) : null,
        required_skills: typeof form.required_skills === 'string' ? form.required_skills.split(',').map(s=>s.trim()).filter(Boolean) : form.required_skills,
      }
      
      if (selJob) {
        await api.patch(`/jobs/${selJob.id}`, payload)
        setToast({msg:'Job updated!',type:'success'})
      } else {
        await api.post('/jobs/', payload)
        setToast({msg:'Job posted!',type:'success'})
      }
      
      setModal(false)
      load()
    } catch(e) { setToast({msg:e.message,type:'error'}) }
    setSaving(false)
  }

  const closeJob = async (id) => {
    try { await api.patch(`/jobs/${id}`, { status:'closed' }); setToast({msg:'Job closed',type:'success'}); load() }
    catch(e) { setToast({msg:e.message,type:'error'}) }
  }

  const deleteJob = async (id) => {
    if (!confirm('Are you sure you want to delete this job posting? This cannot be undone.')) return
    try { await api.delete(`/jobs/${id}`); setToast({msg:'Job deleted',type:'success'}); load() }
    catch(e) { setToast({msg:e.message,type:'error'}) }
  }

  const reopenJob = async (id) => {
    try { await api.patch(`/jobs/${id}`, { status:'open' }); setToast({msg:'Job reopened!',type:'success'}); load() }
    catch(e) { setToast({msg:e.message,type:'error'}) }
  }

  return (
    <div className="space-y-6">
      <SectionHeader title="Job Postings" sub={`${jobs.length} positions`} action="+ Post Job" onAction={openAdd} />

      {loading ? <div className="flex justify-center py-16"><Spinner size={32}/></div>
      : jobs.length === 0 ? <EmptyState icon="📋" title="No jobs yet" sub='Post your first position' action="+ Post Job" onAction={openAdd} />
      : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {jobs.map(j => (
            <Card key={j.id} className="!p-5 glass-hover transition-all">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0 pr-2">
                  <div className="font-bold text-white text-sm">{j.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{j.department}{j.is_remote ? ' · Remote' : ''}</div>
                </div>
                <Badge label={j.status} variant={STATUS_VARIANT[j.status]||'slate'} />
              </div>
              <p className="text-xs text-slate-400 mb-3 line-clamp-2">{j.description}</p>
              {j.required_skills?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {j.required_skills.slice(0,4).map(s=>(
                    <span key={s} className="text-xs bg-white/5 text-slate-300 px-2 py-0.5 rounded-lg border border-white/6">{s}</span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between pt-3 border-t border-white/5">
                <span className="text-xs text-slate-500">
                  {j.salary_min && j.salary_max ? `₹${(j.salary_min/1000).toFixed(0)}k – ₹${(j.salary_max/1000).toFixed(0)}k` : 'Salary TBD'}
                </span>
                <div className="flex items-center gap-3">
                  <button onClick={()=>openEdit(j)} className="text-xs text-slate-400 hover:text-white transition-colors font-semibold">
                    Edit
                  </button>
                  {j.status === 'open' ? (
                    <button onClick={()=>closeJob(j.id)} className="text-xs text-red-400 hover:text-red-300 transition-colors font-semibold">
                      Close
                    </button>
                  ) : (
                    <button onClick={()=>reopenJob(j.id)} className="text-xs text-brand-400 hover:text-brand-300 transition-colors font-semibold">
                      Reopen
                    </button>
                  )}
                  <button onClick={()=>deleteJob(j.id)} className="text-xs text-slate-500 hover:text-red-400 transition-colors font-semibold ml-1">
                    Delete
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {modal && (
        <Modal title={selJob ? "Edit Job Posting" : "Post New Job"} onClose={()=>setModal(false)}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input label="Job Title"   value={form.title}      onChange={v=>f('title',v)}      placeholder="Senior Engineer" required />
              <Input label="Department"  value={form.department} onChange={v=>f('department',v)} placeholder="Engineering"     required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Location"    value={form.location}   onChange={v=>f('location',v)}   placeholder="Remote / New York" />
              <Input label="Headcount"   value={form.headcount}  onChange={v=>f('headcount',v)}  type="number" />
            </div>
            <Input label="Description"  value={form.description}  onChange={v=>f('description',v)}  rows={3} required />
            <Input label="Requirements" value={form.requirements} onChange={v=>f('requirements',v)} rows={2} />
            <div className="grid grid-cols-2 gap-4">
              <Input label="Min Salary (₹)" value={form.salary_min} onChange={v=>f('salary_min',v)} type="number" placeholder="120000" />
              <Input label="Max Salary (₹)" value={form.salary_max} onChange={v=>f('salary_max',v)} type="number" placeholder="180000" />
            </div>
            <Input label="Required Skills (comma separated)" value={form.required_skills} onChange={v=>f('required_skills',v)} placeholder="React, Node.js, TypeScript" />
            <div className="flex items-center gap-3">
              <input type="checkbox" id="remote" checked={form.is_remote} onChange={e=>f('is_remote',e.target.checked)} className="accent-brand-400 w-4 h-4" />
              <label htmlFor="remote" className="text-sm text-slate-300">Remote position</label>
            </div>
            <button onClick={submit} disabled={saving}
              className="w-full bg-brand-400 hover:bg-brand-500 disabled:opacity-50 text-black font-black py-3 rounded-xl text-sm flex items-center justify-center gap-2 mt-2">
              {saving ? <><Spinner size={16} color="#000"/>{selJob ? 'Updating' : 'Creating'}...</> : (selJob ? 'Update Job Posting' : 'Create Job Posting')}
            </button>
          </div>
        </Modal>
      )}

      <Toast msg={toast.msg} type={toast.type} onClose={()=>setToast({msg:'',type:'success'})} />
    </div>
  )
}
