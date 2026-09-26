import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

import { LayoutDashboard, Briefcase, Users2, Users, HandCoins, Bot, BarChart3, LogOut, PanelLeftClose, PanelLeftOpen, FileCode } from 'lucide-react'

const NAV = [
  { path: '/',           icon: <LayoutDashboard size={20} />, label: 'Dashboard'  },
  { path: '/jobs',       icon: <Briefcase size={20} />,       label: 'Jobs'        },
  { path: '/candidates', icon: <Users2 size={20} />,          label: 'Candidates'  },
  { path: '/assessment-admin', icon: <FileCode size={20} />, label: 'Assessment V2' },
  { path: '/employees',  icon: <Users size={20} />,           label: 'Employees'   },
  { path: '/payroll',    icon: <HandCoins size={20} />,       label: 'Payroll'     },
  { path: '/agents',     icon: <Bot size={20} />,             label: 'AI Agents'   },
  { path: '/reports',    icon: <BarChart3 size={20} />,       label: 'Reports'     },
]

const PAGE_TITLES = {
  '/':                   'Command Center',
  '/jobs':               'Job Postings',
  '/candidates':         'Candidates',
  '/assessment-admin':   'Candidate Assessment V2 Platform',
  '/employees':          'Employees',
  '/payroll':            'Payroll',
  '/agents':             'AI Agents',
  '/reports':            'Reports & Analytics',
}

export default function Layout({ children }) {
  const { role, logout } = useAuth()
  const navigate  = useNavigate()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  const today = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' })

  return (
    <div className="min-h-screen bg-gray-50 flex">

      {/* ── Sidebar ── */}
      <aside className={`${collapsed ? 'w-20' : 'w-64'} flex-shrink-0 flex flex-col sticky top-0 h-screen border-r border-gray-200 bg-white transition-all duration-300 z-20`}>

        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-6 border-b border-gray-100">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">C</div>
          {!collapsed && (
            <div>
              <div className="font-bold text-gray-900 text-sm tracking-tight">Canditra</div>
              <div className="text-xs font-medium text-slate-500 capitalize">
                {role || 'Admin'}
              </div>
            </div>
          )}
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV.map(item => {
            const active = pathname === item.path || (item.path !== '/' && pathname.startsWith(item.path))
            return (
              <button key={item.path} onClick={() => navigate(item.path)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
                  ${active
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}>
                <span className={`text-base flex-shrink-0 ${active ? 'text-brand-600' : 'text-slate-400'}`}>{item.icon}</span>
                {!collapsed && <span>{item.label}</span>}
              </button>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 flex flex-col gap-2">
          {!collapsed && (
            <div className="px-3 py-2.5 rounded-lg bg-emerald-50 border border-emerald-100 mb-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500"/>
                <span className="text-xs font-semibold text-emerald-700">System Online</span>
              </div>
            </div>
          )}
          <button onClick={logout}
            className={`w-full flex items-center gap-3 text-sm text-slate-600 hover:text-red-600 py-2 rounded-lg hover:bg-red-50 transition-colors ${collapsed ? 'justify-center' : 'px-3'}`}>
            <LogOut size={18} />
            {!collapsed && <span>Sign Out</span>}
          </button>
          <button onClick={() => setCollapsed(p => !p)}
            className={`w-full flex items-center gap-3 text-sm text-slate-500 hover:text-slate-800 py-2 rounded-lg hover:bg-gray-50 transition-colors ${collapsed ? 'justify-center' : 'px-3'}`}>
            {collapsed ? <PanelLeftOpen size={18} /> : (
              <>
                <PanelLeftClose size={18} />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col min-w-0 bg-gray-50">

        {/* Topbar */}
        <header className="sticky top-0 z-10 flex items-center justify-between px-8 py-5 border-b border-gray-200 bg-white/80 backdrop-blur-md">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{PAGE_TITLES[pathname] || 'Canditra'}</h1>
            <p className="text-sm text-slate-500 mt-1">{today}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-white border border-gray-200 shadow-sm rounded-full px-4 py-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"/>
              <span className="text-sm text-slate-600 font-medium tracking-wide">Connected</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-brand-100 border border-brand-200 flex items-center justify-center text-brand-700 text-sm font-bold shadow-sm">
              {role?.slice(0, 2).toUpperCase() || 'HR'}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto page-enter" key={pathname}>
          <div className="max-w-7xl mx-auto p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
