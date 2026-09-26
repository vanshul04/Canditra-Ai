// ─── Spinner ───────────────────────────────────────────────────────────────
export function Spinner({ size = 20, color = '#3b82f6' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="animate-spin flex-shrink-0">
      <circle cx="12" cy="12" r="10" stroke="#e5e7eb" strokeWidth="3"/>
      <path d="M12 2a10 10 0 0 1 10 10" stroke={color} strokeWidth="3" strokeLinecap="round"/>
    </svg>
  )
}

// ─── Badge ─────────────────────────────────────────────────────────────────
const BADGE_VARIANTS = {
  success: 'bg-green-100 text-green-800 border-green-200',
  warning: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  danger:  'bg-red-100    text-red-800    border-red-200',
  cyan:    'bg-brand-100   text-brand-800   border-brand-200',
  brand:   'bg-brand-100   text-brand-800   border-brand-200',
  purple:  'bg-indigo-100 text-indigo-800 border-indigo-200',
  slate:   'bg-slate-100  text-slate-800  border-slate-200',
  amber:   'bg-amber-100  text-amber-800  border-amber-200',
}

export function Badge({ label, variant = 'slate' }) {
  return (
    <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full border ${BADGE_VARIANTS[variant] || BADGE_VARIANTS.slate}`}>
      {label}
    </span>
  )
}

// ─── Card ──────────────────────────────────────────────────────────────────
export function Card({ children, className = '', onClick }) {
  return (
    <div
      onClick={onClick}
      className={`bg-white border text-slate-600 border-gray-200 rounded-lg p-6 shadow-sm ${onClick ? 'cursor-pointer hover:shadow-md transition-all' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

// ─── StatCard ──────────────────────────────────────────────────────────────
const STAT_COLORS = {
  cyan:   { text: 'text-brand-600', bg: 'bg-brand-50', border: 'border-brand-200' },
  brand:  { text: 'text-brand-600', bg: 'bg-brand-50', border: 'border-brand-200' },
  purple: { text: 'text-indigo-600', bg: 'bg-indigo-50', border: 'border-indigo-200' },
  amber:  { text: 'text-amber-600',  bg: 'bg-amber-50',  border: 'border-amber-200' },
  green:  { text: 'text-emerald-600',bg: 'bg-emerald-50',border: 'border-emerald-200' },
  red:    { text: 'text-red-600',    bg: 'bg-red-50',    border: 'border-red-200' },
}

export function StatCard({ icon, label, value, sub, trend, color = 'brand' }) {
  const c = STAT_COLORS[color] || STAT_COLORS.brand
  return (
    <div className={`bg-white border border-gray-200 shadow-sm rounded-lg p-5 hover:shadow-md transition-all duration-200`}>
      <div className="flex items-start justify-between mb-3">
        <div className={`${c.bg} ${c.text} w-10 h-10 rounded-lg flex items-center justify-center text-lg`}>{icon}</div>
        {trend !== undefined && (
          <span className={`text-xs font-semibold ${trend >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className={`text-2xl font-bold text-gray-900 mb-0.5`}>{value ?? '—'}</div>
      <div className="text-sm font-medium text-slate-500">{label}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </div>
  )
}

// ─── Modal ─────────────────────────────────────────────────────────────────
export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-up">
      <div className={`bg-white rounded-lg w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto shadow-xl`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 text-lg">{title}</h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-md text-slate-400 hover:text-gray-900 hover:bg-gray-100 transition-colors">✕</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

// ─── Toast ─────────────────────────────────────────────────────────────────
import { useEffect } from 'react'
export function Toast({ msg, type = 'success', onClose }) {
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(onClose, 4500)
    return () => clearTimeout(t)
  }, [msg])

  if (!msg) return null
  const s = type === 'error'
    ? 'border-red-200 bg-red-50 text-red-700'
    : 'border-brand-200 bg-brand-50 text-brand-700'
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-lg border text-sm font-medium shadow-lg ${s}`} style={{animation:'fadeUp 0.25s ease'}}>
      <span className="text-lg">{type === 'error' ? '⚠' : '✓'}</span>
      <span>{msg}</span>
      <button onClick={onClose} className="ml-2 opacity-60 hover:opacity-100">✕</button>
    </div>
  )
}

// ─── Input ─────────────────────────────────────────────────────────────────
export function Input({ label, value, onChange, type = 'text', placeholder = '', required, rows, disabled }) {
  const cls = "w-full bg-white border border-gray-200 rounded-lg px-4 py-3 text-sm text-gray-900 placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-colors shadow-sm disabled:opacity-50 disabled:bg-gray-50"
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        {label}{required && <span className="text-red-500 ml-1">*</span>}
      </label>
      {rows
        ? <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={rows} disabled={disabled} className={`${cls} resize-none`} />
        : <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} className={cls} />
      }
    </div>
  )
}

// ─── Select ────────────────────────────────────────────────────────────────
export function Select({ label, value, onChange, options, required }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        {label}{required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full bg-white border border-gray-200 rounded-lg px-4 py-3 text-sm text-gray-900 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-colors shadow-sm">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

// ─── ProgressBar ───────────────────────────────────────────────────────────
const BAR_COLORS = { brand:'bg-brand-500', cyan:'bg-brand-500', green:'bg-emerald-500', amber:'bg-amber-500', red:'bg-red-500', purple:'bg-indigo-500' }
export function ProgressBar({ value = 0, color = 'brand' }) {
  return (
    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
      <div className={`h-full ${BAR_COLORS[color] || BAR_COLORS.brand} rounded-full transition-all duration-700`} style={{width:`${Math.min(Math.max(value,0),100)}%`}}/>
    </div>
  )
}

// ─── Avatar ────────────────────────────────────────────────────────────────
const AV_COLORS = ['bg-brand-50 text-brand-700 border-brand-200','bg-indigo-50 text-indigo-700 border-indigo-200','bg-amber-50 text-amber-700 border-amber-200','bg-emerald-50 text-emerald-700 border-emerald-200']
export function Avatar({ initials, index = 0, size = 'md' }) {
  const sz = size === 'lg' ? 'w-12 h-12 text-sm' : 'w-9 h-9 text-xs'
  return (
    <div className={`${sz} rounded-full flex items-center justify-center font-bold flex-shrink-0 border ${AV_COLORS[index % AV_COLORS.length]}`}>
      {initials}
    </div>
  )
}

// ─── Empty State ───────────────────────────────────────────────────────────
export function EmptyState({ icon, title, sub, action, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="text-5xl mb-4 text-slate-300">{icon}</div>
      <div className="text-base font-bold text-gray-900 mb-1">{title}</div>
      <div className="text-sm text-slate-500 mb-5 max-w-sm">{sub}</div>
      {action && (
        <button onClick={onAction} className="bg-brand-600 hover:bg-brand-700 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors shadow-sm">
          {action}
        </button>
      )}
    </div>
  )
}

// ─── Section Header ────────────────────────────────────────────────────────
export function SectionHeader({ title, sub, action, onAction }) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 tracking-tight">{title}</h2>
        {sub && <p className="text-sm text-slate-500 mt-1">{sub}</p>}
      </div>
      {action && (
        <button onClick={onAction} className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-sm">
          {action}
        </button>
      )}
    </div>
  )
}

// ─── Score Bar (for AI results) ────────────────────────────────────────────
export function ScoreBar({ label, value = 0, color = '#3b82f6' }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5 font-medium">
        <span className="text-slate-500">{label}</span>
        <span className="font-bold text-gray-900">{Math.round(value)}/100</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-1000" style={{width:`${Math.min(value,100)}%`, background:color}}/>
      </div>
    </div>
  )
}
