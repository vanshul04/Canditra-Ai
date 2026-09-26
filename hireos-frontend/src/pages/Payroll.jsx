import { useState, useEffect, useCallback } from 'react'
import api from '../api/client'
import { Card, Badge, StatCard, SectionHeader, Spinner, EmptyState, Toast } from '../components/ui'

const STATUS_VAR = { paid:'success', pending:'warning', processing:'cyan', failed:'danger', cancelled:'danger' }

export default function Payroll() {
  const now = new Date()
  const [records,    setRecords]    = useState([])
  const [loading,    setLoading]    = useState(true)
  const [processing, setProcessing] = useState(false)
  const [toast,      setToast]      = useState({ msg:'', type:'success' })
  
  const [selYear,   setSelYear]    = useState(now.getFullYear())
  const [selMonth,  setSelMonth]   = useState(now.getMonth() + 1)
  const [viewRec,   setViewRec]    = useState(null)
  const [editVals,  setEditVals]   = useState({ bonus: 0, overtime: 0, deductions: 0 })

  const periodLabel = new Date(selYear, selMonth - 1).toLocaleString('default', { month:'long', year:'numeric' })

  const load = useCallback(() => {
    setLoading(true)
    api.get(`/payroll/?period_year=${selYear}&period_month=${selMonth}`)
      .then(r => setRecords(Array.isArray(r.data) ? r.data : []))
      .catch(e => setToast({msg:e.message,type:'error'}))
      .finally(() => setLoading(false))
  }, [selYear, selMonth])

  useEffect(() => { load() }, [load])
  
  const years = Array.from({length: 5}, (_, i) => selYear - 2 + i)
  const months = [
    {v:1, l:'Jan'}, {v:2, l:'Feb'}, {v:3, l:'Mar'}, {v:4, l:'Apr'},
    {v:5, l:'May'}, {v:6, l:'Jun'}, {v:7, l:'Jul'}, {v:8, l:'Aug'},
    {v:9, l:'Sep'}, {v:10,l:'Oct'}, {v:11,l:'Nov'}, {v:12,l:'Dec'}
  ]

  const processBulk = async () => {
    setProcessing(true)
    try {
      const r = await api.post('/payroll/process-bulk', { period_year: selYear, period_month: selMonth })
      setToast({msg:`Processed ${r.data.processed} payslips · Net ₹${r.data.total_net?.toLocaleString()}`,type:'success'})
      load()
    } catch(e) { setToast({msg:e.message,type:'error'}) }
    setProcessing(false)
  }

  const deleteRecord = async (id) => {
    if (!confirm('Are you sure you want to delete this record?')) return
    try {
      await api.delete(`/payroll/${id}`)
      setToast({msg:'Deleted record',type:'success'})
      load()
    } catch(e) { setToast({msg:e.message,type:'error'}) }
  }

  const markPaid = async (id) => {
    try { await api.patch(`/payroll/${id}/mark-paid`); setToast({msg:'Marked as paid',type:'success'}); load() }
    catch(e) { setToast({msg:e.message,type:'error'}) }
  }

  const updateFinancials = async () => {
    try {
      await api.patch(`/payroll/${viewRec.id}`, editVals)
      setToast({msg:'Updated financial details',type:'success'})
      setViewRec(null)
      load()
    } catch(e) { setToast({msg:e.message,type:'error'}) }
  }

  useEffect(() => {
    if (viewRec) {
      setEditVals({
        bonus: viewRec.bonus || 0,
        overtime: viewRec.overtime || 0,
        deductions: viewRec.deductions || 0
      })
    }
  }, [viewRec])

  const newGross = viewRec ? (viewRec.base_salary + parseFloat(editVals.bonus||0) + parseFloat(editVals.overtime||0) - parseFloat(editVals.deductions||0)) : 0
  const newTax   = Math.round(Math.max(newGross, 0) * 0.3)
  const newNet   = Math.round(newGross - newTax)

  const totalGross = records.reduce((a,r) => a + (r.base_salary||0) + (r.bonus||0) + (r.overtime||0), 0)
  const totalTax   = records.reduce((a,r) => a + (r.tax_amount||0), 0)
  const totalNet   = records.reduce((a,r) => a + (r.net_pay||0), 0)
  const paidCount  = records.filter(r=>r.status==='paid').length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div>
            <h2 className="text-xl font-black text-white tracking-tight">Payroll</h2>
            <p className="text-sm text-slate-400 mt-0.5">{records.length} records · {paidCount} paid</p>
          </div>
          <div className="flex items-center gap-2 bg-white/5 p-1 rounded-xl border border-white/5">
            <select value={selMonth} onChange={e=>setSelMonth(parseInt(e.target.value))}
              className="bg-transparent text-sm font-bold text-slate-300 px-3 py-1.5 focus:outline-none cursor-pointer">
              {months.map(m => <option key={m.v} value={m.v} style={{background:'#0d1520'}}>{m.l}</option>)}
            </select>
            <div className="w-[1px] h-4 bg-white/10"/>
            <select value={selYear} onChange={e=>setSelYear(parseInt(e.target.value))}
              className="bg-transparent text-sm font-bold text-slate-300 px-3 py-1.5 focus:outline-none cursor-pointer">
              {years.map(y => <option key={y} value={y} style={{background:'#0d1520'}}>{y}</option>)}
            </select>
          </div>
        </div>
        <button onClick={processBulk} disabled={processing}
          className="bg-brand-400 hover:bg-brand-500 disabled:opacity-50 text-black font-bold px-5 py-2.5 rounded-xl text-sm flex items-center gap-2 transition-colors">
          {processing ? <><Spinner size={14} color="#000"/>Processing...</> : '⚡ Process All Salaries'}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <StatCard icon="💵" label="Total Gross" value={`₹${(totalGross/1000).toFixed(1)}k`} color="cyan"   />
        <StatCard icon="🏛️" label="Total Tax"   value={`₹${(totalTax/1000).toFixed(1)}k`}   color="amber"  />
        <StatCard icon="✅" label="Net Pay"     value={`₹${(totalNet/1000).toFixed(1)}k`}   color="green"  />
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner size={32}/></div>
      : records.length === 0 ? (
        <Card>
          <EmptyState icon="💰" title="No payroll records for this month" sub='Click "Process All Salaries" to generate payslips for all active employees' />
        </Card>
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/6">
                  {['Employee','Base / mo','Bonus','Tax','Net Pay','Status','Actions'].map(h=>(
                    <th key={h} className="text-left text-xs font-bold text-slate-500 uppercase tracking-widest px-5 py-4 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/3">
                {records.map((r, i) => (
                  <tr key={r.id} className="hover:bg-white/2 transition-colors group">
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-white">{r.employee_name || 'Unknown'}</span>
                        <span className="text-[10px] text-slate-500 font-mono tracking-tighter uppercase">{r.employee_id?.slice(0,8)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-300">₹{(r.base_salary||0).toLocaleString()}</td>
                    <td className="px-5 py-4 text-sm text-emerald-400">+₹{(r.bonus||0).toLocaleString()}</td>
                    <td className="px-5 py-4 text-sm text-red-400">-₹{(r.tax_amount||0).toLocaleString()}</td>
                    <td className="px-5 py-4 text-sm font-bold text-white">₹{(r.net_pay||0).toLocaleString()}</td>
                    <td className="px-5 py-4"><Badge label={r.status} variant={STATUS_VAR[r.status]||'slate'} /></td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-4">
                        <button onClick={()=>setViewRec(r)} 
                          className="text-xs font-black text-brand-400 hover:text-brand-500 transition-colors uppercase tracking-wider bg-white/5 px-2 py-1 rounded-lg">
                          Details
                        </button>
                        {r.status === 'pending' && (
                          <>
                            <button onClick={()=>markPaid(r.id)} 
                              className="text-xs font-black text-emerald-400 hover:text-emerald-500 transition-colors uppercase tracking-wider border border-emerald-500/30 px-2 py-1 rounded-lg">
                              Pay
                            </button>
                            <button onClick={()=>deleteRecord(r.id)} 
                              className="text-xs font-bold text-red-500/50 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {viewRec && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-up">
          <div className="bg-[#0d1520] border border-white/8 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl relative">
            <div className="h-2 bg-brand-400"/>
            <button onClick={()=>setViewRec(null)} className="absolute right-4 top-4 text-slate-400 hover:text-white transition-colors">✕</button>
            
            <div className="p-8">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="text-2xl font-black text-white">Payslip</h3>
                  <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mt-1">{periodLabel}</p>
                </div>
                <div className="text-right">
                  <Badge label={viewRec.status} variant={STATUS_VAR[viewRec.status]} />
                  <p className="text-[10px] text-slate-500 font-mono mt-2 uppercase">{viewRec.id}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8 mb-8">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Employee Details</label>
                  <p className="text-lg font-black text-brand-400">{viewRec.employee_name}</p>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">{viewRec.employee_id}</p>
                </div>
                <div className="text-right">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Payment Method</label>
                  <p className="text-sm font-bold text-white capitalize">{viewRec.payment_method?.replace('_', ' ')}</p>
                </div>
              </div>

              <div className="space-y-4 bg-white/5 rounded-2xl p-6 border border-white/5 mb-8">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400 font-bold">Base Monthly Salary</span>
                  <span className="text-white font-mono font-bold">₹{viewRec.base_salary?.toLocaleString()}</span>
                </div>
                
                <div className="grid grid-cols-2 gap-4 items-center">
                  <label className="text-xs font-bold text-emerald-400">Bonus (₹)</label>
                  <input type="number" value={editVals.bonus} disabled={viewRec.status === 'paid'}
                    onChange={e => setEditVals(p => ({...p, bonus: e.target.value}))}
                    className="bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-right text-sm text-white focus:outline-none focus:border-brand-400/50" />
                </div>

                <div className="grid grid-cols-2 gap-4 items-center">
                  <label className="text-xs font-bold text-emerald-400">Overtime (₹)</label>
                  <input type="number" value={editVals.overtime} disabled={viewRec.status === 'paid'}
                    onChange={e => setEditVals(p => ({...p, overtime: e.target.value}))}
                    className="bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-right text-sm text-white focus:outline-none focus:border-brand-400/50" />
                </div>

                <div className="grid grid-cols-2 gap-4 items-center">
                  <label className="text-xs font-bold text-red-400">Deductions (₹)</label>
                  <input type="number" value={editVals.deductions} disabled={viewRec.status === 'paid'}
                    onChange={e => setEditVals(p => ({...p, deductions: e.target.value}))}
                    className="bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-right text-sm text-white focus:outline-none focus:border-brand-400/50" />
                </div>

                <div className="h-[1px] bg-white/10 my-1"/>
                
                <div className="flex justify-between text-sm font-black text-white">
                  <span>Gross Pay</span>
                  <span className="font-mono">₹{newGross.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-red-500">
                  <span>Tax (Estimated 30%)</span>
                  <span className="font-mono">-₹{newTax.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-6 bg-brand-400 rounded-2xl">
                <span className="text-sm font-black text-black uppercase tracking-widest">Net Payment</span>
                <span className="text-3xl font-black text-black font-mono">₹{newNet.toLocaleString()}</span>
              </div>

              {viewRec.status === 'pending' && (
                <div className="grid grid-cols-2 gap-4 mt-6">
                  <button onClick={updateFinancials}
                    className="bg-white/10 hover:bg-white/20 text-white font-black py-4 rounded-2xl transition-all active:scale-95">
                    Update Details
                  </button>
                  <button onClick={() => { updateFinancials().then(() => markPaid(viewRec.id)); }}
                    className="bg-white hover:bg-slate-100 text-black font-black py-4 rounded-2xl transition-all shadow-lg active:scale-95">
                    Confirm & Pay
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Toast msg={toast.msg} type={toast.type} onClose={()=>setToast({msg:'',type:'success'})} />
    </div>
  )
}
