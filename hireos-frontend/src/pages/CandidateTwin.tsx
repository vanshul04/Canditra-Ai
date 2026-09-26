import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Dna, RefreshCw } from 'lucide-react'
import { Spinner } from '../components/ui'
import { fetchTwin, enrichTwin } from '../api/candidateTwin'
import type { Twin } from '../api/candidateTwin'
import { Panel, CareerDNA, ExplainScore, SkillGaps, WhatIf, CandidateTimeline, Insights } from '../components/candidateTwin/IntelligencePanels'
import GitHubIntelligencePanel from '../components/GitHubIntelligencePanel'
import AgentDecisionTrace from '../components/AgentDecisionTrace'

export default function CandidateTwin() {
  const { candidateId } = useParams<{ candidateId: string }>()
  const [twin, setTwin] = useState<Twin | null>(null)
  const [loading, setLoading] = useState(true)
  const [enriching, setEnriching] = useState(false)
  const [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)

  async function load(enrich = false) {
    if (!candidateId) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setError('')
    if (enrich) setEnriching(true)
    else setLoading(true)
    try {
      const data = await (enrich ? enrichTwin(candidateId, controller.signal) : fetchTwin(candidateId, controller.signal))
      if (!controller.signal.aborted) setTwin(data)
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to load Candidate Twin')
    } finally {
      if (!controller.signal.aborted) { setLoading(false); setEnriching(false) }
    }
  }

  useEffect(() => {
    setTwin(null)
    void load()
    return () => request.current?.abort()
  }, [candidateId])

  return (
    <div className="space-y-6">
      <Link to="/candidates" className="inline-flex items-center gap-2 text-sm font-medium text-brand-600">
        <ArrowLeft size={16} /> Back to candidates
      </Link>

      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Dna className="text-brand-600" /> Candidate Intelligence & Twin
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {twin ? `${twin.candidate_name} · ${twin.job_title || 'Job unavailable'}` : 'Evidence-backed candidate intelligence'}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => load()}
            disabled={loading || enriching}
            className="bg-white border border-gray-200 px-3 py-2 rounded-lg text-sm disabled:opacity-50 flex items-center gap-2 shadow-xs"
          >
            <RefreshCw size={14} /> Refresh evidence
          </button>
          <button
            onClick={() => load(true)}
            disabled={!twin || loading || enriching}
            className="bg-brand-600 text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 flex items-center gap-2 shadow-sm"
          >
            {enriching && <Spinner size={14} color="#fff" />} {enriching ? 'Evaluating evidence…' : 'Enrich with AI'}
          </button>
        </div>
      </div>

      {error && <div role="alert" className="p-4 border border-red-200 rounded-lg text-red-700 bg-red-50">{error} {twin && 'Your last loaded evidence is still shown.'}</div>}
      {loading && <div role="status" className="flex items-center gap-3 py-8 text-sm text-slate-500"><Spinner size={24} /> Loading evidence…</div>}

      {candidateId && (
        <div className="space-y-6">
          {/* Feature 4: Agent Execution Trace Panel */}
          <AgentDecisionTrace candidateId={candidateId} />

          {/* Feature 1: GitHub Intelligence Agent */}
          <GitHubIntelligencePanel candidateId={candidateId} />
        </div>
      )}

      {twin && (
        <>
          <Panel title="Evidence & limitations">
            <p className="text-sm mb-3">
              {twin.mode === 'ai_enriched' ? 'AI-enriched evaluation' : 'Evidence-only view'} · Read-only snapshot at {new Date(twin.generated_at).toLocaleString()}. The original profile and scores are unchanged.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm">{twin.limitations.map((text, i) => <li key={i}>{text}</li>)}</ul>
          </Panel>

          <section id="scores" className="scroll-mt-28">
            <Panel title="Explain Score">
              <div className="grid lg:grid-cols-3 gap-4">
                {twin.scores.map(score => <ExplainScore key={score.key} score={score} evidence={twin.evidence} />)}
              </div>
            </Panel>
          </section>

          <CareerDNA twin={twin} />

          <div className="grid xl:grid-cols-2 gap-6">
            <SkillGaps twin={twin} />
            <WhatIf key={twin.generated_at} twin={twin} />
          </div>

          <Panel title="Candidate Intelligence">
            <div className="grid md:grid-cols-2 gap-4">
              {twin.sections.map(section => (
                <details key={section.title} className="border border-gray-200 rounded-lg p-4 bg-white shadow-xs">
                  <summary className="font-semibold text-sm text-gray-900 cursor-pointer">
                    {section.title} <span className="text-slate-400 font-normal">{section.insights.length ? `(${section.insights.length})` : '· Unavailable'}</span>
                  </summary>
                  <div className="mt-3 max-h-80 overflow-y-auto">
                    {section.unavailable_reason ? <p className="text-sm text-slate-500">{section.unavailable_reason}</p> : <Insights items={section.insights} evidence={twin.evidence} />}
                  </div>
                </details>
              ))}
            </div>
          </Panel>

          <CandidateTimeline twin={twin} />

          <Panel title="Evidence Register">
            <p className="text-sm mb-4 text-slate-600">
              Stored excerpts and field references. Candidate statements and prior AI reports are not independently verified.
            </p>
            <div className="space-y-4">
              {twin.evidence.map(e => (
                <article id={`evidence-${e.id}`} key={e.id} className="scroll-mt-28 border border-gray-200 rounded-lg p-4 bg-white target:ring-2 target:ring-brand-500">
                  <h3 className="text-xs font-semibold text-brand-600 break-all">[{e.id}] {e.source}</h3>
                  <pre className="text-xs whitespace-pre-wrap break-words font-sans text-slate-600 mt-2 max-h-60 overflow-y-auto">{e.text}</pre>
                </article>
              ))}
            </div>
          </Panel>
        </>
      )}
    </div>
  )
}
