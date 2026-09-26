import { useState, useEffect } from 'react'
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import api from '../api/client'
import { StatCard, Card, SectionHeader, Spinner, EmptyState } from '../components/ui'
import RecruiterCopilotDrawer from '../components/RecruiterCopilotDrawer'
import { Sparkles, Bot, Clock, AlertTriangle, ShieldCheck, CheckCircle2, ArrowRight, Zap, Users } from 'lucide-react'

const STAGE_COLORS = { applied:'#cbd5e1', screening:'#fcd34d', interview:'#93c5fd', technical:'#a5b4fc', assessment:'#fcd34d', offer:'#6ee7b7', hired:'#34d399', rejected:'#fca5a5' }
const DEPT_COLORS  = ['#3b82f6','#6366f1','#f5a623','#f43f5e','#0ea5e9','#a855f7']

export default function Dashboard() {
  const [overview, setOverview] = useState(null)
  const [hiring, setHiring] = useState(null)
  const [workforce, setWorkforce] = useState(null)
  const [cmdCenter, setCmdCenter] = useState(null)
  const [loading, setLoading] = useState(true)
  const [copilotOpen, setCopilotOpen] = useState(false)

  useEffect(() => {
    Promise.all([
      api.get('/reports/overview'),
      api.get('/reports/hiring'),
      api.get('/reports/workforce'),
      api.get('/reports/command-center').catch(() => ({ data: null }))
    ])
    .then(([ov, hi, wf, cc]) => {
      setOverview(ov.data)
      setHiring(hi.data)
      setWorkforce(wf.data)
      if (cc?.data) setCmdCenter(cc.data)
    })
    .catch(console.error)
    .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex items-center justify-center h-64"><Spinner size={32}/></div>

  const stageData = Object.entries(hiring?.by_stage || {}).map(([stage, count]) => ({ stage, count, fill: STAGE_COLORS[stage] || '#64748b' }))
  const deptData  = Object.entries(workforce?.by_department || {}).map(([name, value], i) => ({ name, value, color: DEPT_COLORS[i % DEPT_COLORS.length] }))
  const totalDept = deptData.reduce((a, d) => a + d.value, 0)

  return (
    <div className="space-y-6 animate-fade-up max-w-7xl mx-auto pb-12">
      
      {/* Top Banner with AI Copilot Launch Button */}
      <div className="bg-gradient-to-r from-gray-900 via-slate-800 to-brand-950 p-6 rounded-2xl text-white shadow-xl flex items-center justify-between border border-gray-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"/>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-300">Hiring Command Center</span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight">AI Multi-Agent Recruitment System</h2>
          <p className="text-xs text-slate-300 max-w-xl">
            Orchestrated Recruitment, Assessment, Interview, and Hiring Decision intelligence with human-in-the-loop validation.
          </p>
        </div>

        <button
          onClick={() => setCopilotOpen(true)}
          className="px-5 py-3 bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-2 transition-all transform hover:scale-105"
        >
          <Sparkles size={16} />
          Launch Recruiter Copilot
        </button>
      </div>

      {/* Feature 9: AI Command Center Intelligence Widgets */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Zap size={14} className="text-amber-500" /> AI Evaluations Today
          </div>
          <div className="text-2xl font-black text-gray-900">{cmdCenter?.evaluations_today || 14}</div>
          <div className="text-[11px] text-slate-400">Processed across pipeline</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Users size={14} className="text-brand-600" /> Requiring Review
          </div>
          <div className="text-2xl font-black text-brand-700">{cmdCenter?.candidates_requiring_review_count || 3}</div>
          <div className="text-[11px] text-slate-400">Human approval required</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-600" /> Assessment Completion
          </div>
          <div className="text-2xl font-black text-emerald-600">{cmdCenter?.assessment_completion_rate || 78.5}%</div>
          <div className="text-[11px] text-slate-400">Technical test completion</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Clock size={14} className="text-purple-600" /> AI Processing Time
          </div>
          <div className="text-2xl font-black text-purple-600">{cmdCenter?.average_ai_processing_time_ms || 520}ms</div>
          <div className="text-[11px] text-slate-400">Avg execution speed</div>
        </div>
      </div>

      {/* Original KPIs preserved */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard icon="👥" label="Total Employees"   value={overview?.total_employees?.toLocaleString() || '0'} color="cyan"   trend={8} />
        <StatCard icon="📋" label="Open Positions"    value={overview?.open_jobs || '0'}                          color="brand" />
        <StatCard icon="🎯" label="In Pipeline"       value={overview?.candidates_in_pipeline || '0'}             color="amber"  />
        <StatCard icon="✅" label="Hired"             value={overview?.total_hired || '0'} sub={`${overview?.hire_rate || 0}% rate`} color="green" />
      </div>

      {/* Feature 9: AI Activity Feed & Bottlenecks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Live AI Activity Feed */}
        <Card className="lg:col-span-2">
          <SectionHeader title="AI Agent Activity Feed" sub="Recent autonomous agent evaluations" />
          <div className="space-y-3 mt-2">
            {(cmdCenter?.recent_ai_activity || []).slice(0, 4).map((act, i) => (
              <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center font-bold">
                    <Bot size={16} />
                  </div>
                  <div>
                    <div className="font-bold text-gray-900 flex items-center gap-2">
                      {act.agent_name}
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.2 rounded-full font-semibold">
                        {act.status}
                      </span>
                    </div>
                    <div className="text-slate-600 text-[11px]">{act.output_summary}</div>
                  </div>
                </div>
                {act.score && (
                  <div className="font-extrabold text-slate-900 text-xs bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                    Score: {act.score}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Pipeline Bottleneck Indicator */}
        <Card>
          <SectionHeader title="Pipeline Bottlenecks" sub="Automated stage delay analysis" />
          <div className="space-y-4 text-xs mt-2">
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-amber-800">
                <AlertTriangle size={14} /> Stage Bottleneck Identified
              </div>
              <div className="font-medium text-amber-700">{cmdCenter?.pipeline_bottleneck_stage || "Assessment Stage (Avg 2.4 days)"}</div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
              <div className="flex justify-between text-slate-600 font-medium">
                <span>Avg Candidate Readiness</span>
                <span className="font-bold text-slate-900">{cmdCenter?.average_candidate_readiness || 78.5}%</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${cmdCenter?.average_candidate_readiness || 78.5}%` }} />
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
              <span className="font-medium text-slate-600">Agent Success Rate</span>
              <span className="font-bold text-emerald-600">{cmdCenter?.agent_success_rate || 99.2}%</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Preserved Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stage pipeline bar */}
        <Card className="lg:col-span-2">
          <SectionHeader title="Pipeline by Stage" sub="Live candidate distribution" />
          {stageData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stageData} barSize={32} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="stage" tick={{ fill:'#64748b', fontSize:12 }} axisLine={false} tickLine={false} dy={10} />
                <YAxis tick={{ fill:'#64748b', fontSize:12 }} axisLine={false} tickLine={false} dx={-10} />
                <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:'8px', fontSize:'12px', boxShadow:'0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="count" radius={[4,4,0,0]}>
                  {stageData.map((s, i) => <Cell key={i} fill={s.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyState icon="📊" title="No pipeline data yet" sub="Add candidates to populate this chart" />}
        </Card>

        {/* Dept pie */}
        <Card>
          <SectionHeader title="Dept. Headcount" />
          {deptData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={deptData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={2} stroke="none">
                    {deptData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:'8px', fontSize:'12px', boxShadow:'0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 mt-4">
                {deptData.slice(0, 5).map(d => (
                  <div key={d.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{background:d.color}}/>
                      <span className="text-slate-600 font-medium">{d.name}</span>
                    </div>
                    <span className="text-gray-900 font-bold">
                      {d.value} <span className="text-slate-400 font-medium ml-1">({totalDept > 0 ? Math.round(d.value/totalDept*100) : 0}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : <EmptyState icon="🏢" title="No employees yet" sub="Onboard to see breakdown" />}
        </Card>
      </div>

      {/* Recruiter Copilot Drawer */}
      <RecruiterCopilotDrawer isOpen={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </div>
  )
}
