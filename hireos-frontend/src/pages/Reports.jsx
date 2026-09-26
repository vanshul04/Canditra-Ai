import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import api from '../api/client'
import { StatCard, Card, SectionHeader, ProgressBar, Spinner, EmptyState, Toast } from '../components/ui'

const COLORS = ['#00f5c4','#7c6af7','#f5a623','#ef4444','#06b6d4','#a855f7']

export default function Reports() {
  const [overview,   setOverview]  = useState(null)
  const [workforce,  setWorkforce] = useState(null)
  const [loading,    setLoading]   = useState(true)
  const [toast,      setToast]     = useState({ msg:'', type:'success' })

  useEffect(() => {
    Promise.all([api.get('/reports/overview'), api.get('/reports/workforce')])
      .then(([ov, wf]) => { setOverview(ov.data); setWorkforce(wf.data) })
      .catch(e => setToast({msg:e.message,type:'error'}))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex items-center justify-center h-64"><Spinner size={32}/></div>

  const deptData   = Object.entries(workforce?.by_department || {}).map(([name, count], i) => ({ name, count, fill: COLORS[i % COLORS.length] }))
  const statusData = Object.entries(workforce?.by_status     || {})
  const totalEmp   = statusData.reduce((a,[,v])=>a+v, 0)

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader title="Reports & Analytics" sub="Live data from your backend" />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon="✅" label="Hire Rate"        value={`${overview?.hire_rate||0}%`}                               color="cyan"   />
        <StatCard icon="👥" label="Total Hired"      value={overview?.total_hired||0}                                   color="green"  />
        <StatCard icon="💵" label="Avg Salary"       value={`₹${((workforce?.avg_salary||0)/1000).toFixed(0)}k`}        color="purple" />
        <StatCard icon="⭐" label="Avg Performance"  value={`${Math.round(workforce?.avg_performance||0)}%`}            color="amber"  />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <SectionHeader title="Employees by Department" />
          {deptData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={deptData} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="name" tick={{ fill:'#64748b', fontSize:11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill:'#64748b', fontSize:11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background:'#0d1520', border:'1px solid rgba(255,255,255,0.08)', borderRadius:12, fontSize:12 }} />
                <Bar dataKey="count" radius={[4,4,0,0]}>
                  {deptData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyState icon="🏢" title="No employees yet" sub="Onboard employees to see data" />}
        </Card>

        <Card>
          <SectionHeader title="Employment Status Breakdown" />
          {statusData.length > 0 ? (
            <div className="space-y-4 pt-2">
              {statusData.map(([status, count], i) => (
                <div key={status}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-400 capitalize">{status.replace('_',' ')}</span>
                    <span className="text-slate-300 font-semibold">
                      {count} <span className="text-slate-600">({totalEmp>0?Math.round(count/totalEmp*100):0}%)</span>
                    </span>
                  </div>
                  <ProgressBar value={totalEmp > 0 ? (count/totalEmp*100) : 0} color={['cyan','green','amber','purple','red'][i%5]} />
                </div>
              ))}
            </div>
          ) : <EmptyState icon="📋" title="No status data" sub="Add employees to see breakdown" />}
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label:'Total Candidates',      value: overview?.total_candidates||0       },
          { label:'Currently In Pipeline', value: overview?.candidates_in_pipeline||0 },
          { label:'Open Positions',        value: overview?.open_jobs||0              },
        ].map(s => (
          <Card key={s.label} className="text-center !py-8">
            <div className="text-4xl font-black text-white mb-2">{s.value}</div>
            <div className="text-sm text-slate-400">{s.label}</div>
          </Card>
        ))}
      </div>

      <Toast msg={toast.msg} type={toast.type} onClose={()=>setToast({msg:'',type:'success'})} />
    </div>
  )
}
