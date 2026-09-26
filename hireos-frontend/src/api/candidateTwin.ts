import api from './client'

export interface Evidence { id: string; source: string; text: string; kind: string }
export interface Insight { text: string; evidence_ids: string[] }
export interface Dimension { name: string; score: number | null; evidence_ids: string[]; basis: string }
export interface ScoreExplanation {
  key: string; label: string; score: number | null; evidence_ids: string[]
  positive_factors: Insight[]; negative_factors: Insight[]; supporting_evidence_ids: string[]
  missing_skills: string[]; confidence: string; confidence_reason: string; limitation: string
}
export interface Twin {
  candidate_id: string; candidate_name: string; job_title: string | null; generated_at: string
  mode: 'evidence_only' | 'ai_enriched'; evidence: Evidence[]
  sections: { title: string; insights: Insight[]; unavailable_reason: string | null }[]
  career_dna: Dimension[]; scores: ScoreExplanation[]
  skill_gaps: { skill: string; status: 'matched' | 'partial' | 'missing'; evidence_ids: string[]; requirement_ids: string[]; reason: string }[]
  development_path: Insight[]; technical_readiness: number | null; readiness_method: string
  timeline: { title: string; occurred_at: string | null; evidence_ids: string[]; detail: string }[]
  limitations: string[]
}
export interface Simulation {
  label: string; current_readiness: number; simulated_readiness: number; change: number
  skills: string[]; reasons: Insight[]; evidence: Evidence[]; method: string; disclaimer: string
}

export const fetchTwin = (id: string, signal?: AbortSignal) =>
  api.get<Twin>(`/candidates/${encodeURIComponent(id)}/twin`, { signal }).then(r => r.data)
export const enrichTwin = (id: string, signal?: AbortSignal) =>
  api.post<Twin>(`/candidates/${encodeURIComponent(id)}/twin/enrich`, undefined, { signal }).then(r => r.data)
export const simulateTwin = (id: string, skills: string[], signal?: AbortSignal) =>
  api.post<Simulation>(`/candidates/${encodeURIComponent(id)}/twin/simulate`, { skills }, { signal }).then(r => r.data)
