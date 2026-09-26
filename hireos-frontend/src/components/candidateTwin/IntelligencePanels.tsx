import { useEffect, useRef, useState } from 'react'
import type { PropsWithChildren } from 'react'
import { ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Tooltip } from 'recharts'
import { Card, Spinner } from '../ui'
import { simulateTwin } from '../../api/candidateTwin'
import type { Evidence, Insight, ScoreExplanation, Simulation, Twin } from '../../api/candidateTwin'

export function Panel({ title, children }: PropsWithChildren<{ title: string }>) {
  return <Card onClick={undefined}><h2 className="text-lg font-semibold text-gray-900 mb-4">{title}</h2>{children}</Card>
}

export function Sources({ ids, evidence }: { ids: string[]; evidence: Evidence[] }) {
  const unique = [...new Set(ids)]
  if (!unique.length) return <p className="text-xs text-slate-500">Supporting evidence unavailable.</p>
  return <div className="flex flex-wrap gap-2 mt-2">{unique.map(id => {
    const source = evidence.find(item => item.id === id)
    return source ? <a key={id} href={`#evidence-${id}`} title={source.source}
      className="text-xs text-brand-600 underline rounded focus:ring-2 focus:ring-brand-500">[{id}] {source.kind}</a> : null
  })}</div>
}

export function Insights({ items, evidence }: { items: Insight[]; evidence: Evidence[] }) {
  if (!items.length) return <p className="text-sm text-slate-500">Unavailable: no supported factors recorded.</p>
  return <ul className="space-y-3">{items.map((item, i) => <li key={i} className="text-sm break-words whitespace-pre-wrap">
    {item.text}<Sources ids={item.evidence_ids} evidence={evidence} />
  </li>)}</ul>
}

export function CareerDNA({ twin }: { twin: Twin }) {
  const available = twin.career_dna.filter(d => d.score !== null)
  return <Panel title="Career DNA">
    <p className="text-sm mb-3">Dimension-specific evaluations only. Unavailable dimensions are not plotted as zero.</p>
    {available.length >= 3 ? <div className="h-80" role="img" aria-label="Career DNA radar. Exact scores and evidence follow below.">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={available} outerRadius="65%">
          <PolarGrid /><PolarAngleAxis dataKey="name" tick={{ fontSize: 11 }} />
          <PolarRadiusAxis domain={[0, 100]} /><Radar dataKey="score" stroke="#2563eb" fill="#2563eb" fillOpacity={0.15} isAnimationActive={false} />
          <Tooltip />
        </RadarChart>
      </ResponsiveContainer>
    </div> : <p className="p-3 bg-gray-50 rounded-lg text-sm mb-4">Radar needs at least three supported dimensions. Available evaluations are shown below; optional AI enrichment may evaluate additional dimensions.</p>}
    <ul className="grid sm:grid-cols-2 gap-4">{twin.career_dna.map(d => <li key={d.name}>
      <div className="flex justify-between gap-3 text-sm"><span className="font-medium text-gray-900">{d.name}</span><span>{d.score === null ? 'Unavailable' : `${d.score}/100`}</span></div>
      {d.score !== null && <progress className="w-full h-2 accent-brand-600" value={d.score} max={100} aria-label={d.name} />}
      <p className="text-xs mt-1">{d.basis}</p><Sources ids={d.evidence_ids} evidence={twin.evidence} />
    </li>)}</ul>
  </Panel>
}

export function ExplainScore({ score, evidence }: { score: ScoreExplanation; evidence: Evidence[] }) {
  return <div className="rounded-lg border border-gray-200 p-4">
    <h3 className="text-sm font-semibold text-gray-900">{score.label}</h3>
    <p className="text-2xl font-bold text-brand-600 mt-1">{score.score === null ? 'Unavailable' : `${score.score}/100`}</p>
    <Sources ids={score.evidence_ids} evidence={evidence} />
    <details className="mt-3" id={`explain-${score.key}`}>
      <summary className="text-sm text-brand-600 cursor-pointer font-semibold">Why this score?</summary>
      <div className="space-y-4 mt-4 text-sm">
        <p>{score.limitation}</p>
        <div><h4 className="font-semibold text-green-700 mb-2">Positive factors</h4><Insights items={score.positive_factors} evidence={evidence} /></div>
        <div><h4 className="font-semibold text-amber-700 mb-2">Negative factors</h4><Insights items={score.negative_factors} evidence={evidence} /></div>
        <p><strong>Missing skills:</strong> {score.missing_skills.join(', ') || 'No missing skills identified in the available comparison.'}</p>
        <div><h4 className="font-semibold">Supporting resume / project, assessment or interview evidence</h4><Sources ids={score.supporting_evidence_ids} evidence={evidence} /></div>
        <p><strong>Confidence: {score.confidence}.</strong> {score.confidence_reason}</p>
      </div>
    </details>
  </div>
}

