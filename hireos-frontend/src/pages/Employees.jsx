import { useState, useEffect, useCallback } from 'react'
import api from '../api/client'
import { Card, Avatar, Badge, SectionHeader, Modal, Input, ProgressBar, Spinner, EmptyState, Toast } from '../components/ui'

const STATUS_VAR = { active:'success', remote:'cyan', on_leave:'warning', terminated:'danger', probation:'amber' }

export default function Employees() {
  const [employees, setEmployees] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [search,    setSearch]    = useState('')
  const [modal,     setModal]     = useState(false)
  const [selEmp,    setSelEmp]    = useState(null)
  const [saving,    setSaving]    = useState(false)
  const [toast,     setToast]     = useState({ msg:'', type:'success' })
  const [form,      setForm]      = useState({ full_name:'', email:'', department:'', role:'', join_date: new Date().toISOString().split('T')[0], base_salary:'', skills:'', equity_percent: 0, performance_score: 0 })

  const load = useCallback(() => {
    setLoading(true)
    api.get('/employees/?size=200').then(r => setEmployees(r.data.items||[])).catch(e=>setToast({msg:e.message,type:'error'})).finally(()=>setLoading(false))
  }, [])
  useEffect(() => { load() }, [load])

  const filtered = employees.filter(e =>
    [e.full_name, e.department, e.role].some(s => s?.toLowerCase().includes(search.toLowerCase()))
  )
  const f = (k, v) => setForm(p => ({...p,[k]:v}))

  const openEdit = (e) => {
    setSelEmp(e)
    setForm({
      full_name: e.full_name || '',
      email: e.email || '',
      department: e.department || '',
      role: e.role || '',
      join_date: e.join_date || '',
      base_salary: e.base_salary || '',
      skills: Array.isArray(e.skills) ? e.skills.join(', ') : '',
      equity_percent: e.equity_percent || 0,
      performance_score: e.performance_score || 0
    })
    setModal(true)
  }

  const openAdd = () => {
    setSelEmp(null)
    setForm({ full_name:'', email:'', department:'', role:'', join_date: new Date().toISOString().split('T')[0], base_salary:'', skills:'', equity_percent: 0, performance_score: 0 })
    setModal(true)
  }

  const submit = async () => {
    if (!form.full_name||!form.email||!form.department||!form.role||!form.base_salary) return setToast({msg:'Fill required fields',type:'error'})
    setSaving(true)
    const payload = { 
      ...form, 
      base_salary: parseFloat(form.base_salary), 
      equity_percent: parseFloat(form.equity_percent),
      performance_score: parseFloat(form.performance_score),
      skills: typeof form.skills === 'string' ? form.skills.split(',').map(s=>s.trim()).filter(Boolean) : form.skills 
    }
    try {
      if (selEmp) {
        await api.patch(`/employees/${selEmp.id}`, payload)
        setToast({msg:'Employee updated!',type:'success'})
      } else {
        await api.post('/employees/', payload)
        setToast({msg:'Employee added!',type:'success'})
      }
      setModal(false); load()
    } catch(e) { setToast({msg:e.message,type:'error'}) }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <SectionHeader title="Employees" sub={`${employees.length} total headcount`} action="+ Add Employee" onAction={openAdd} />

      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 text-sm">🔍</span>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name, role, department..."
          className="w-full glass rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-400/40 border border-transparent transition-colors" />
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner size={32}/></div>
      : filtered.length === 0 ? <EmptyState icon="👥" title="No employees found" sub={search ? 'Try a different search' : 'Add your first employee'} action="+ Add Employee" onAction={openAdd} />
      : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/6">
                  {['Employee','Department','Role','Salary','Status','Performance'].map(h=>(
                    <th key={h} className="text-left text-xs font-bold text-slate-500 uppercase tracking-widest px-5 py-4 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/3">
                {filtered.map((e, i) => {
                  const initials = e.full_name.split(' ').map(n=>n[0]).join('').slice(0,2)
                  const perfColor = e.performance_score >= 80 ? 'cyan' : e.performance_score >= 60 ? 'green' : 'amber'
                  return (
                    <tr key={e.id} onClick={()=>openEdit(e)} className="hover:bg-white/2 transition-colors cursor-pointer group">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar initials={initials} index={i} />
                          <div>
                            <div className="text-sm font-semibold text-white">{e.full_name}</div>
                            <div className="font-mono text-xs text-slate-500">{e.employee_number}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-300 whitespace-nowrap">{e.department}</td>
                      <td className="px-5 py-4 text-sm text-slate-300 whitespace-nowrap">{e.role}</td>
                      <td className="px-5 py-4 text-sm font-bold text-white whitespace-nowrap">₹{(e.base_salary/1000).toFixed(0)}k</td>
                      <td className="px-5 py-4"><Badge label={e.status} variant={STATUS_VAR[e.status]||'slate'} /></td>
                      <td className="px-5 py-4">
                        {e.performance_score ? (
                          <div className="flex items-center gap-2 w-28">
                            <div className="flex-1"><ProgressBar value={e.performance_score} color={perfColor} /></div>
                            <span className="text-xs text-slate-400 w-6 text-right">{Math.round(e.performance_score)}</span>
                          </div>
                        ) : <span className="text-xs text-slate-600">—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {modal && (
        <Modal title={selEmp ? 'Edit Employee' : 'Add Employee'} onClose={()=>setModal(false)}>
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <Input label="Full Name"  value={form.full_name} onChange={v=>f('full_name',v)} required placeholder="Jane Smith" />
              <Input label="Email"      value={form.email}     onChange={v=>f('email',v)}     required type="email" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Department"  value={form.department}  onChange={v=>f('department',v)}  required placeholder="Engineering" />
              <Input label="Role"        value={form.role}        onChange={v=>f('role',v)}        required placeholder="Senior Engineer" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Annual Salary (₹)" value={form.base_salary} onChange={v=>f('base_salary',v)} required type="number" placeholder="1200000" />
              <Input label="Join Date"         value={form.join_date}   onChange={v=>f('join_date',v)}   required type="date" disabled={!!selEmp} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Equity (%)"         value={form.equity_percent} onChange={v=>f('equity_percent',v)} type="number" />
              <Input label="Performance Score"  value={form.performance_score}   onChange={v=>f('performance_score',v)}   type="number" />
            </div>
            <Input label="Skills (comma separated)" value={form.skills} onChange={v=>f('skills',v)} placeholder="React, Python" />
            
            <button onClick={submit} disabled={saving}
              className="w-full bg-brand-400 hover:bg-brand-500 disabled:opacity-50 text-black font-black py-4 rounded-xl text-sm flex items-center justify-center gap-2 mt-2 transition-all active:scale-[0.98]">
              {saving ? <><Spinner size={16} color="#000"/>Saving...</> : selEmp ? 'Update Profile' : 'Add Employee'}
            </button>
          </div>
        </Modal>
      )}

      <Toast msg={toast.msg} type={toast.type} onClose={()=>setToast({msg:'',type:'success'})} />
    </div>
  )
}