export function SkillGaps({ twin }: { twin: Twin }) {
  const status = { matched: '✓ Matched', partial: '◐ Partial', missing: '✕ Missing evidence' }
  return <Panel title="Skill Gap Engine">
    <p className="text-sm mb-4">Job requirements vs. candidate evidence. Matched does not mean verified proficiency. Missing means evidence unavailable, not proven lack of skill.</p>
    {!twin.skill_gaps.length ? <p className="text-sm">Unavailable: add structured required skills to the existing job.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead><tr className="border-b"><th className="py-2 pr-3">Required skill</th><th className="pr-3">Evidence status</th><th>Sources</th></tr></thead>
      <tbody>{twin.skill_gaps.map(g => <tr key={g.skill} className="border-b border-gray-100 align-top">
        <td className="py-3 pr-3 font-medium text-gray-900">{g.skill}<Sources ids={g.requirement_ids} evidence={twin.evidence} /></td>
        <td className="py-3 pr-3">{status[g.status]}<p className="text-xs mt-1">{g.reason}</p></td>
        <td className="py-3"><Sources ids={g.evidence_ids} evidence={twin.evidence} /></td>
      </tr>)}</tbody>
    </table></div>}
    <h3 className="font-semibold text-gray-900 mt-5 mb-3">Recommended Development Path</h3>
    <Insights items={twin.development_path} evidence={twin.evidence} />
  </Panel>
}

export function WhatIf({ twin }: { twin: Twin }) {
  const [selected, setSelected] = useState<string[]>([])
  const [result, setResult] = useState<Simulation | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function simulate() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setBusy(true); setResult(null); setError('')
    try { const data = await simulateTwin(twin.candidate_id, selected, controller.signal); if (!controller.signal.aborted) setResult(data) }
    catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Simulation failed') }
    finally { if (!controller.signal.aborted) setBusy(false) }
  }
  return <Panel title="What-If · AI Simulation">
    <p className="text-sm mb-3">Optional hypothetical scenario—not a factual prediction, guaranteed improvement or hiring recommendation.</p>
    <p className="text-sm mb-3"><strong>Current technical readiness (skill evidence coverage):</strong> {twin.technical_readiness === null ? 'Unavailable' : `${twin.technical_readiness}/100`}</p>
    <p className="text-xs mb-4">{twin.readiness_method}</p>
    <fieldset disabled={busy} className="space-y-2"><legend className="text-sm font-semibold mb-2">What if the candidate gains proficiency or certification evidence in…</legend>
      {twin.skill_gaps.map(g => <label key={g.skill} className="flex gap-2 items-center text-sm">
        <input type="checkbox" checked={selected.includes(g.skill)} disabled={!selected.includes(g.skill) && selected.length >= 10}
          onChange={e => { setSelected(prev => e.target.checked ? [...prev, g.skill] : prev.filter(s => s !== g.skill)); setResult(null); setError('') }} />{g.skill}
      </label>)}
    </fieldset>
    <button disabled={busy || !selected.length || twin.technical_readiness === null} onClick={simulate}
      className="mt-4 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50 flex items-center gap-2">
      {busy && <Spinner size={16} color="#fff" />} Simulate selected skills
    </button>
    {error && <p role="alert" className="text-red-700 mt-3">{error}</p>}
    {result && <div role="status" className="bg-brand-50 border border-brand-100 p-4 rounded-lg mt-4 space-y-3">
      <h3 className="font-semibold text-gray-900">{result.label}</h3>
      <p>{result.current_readiness} → {result.simulated_readiness}/100 ({result.change >= 0 ? '+' : ''}{result.change})</p>
      <ul className="space-y-2 text-sm">{result.reasons.map((reason, i) => <li key={i}>{reason.text} [{reason.evidence_ids.join(', ')}]</li>)}</ul>
      {result.evidence.map(source => <p key={source.id} className="text-xs break-words">[{source.id}] {source.source}: {source.text}</p>)}
      <p className="text-xs">{result.method}</p><p className="text-sm font-medium">{result.disclaimer}</p>
    </div>}
  </Panel>
}

export function CandidateTimeline({ twin }: { twin: Twin }) {
  return <Panel title="Candidate Timeline">
    <p className="text-sm mb-4">Recorded events only. Undated items are current record observations, not reconstructed history.</p>
    <ol className="border-l border-gray-200 ml-2 space-y-5">{twin.timeline.map((event, i) => <li key={i} className="pl-5">
      <h3 className="font-medium text-gray-900 text-sm">{event.title}</h3>
      <p className="text-xs mt-1">{event.occurred_at ? new Date(event.occurred_at.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(event.occurred_at) ? event.occurred_at : `${event.occurred_at}Z`).toLocaleString() : 'Date unavailable'}</p>
      <p className="text-sm mt-1">{event.detail}</p><Sources ids={event.evidence_ids} evidence={twin.evidence} />
    </li>)}</ol>
  </Panel>
}
